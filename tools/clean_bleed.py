#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""擦除序列帧图集里"串格残片"。

素材是 AI 逐格生成的，人物/戟/披风偶尔画超出自己那一格，被切图时
带进相邻格，成为一块贴着格子边缘、与主体不连通的硬边碎块。
游戏里播放到这些格，碎块就随帧闪现，看起来像"幻影/残影"。

判据（三条同时满足才擦，宁可漏擦不可误伤）：
  1. 连通域与主体（最大连通块）不连通；
  2. 面积 < 主体的 14%；
  3. 触到格子边缘（左右上下 2px 内）。
这样手里握着的戟（与手连通、在格子中间）绝不会被擦。

用法：
  python tools/clean_bleed.py --dry            # 只报告，不改文件
  python tools/clean_bleed.py                  # 生成 subpkg/anim_clean/ 清洗版
  python tools/clean_bleed.py NAME [NAME...]   # 只处理指定套
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 永远从原始备份读，避免二次运行时基于已清洗版本重复处理。
# subpkg/anim_orig/ 是本工具第一次运行前对 subpkg/anim/ 的完整备份。
ANIM = os.path.join(ROOT, 'subpkg', 'anim_orig')
if not os.path.isdir(ANIM):
    ANIM = os.path.join(ROOT, 'subpkg', 'anim')  # 首次运行还没备份时的兜底
OUT = os.path.join(ROOT, 'subpkg', 'anim_clean')
PREVIEW = os.path.join(ROOT, '.tmp_shots', 'bleed')

# 每套的格子宽高 = 图宽/4、图高/3（24 套全是 4 列 3 行）
RATIO = 0.14   # 碎块面积上限（相对主体）
EDGE = 2       # 判为"贴边"的像素带

# 少数格里有"和主体连通、但被格子边界切平"的边缘披风/肢体残片。
# 它们与主体连通，连通域判据抓不到，只能按观测定点裁掉。
# 格式: 文件名 -> [(帧号, x0, x1, y0, y1, 颜色)]，颜色 'red' 表示只擦披风红像素，
# 'all' 表示矩形内全擦（使用前必须确认矩形不与主体重叠）。
# 每条都是逐格放大肉眼确认过的，改动前务必重新看图核对。
HARD_CUTS = {
    'anim_xiahou_walk.png': [
        # f2 左缘被切平的红披风 + 串进来的手写涂鸦（深褐细线，AI 出图签名）。
        # 分三条：先擦亮红，再擦左上衬边，最后擦中下部暗红+深褐涂鸦混合残边。
        (2, 0, 34, 128, 190, 'red'),   # f2 左缘亮红披风（翻面后飘在人物右侧）
        (2, 0, 14, 148, 178, 'all'),   # f2 左上衬边碎块(162px)
        (2, 14, 34, 155, 195, 'all'),  # f2 左下"l-Wi"式深褐涂鸦+暗红披风残边(约77px)
    ],
}

# 放宽面积上限的白名单：这些格里的碎块面积超过主体的 14%（死亡动画里
# "击飞的身体碎片"式大块残影），但逐格放大肉眼确认过与主体人物无关——
# 不是手里的戟，也不是姿势的一部分。对这些格把 RATIO 放宽到 0.5，
# 仍然要求"不连通 + 贴边"两条硬判据，不会误伤主体。
# 格式: 文件名 -> [帧号...]
HARD_WIPE = {
    'anim_xiahou_dead.png': [9, 10, 11],       # f9/f10/f11 左下角条状碎块 2245/2245/1775px
    'anim_xiahou_fdead.png': [6, 7, 9, 10, 11],  # 左缘"小人形残影"1420~3259px（最典型幻影）
    'anim_xiahou_bdead.png': [0, 5],          # 右侧火焰状披风碎片 2271/2552px
    'anim_xiahou_roll.png': [11],             # 头顶悬浮团块 3941px（roll 目前回退骨骼，防患）
}


def clean_cell(rgba, cw, ch, ratio=RATIO):
    """返回 (清洗后的 RGBA, 被擦碎块列表)。ratio 为碎块面积上限（相对主体）。"""
    alpha = rgba[:, :, 3] > 128
    lab, n = ndimage.label(alpha)
    if n <= 1:
        return rgba, []
    sizes = ndimage.sum(alpha, lab, range(1, n + 1))
    k_main = int(np.argmax(sizes)) + 1
    main_area = sizes[k_main - 1]
    erased = []
    out = rgba.copy()
    for k in range(1, n + 1):
        if k == k_main:
            continue
        if sizes[k - 1] >= main_area * ratio:
            continue
        ys, xs = np.nonzero(lab == k)
        if not len(xs):
            continue
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        touch = (x0 <= EDGE or x1 >= cw - 1 - EDGE or
                 y0 <= EDGE or y1 >= ch - 1 - EDGE)
        if not touch:
            continue
        out[ys, xs, 3] = 0
        erased.append((int(sizes[k - 1]), int(x0), int(x1), int(y0), int(y1)))
    return out, erased


def main():
    args = sys.argv[1:]
    dry = '--dry' in args
    args = [a for a in args if a != '--dry']
    files = sorted(f for f in os.listdir(ANIM) if f.endswith('.png'))
    if args:
        files = [f for f in files if any(a in f for a in args)]
    if not dry:
        os.makedirs(OUT, exist_ok=True)
        os.makedirs(PREVIEW, exist_ok=True)

    total = 0
    for fn in files:
        im = Image.open(os.path.join(ANIM, fn)).convert('RGBA')
        W, H = im.size
        cw, ch = W // 4, H // 3
        arr = np.array(im)
        out = arr.copy()
        report = []
        wipes = HARD_WIPE.get(fn, [])
        for i in range(12):
            r, c = divmod(i, 4)
            y0, y1 = r * ch, (r + 1) * ch
            x0, x1 = c * cw, (c + 1) * cw
            cleaned, erased = clean_cell(arr[y0:y1, x0:x1], cw, ch,
                                         ratio=0.5 if i in wipes else RATIO)
            # 定点裁边（连通域判据抓不到的"主体被切平"残片）
            for hf, hx0, hx1, hy0, hy1, hcol in HARD_CUTS.get(fn, []):
                if hf != i:
                    continue
                sub = cleaned[hy0:hy1, hx0:hx1]
                if hcol == 'red':
                    rr, gg, bb = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]
                    mask = (rr > 90) & (rr - gg > 40) & (rr - bb > 30)
                    sub[mask, 3] = 0
                    cleaned[hy0:hy1, hx0:hx1] = sub
                    erased.append((int(mask.sum()), hx0, hx1, hy0, hy1))
                elif hcol == 'all':
                    n_cut = int((sub[:, :, 3] > 128).sum())
                    sub[:, :, 3] = 0
                    cleaned[hy0:hy1, hx0:hx1] = sub
                    erased.append((n_cut, hx0, hx1, hy0, hy1))
            out[y0:y1, x0:x1] = cleaned
            if erased:
                report.append((i, erased))
                total += len(erased)
        tag = fn.replace('anim_xiahou_', '').replace('.png', '')
        if report:
            print('%-10s 擦除 %2d 格: %s' % (
                tag, len(report),
                ' '.join('f%d(%d)' % (i, len(e)) for i, e in report)))
        else:
            print('%-10s 无串格碎块' % tag)

        if not dry and report:
            Image.fromarray(out).save(os.path.join(OUT, fn))
            # 预览：上排原始 / 下排清洗，只放被擦过的格
            cells = []
            for i, _ in report:
                r, c = divmod(i, 4)
                y0, y1 = r * ch, (r + 1) * ch
                x0, x1 = c * cw, (c + 1) * cw
                bg = (232, 214, 178, 255)
                a = Image.fromarray(arr[y0:y1, x0:x1])
                b = Image.fromarray(out[y0:y1, x0:x1])
                for src in (a, b):
                    tile = Image.new('RGBA', (cw, ch), bg)
                    tile.alpha_composite(src)
                    cells.append((i, tile.convert('RGB')))
            if cells:
                tw, th = cw, ch
                cols = min(6, len(cells))
                rows = (len(cells) + cols - 1) // cols * 2
                sheet = Image.new('RGB', (tw * cols, th * rows), (20, 24, 30))
                for j, (i, tile) in enumerate(cells):
                    col = j % cols
                    row = (j // cols) * 2
                    sheet.paste(tile, (col * tw, row * th))
                    sheet.paste(tile, (col * tw, (row + 1) * th))
                sheet.save(os.path.join(PREVIEW, 'BL_%s.png' % tag))
    print('\n合计擦除碎块:', total, '(dry=%s)' % dry)


if __name__ == '__main__':
    main()
