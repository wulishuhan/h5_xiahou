#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""行级重组序列帧图集 v2：修复"固定网格硬切导致相邻帧互串"。

真相（2026-12-08 用户指认 + 实测证实）：
  AI 出图是每行 4 个人物连排的长条，但每行人物相对 4 列网格存在行级漂移
  （fdead 行0 对齐、行1/行2 整体右移 ~58px）。固定网格硬切后：
  - 帧人物右溢出部分被切进下一帧左缘（"飘着的红披风/小人残影"= 相邻帧人物）；
  - 帧人物本体被右缘截断（"倒地只有半个人"）。
  之前按格级连通域擦"碎块"，擦掉的其实是相邻帧人物的披风。

修法：行拼接 → 行级连通域（>=15px）→ 块按 x 排序 = 帧序（AI 从左到右画帧）。
  小块（脱手武器/碎件）并入最近主块；人物粘连（块<4）在列密度最小处补切。
  每块水平居中贴入新画布（消除版式漂移），垂直保持原 y（保留 bot 语义）。

用法：
  python tools/reflow_atlas.py NAME [NAME...]   # 只处理指定套
  python tools/reflow_atlas.py                  # 全部 24 套
输出：subpkg/anim_reflow/ + .tmp_shots/reflow/RF_*.png 预览
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANIM = os.path.join(ROOT, 'subpkg', 'anim_orig')
OUT = os.path.join(ROOT, 'subpkg', 'anim_reflow')
PREVIEW = os.path.join(ROOT, '.tmp_shots', 'reflow')

MIN_BLOCK = 15    # 连通块算数的最低面积
MIN_MAIN = 600    # 主块（人物本体）的最低面积
PAD = 6           # 新画布左右留白

# 已回退骨骼渲染、不播序列帧的套：跳过行级重组，直接按原网格复制
# （roll 的团身帧碎片太多，行级切分不可靠，反正不播）
SKIP_REFLOW = {'anim_xiahou_roll.png', 'anim_xiahou_broll.png', 'anim_xiahou_froll.png'}

# 出图杂质（AI 签名涂鸦）：切分前按原坐标擦除。帧号, x0, x1, y0, y1（格内坐标）
GRAFFITI = {
    'anim_xiahou_walk.png': [(2, 14, 34, 155, 195)],  # f2 左下 "l-Wi" 式深褐涂鸦+暗红残边
}

FILES = sorted(f for f in os.listdir(ANIM) if f.endswith('.png'))


def segment_row(alpha):
    """行内连通块 → 4 帧的 (x0, x1) 内容区间（图上绝对坐标）。"""
    lab, n = ndimage.label(alpha)
    if n == 0:
        return None, '行全空'
    sizes = ndimage.sum(alpha, lab, range(1, n + 1))
    blocks = []
    for k in range(1, n + 1):
        if sizes[k - 1] < MIN_BLOCK:
            continue
        ys, xs = np.nonzero(lab == k)
        blocks.append({'x0': int(xs.min()), 'x1': int(xs.max()) + 1,
                       'area': int(sizes[k - 1]), 'label': k})
    blocks.sort(key=lambda b: b['x0'])
    main = [b for b in blocks if b['area'] >= MIN_MAIN]
    tiny = [b for b in blocks if b['area'] < MIN_MAIN]
    W = alpha.shape[1]

    if len(main) > 4:
        # 主块过多（碎件成块）：并到 x 最近的邻块
        main.sort(key=lambda b: b['area'], reverse=True)
        while len(main) > 4:
            # 找面积最小的块，并入其最近邻
            main.sort(key=lambda b: b['x0'])
            i = min(range(len(main)), key=lambda j: main[j]['area'])
            cand = []
            if i > 0:
                cand.append(i - 1)
            if i < len(main) - 1:
                cand.append(i + 1)
            j = min(cand, key=lambda j: min(abs(main[i]['x1'] - main[j]['x0']),
                                            abs(main[j]['x1'] - main[i]['x0'])))
            a, b = main[i], main[j]
            b['x0'] = min(a['x0'], b['x0']); b['x1'] = max(a['x1'], b['x1'])
            b['area'] += a['area']
            main.pop(i)
        main.sort(key=lambda b: b['x0'])
    while len(main) < 4:
        # 人物粘连：在最大块内部找全空列切；没有空列则找块中部 25%~75% 的密度谷底
        main.sort(key=lambda b: b['x0'])
        i = max(range(len(main)), key=lambda j: main[j]['x1'] - main[j]['x0'])
        b = main[i]
        w = b['x1'] - b['x0']
        lo, hi = b['x0'] + max(8, int(w*0.2)), b['x1'] - max(8, int(w*0.2))
        empt = [x for x in range(lo, hi) if not alpha[:, x].any()]
        if empt:
            mid = empt[len(empt)//2]
        else:
            colsum = alpha[:, lo:hi].sum(axis=0).astype(float)
            mid = lo + int(np.argmin(colsum))
        a1 = dict(b); a1['x1'] = mid
        a2 = dict(b); a2['x0'] = mid
        main[i:i+1] = [a1, a2]

    if len(main) != 4:
        return None, '主块数=%d' % len(main)

    # 小块并入 x 距离最近的主块
    for t in tiny:
        j = min(range(4), key=lambda k: min(abs(t['x0'] - main[k]['x1']),
                                            abs(main[k]['x0'] - t['x1'])))
        main[j]['x0'] = min(main[j]['x0'], t['x0'])
        main[j]['x1'] = max(main[j]['x1'], t['x1'])
        main[j]['area'] += t['area']
    main.sort(key=lambda b: b['x0'])
    return main, None


def reflow_one(fn):
    im = Image.open(os.path.join(ANIM, fn)).convert('RGBA')
    W, H = im.size
    cw, ch = W // 4, H // 3
    arr = np.array(im)

    # 出图杂质预擦（按原格坐标，切分前处理）
    for hf, hx0, hx1, hy0, hy1 in GRAFFITI.get(fn, []):
        r0, c0 = divmod(hf, 4)
        sub = arr[r0*ch+hy0:r0*ch+hy1, c0*cw+hx0:c0*cw+hx1]
        sub[:, :, 3] = 0
        arr[r0*ch+hy0:r0*ch+hy1, c0*cw+hx0:c0*cw+hx1] = sub

    if fn in SKIP_REFLOW:
        Image.fromarray(arr).save(os.path.join(OUT, fn))
        tag = fn.replace('anim_xiahou_', '').replace('.png', '')
        return tag, cw, ch, 1, ['不播（骨骼渲染），原网格保留']

    frames = []   # 12 个 (x0, x1, y0, y1) 内容区间（图上绝对坐标）+ 行号
    report = []
    warn = 0
    for r in range(3):
        row = arr[r*ch:(r+1)*ch]
        a = row[:, :, 3] > 128
        segs, err = segment_row(a)
        if segs is None:
            report.append('行%d %s → 退回原网格' % (r, err))
            for i in range(4):
                frames.append((i*cw, (i+1)*cw, r*ch, (r+1)*ch))
            warn += 1
            continue
        for i, b in enumerate(segs):
            frames.append((b['x0'], b['x1'], r*ch, (r+1)*ch))
        report.append('行%d 段 %s' % (r, [(b['x0'], b['x1']) for b in segs]))

    # 新画布：水平居中每帧
    seg_w = [x1 - x0 for x0, x1, _, _ in frames]
    NW = max(max(seg_w) + PAD * 2, cw)
    out = np.zeros((ch * 3, NW * 4, 4), dtype=np.uint8)
    for i, (x0, x1, y0, y1) in enumerate(frames):
        w = x1 - x0
        r = i // 4
        src = arr[y0:y1, x0:x1]
        off = max(0, (NW - w) // 2)
        dst = (i % 4) * NW + off
        # 贴放防御：截掉画布外溢出（理论上不会发生）
        cw_out = min(w, NW - off)
        out[r*ch:(r+1)*ch, dst:dst+cw_out] = src[:, :cw_out]

    tag = fn.replace('anim_xiahou_', '').replace('.png', '')
    # 预览
    sheet = Image.fromarray(out)
    bg = Image.new('RGBA', sheet.size, (232, 214, 178, 255))
    bg.alpha_composite(sheet)
    vis = bg.convert('RGB')
    d = ImageDraw.Draw(vis)
    for i in range(1, 12):
        if i % 4:
            d.line([(int((i % 4) * NW), int((i//4)*ch)), (int((i % 4) * NW), int((i//4+1)*ch))],
                   fill=(0, 170, 255), width=1)
    for r in range(1, 3):
        d.line([(0, int(r*ch)), (int(vis.width), int(r*ch))], fill=(0, 170, 255), width=1)
    vis.save(os.path.join(PREVIEW, 'RF_%s.png' % tag))
    Image.fromarray(out).save(os.path.join(OUT, fn))
    return tag, NW, ch, warn, report


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(PREVIEW, exist_ok=True)
    args = sys.argv[1:]
    files = [f for f in FILES if not args or any(a in f for a in args)]
    for fn in files:
        tag, NW, NH, warn, report = reflow_one(fn)
        print('=== %-10s 新格 %dx%d%s' % (tag, NW, NH, ('  警告%d' % warn) if warn else ''))
        for line in report:
            print('   ', line)


if __name__ == '__main__':
    main()
