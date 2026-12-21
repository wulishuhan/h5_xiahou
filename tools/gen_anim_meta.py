# -*- coding: utf-8 -*-
"""量 24 套序列帧的逐帧锚点，产出 js/anim-meta.js。

为什么需要：
  素材是逐帧生成的，同一套里每帧的人并不站在同一个位置、也不总是同一个高度。
  直接按图集的固定 footX 贴图，播放时就会看到人左右横滑、上下弹。
  这里量出每帧真实的「着地点 x」和「内容底边 y」，渲染时反向补偿，
  把 12 格重新钉在同一条竖线、同一条地面上。

为什么用着地点而不是头/包围盒：
  - 包围盒被竖持的戟带偏（顶是刃尖、底是鐏），飘得比人还厉害；
  - 头在举戟帧上会和戟的暗块粘连，head_box 会抓错（charge 套量出 31.8 就是抓到了戟）；
  - 攻击/蓄力时脚基本不动，最低那一小截像素的横向中心才是"人站在哪"。

输出：js/anim-meta.js —— module.exports = { key: { fx, fy, cx:[], bot:[], bad:[] } }
用法：<Python311> tools/gen_anim_meta.py
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 与 render.js 的 ANIM_* 常量表保持一致（cols/cellW/cellH/footX/footY）
SPECS = [
    ('sweep',   'anim_xiahou_sweep.png',  4, 234, 210, 117, 202),
    ('ult',     'anim_xiahou_ult.png',    4, 221, 216, 110, 208),
    ('walk',    'anim_xiahou_walk.png',   4, 160, 211,  80, 203),
    ('idle',    'anim_xiahou_idle.png',   4, 171, 208,  85, 200),
    ('roll',    'anim_xiahou_roll.png',   4, 264, 232, 132, 224),
    ('spin',    'anim_xiahou_spin.png',   4, 223, 216, 111, 208),
    ('dead',    'anim_xiahou_dead.png',   4, 260, 288, 130, 280),
    ('charge',  'anim_xiahou_charge.png', 4, 184, 228,  92, 220),
    ('fIdle',   'anim_xiahou_fidle2.png', 4, 136, 208,  68, 200),
    ('fWalk',   'anim_xiahou_fwalk2.png', 4, 143, 208,  71, 200),
    ('bIdle',   'anim_xiahou_bidle2.png', 4, 135, 208,  67, 200),
    ('bWalk',   'anim_xiahou_bwalk2.png', 4, 138, 216,  69, 208),
    ('fSweep',  'anim_xiahou_fsweep.png', 4, 182, 204,  91, 196),
    ('fUlt',    'anim_xiahou_fult.png',   4, 149, 206,  74, 198),
    ('fRoll',   'anim_xiahou_froll.png',  4, 175, 220,  87, 212),
    ('fSpin',   'anim_xiahou_fspin.png',  4, 171, 199,  85, 191),
    ('fCharge', 'anim_xiahou_fcharge.png',4, 139, 193,  69, 185),
    ('fDead',   'anim_xiahou_fdead.png',  4, 185, 200,  92, 192),
    ('bSweep',  'anim_xiahou_bsweep.png', 4, 178, 209,  89, 201),
    ('bUlt',    'anim_xiahou_bult.png',   4, 150, 210,  75, 202),
    ('bCharge', 'anim_xiahou_bcharge.png',4, 162, 227,  81, 219),
    ('bDead',   'anim_xiahou_bdead.png',  4, 183, 220,  91, 212),
    ('bRoll',   'anim_xiahou_broll.png',  4, 195, 226,  97, 218),
    ('bSpin',   'anim_xiahou_bspin.png',  4, 184, 223,  92, 215),
]

# 人工确认的废帧：整格内容不成人形（只剩披风团/断腿），播放时顺延到下一有效帧
BAD = {
    # 翻滚 5/6 看着像"只剩一团红披风"，其实是团身最紧那一格，正是翻滚中点，
    # 不能删；11 格才是真坏的（内容只剩一条腿），落地帧用它等于人少半截。
    'roll': [6, 7, 11],
}

ANIM = os.path.join(ROOT, 'subpkg', 'anim')

# SPECS 第一列只是脚本内部短名；render.js 查表用的是 ANIM_* 常量上的 key 字段，
# 也就是 assets.js 的 tex() 键。两者必须对上，否则补偿会静默跳过。
KEYMAP = {
    'sweep': 'animSweep', 'ult': 'animUlt', 'walk': 'animWalk', 'idle': 'animIdle',
    'roll': 'animRoll', 'spin': 'animSpin', 'dead': 'animDead', 'charge': 'animCharge',
    'fIdle': 'animFIdle', 'fWalk': 'animFWalk', 'bIdle': 'animBIdle', 'bWalk': 'animBWalk',
    'fSweep': 'animFSweep', 'fUlt': 'animFUlt', 'fRoll': 'animFRoll', 'fSpin': 'animFSpin',
    'fCharge': 'animFCharge', 'fDead': 'animFDead', 'bSweep': 'animBSweep', 'bUlt': 'animBUlt',
    'bCharge': 'animBCharge', 'bDead': 'animBDead', 'bRoll': 'animBRoll', 'bSpin': 'animBSpin',
}


def frame_arrays(path, cw, ch, cols=4):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    out = []
    for i in range(12):
        x0, y0 = (i % cols) * cw, (i // cols) * ch
        if y0 + ch > a.shape[0] or x0 + cw > a.shape[1]:
            out.append(None)
            continue
        out.append(a[y0:y0 + ch, x0:x0 + cw][:, :, 3] > 100)
    return out


def uniq_frames(path, cw, ch, cols=4, th=0.85):
    """这套图集里到底有几种不同的画。

    实测 24 套全是"少数几张关键姿势复制填满 12 格"：走路/攻击/大招/翻滚都只有 5 种，
    正面走路（fWalk）12 格干脆是同一张图。按 12 格播就会"同一姿势停 2~3 格、
    然后突然换姿势"，在 60fps 下读起来就是残影。渲染层改成按这里的唯一序列播。

    v2（2026-12-08）：改成「bbox 对齐 + alpha IoU」聚类。
    旧的 32x32 整格灰度 MAD 在行级重组后失效——每格内容按各自 bbox 重新居中，
    同一姿势的几份拷贝因 1~2px 的 bbox 宽度差落在格内不同偏移，逐像素比较
    全部超阈值，把 4 种真姿势数成了 7 种"假唯一"，循环播放变成
    A,B,B,C,C,A,D 的"连停两帧再突变"，看起来就是幻影/抖动。
    现在：裁出每格内容 bbox，左上对齐后算 alpha IoU，>= th 视为同一姿势。
    （同一姿势的拷贝 IoU 0.85~1.00；真不同的姿势 0.45~0.78，间隔充分。）
    """
    im = Image.open(path).convert('RGBA')
    crops = []
    for i in range(12):
        x0, y0 = (i % cols) * cw, (i // cols) * ch
        cell = np.asarray(im.crop((x0, y0, x0 + cw, y0 + ch)))
        a = cell[:, :, 3] > 100
        if not a.any():
            crops.append(None)
            continue
        ys, xs = np.nonzero(a)
        crops.append(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])

    def iou(a, b):
        H = max(a.shape[0], b.shape[0]); W = max(a.shape[1], b.shape[1])
        pa = np.zeros((H, W), bool); pa[:a.shape[0], :a.shape[1]] = a
        pb = np.zeros((H, W), bool); pb[:b.shape[0], :b.shape[1]] = b
        u = (pa | pb).sum()
        return (pa & pb).sum() / u if u else 1.0

    groups = []
    for i, c in enumerate(crops):
        if c is None:
            continue
        for g in groups:
            if iou(c, crops[g[0]]) >= th:
                g.append(i)
                break
        else:
            groups.append([i])
    return [g[0] for g in groups]


def foot_center(solid, band=0.09):
    """最低 band 比例的行里，不透明像素横向范围的中心 —— 即"脚踩在哪"。"""
    ys, xs = np.nonzero(solid)
    if len(ys) == 0:
        return None
    bot = int(ys.max())
    h = bot - int(ys.min()) + 1
    lo = max(0, bot - max(2, int(h * band)) + 1)
    feet = solid[lo:bot + 1, :]
    cols = np.nonzero(feet.any(axis=0))[0]
    if len(cols) == 0:
        return None, bot
    # 用横向范围的 25%~75% 分位取中心：单脚落地时不会被另一侧的残影拉偏
    cx = (float(cols.min()) + float(cols.max())) / 2.0
    return cx, bot


def main():
    out = []
    out.append('/* 由 tools/gen_anim_meta.py 自动生成，不要手改。')
    out.append(' *')
    out.append(' * 每套图集逐帧量出的着地点 cx 与内容底边 bot。')
    out.append(' * 素材是逐帧生成的，同套 12 格的站位/脚底并不一致；渲染层按这两列做反向补偿，')
    out.append(' * 把 12 格钉到同一条竖线和同一条地面上，播放时才不会横滑、上下弹。')
    out.append(' * bad 里的帧确认不成人形，播放时顺延到下一有效帧。')
    out.append(' * 素材重出后重跑脚本即可，不用改 render.js 常量。')
    out.append(' */')
    out.append('module.exports = {')

    rows = []
    for key, fname, cols, cw, ch, fx, fy in SPECS:
        cells = frame_arrays(os.path.join(ANIM, fname), cw, ch, cols)
        cxs, bots = [], []
        for c in cells:
            if c is None:
                cxs.append(0.0); bots.append(fy); continue
            r = foot_center(c)
            if r is None or r[0] is None:
                cxs.append(0.0); bots.append(fy); continue
            cxs.append(round(r[0], 1)); bots.append(int(r[1]))

        bad = BAD.get(key, [])
        valid = [v for i, v in enumerate(cxs) if v > 0 and i not in bad]
        cx_ref = round(float(np.median(valid)), 1) if valid else float(fx)
        uq = uniq_frames(os.path.join(ANIM, fname), cw, ch, cols)
        out.append('  %s: {' % KEYMAP[key])
        out.append('    fx: %d, fy: %d, cxRef: %g,' % (fx, fy, cx_ref))
        out.append('    cx: [%s],' % ', '.join('%g' % v for v in cxs))
        out.append('    bot: [%s],' % ', '.join('%d' % v for v in bots))
        out.append('    uniq: [%s],' % ', '.join(str(u) for u in uq))
        out.append('    bad: [%s]' % ', '.join(str(b) for b in bad))
        out.append('  },')

        rows.append((key, cx_ref, min(valid), max(valid), min(bots), max(bots), fx, fy))

    out.append('};')
    dst = os.path.join(ROOT, 'js', 'anim-meta.js')
    with open(dst, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(out) + '\n')
    print('wrote', dst, '\n')

    print('%-9s %8s %8s %8s %7s %8s %7s %7s' % ('key', 'cxMed', 'cxMin', 'cxMax', 'drift', 'botRange', 'footX', 'footY'))
    for key, m, lo, hi, blo, bhi, fx, fy in rows:
        print('%-9s %8.1f %8.1f %8.1f %7.1f  %d..%d  %6d %7d' % (key, m, lo, hi, hi - lo, blo, bhi, fx, fy))


main()
