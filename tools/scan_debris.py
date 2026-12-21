# -*- coding: utf-8 -*-
"""找出每格里"和主体不连通的孤立碎块"——素材生成时残留的戟刃/红缨/披风片。

判据：不透明掩码做连通域，最大块是人物本体；
其余块只要 (a) 面积超过阈值、(b) 与最大块的距离超过阈值，就算孤立碎片。
握在手里的戟因为和有手指的像素连通，不会误判。
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANIM = os.path.join(ROOT, 'subpkg', 'anim')

SPECS = [
    ('sweep',   'anim_xiahou_sweep.png',  4, 234, 210),
    ('ult',     'anim_xiahou_ult.png',    4, 221, 216),
    ('walk',    'anim_xiahou_walk.png',   4, 160, 211),
    ('idle',    'anim_xiahou_idle.png',   4, 171, 208),
    ('roll',    'anim_xiahou_roll.png',   4, 264, 232),
    ('spin',    'anim_xiahou_spin.png',   4, 223, 216),
    ('dead',    'anim_xiahou_dead.png',   4, 260, 288),
    ('charge',  'anim_xiahou_charge.png', 4, 184, 228),
    ('fIdle',   'anim_xiahou_fidle2.png', 4, 136, 208),
    ('fWalk',   'anim_xiahou_fwalk2.png', 4, 143, 208),
    ('bIdle',   'anim_xiahou_bidle2.png', 4, 135, 208),
    ('bWalk',   'anim_xiahou_bwalk2.png', 4, 138, 216),
    ('fSweep',  'anim_xiahou_fsweep.png', 4, 182, 204),
    ('fUlt',    'anim_xiahou_fult.png',   4, 149, 206),
    ('fRoll',   'anim_xiahou_froll.png',  4, 175, 220),
    ('fSpin',   'anim_xiahou_fspin.png',  4, 171, 199),
    ('fCharge', 'anim_xiahou_fcharge.png',4, 139, 193),
    ('fDead',   'anim_xiahou_fdead.png',  4, 185, 200),
    ('bSweep',  'anim_xiahou_bsweep.png', 4, 178, 209),
    ('bUlt',    'anim_xiahou_bult.png',   4, 150, 210),
    ('bCharge', 'anim_xiahou_bcharge.png',4, 162, 227),
    ('bDead',   'anim_xiahou_bdead.png',  4, 183, 220),
    ('bRoll',   'anim_xiahou_broll.png',  4, 195, 226),
    ('bSpin',   'anim_xiahou_bspin.png',  4, 184, 223),
]

MIN_AREA = 90      # 小于这个当描边噪点
MIN_GAP = 6        # 与主体的最小间距（像素），贴着的算连体

total = 0
for name, fn, cols, cw, ch in SPECS:
    a = np.array(Image.open(os.path.join(ANIM, fn)).convert('RGBA'))
    solid_all = a[:, :, 3] > 100
    hits = []
    for i in range(12):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        m = solid_all[cy:cy + ch, cx:cx + cw]
        lab, n = ndimage.label(m)
        if n == 0:
            continue
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        main = int(np.argmax(sizes)) + 1
        ys, xs = np.nonzero(lab == main)
        # 主体外扩 MIN_GAP 的包围盒，用来判断碎片是否"离得远"
        y0, y1 = max(0, ys.min() - MIN_GAP), min(ch - 1, ys.max() + MIN_GAP)
        x0, x1 = max(0, xs.min() - MIN_GAP), min(cw - 1, xs.max() + MIN_GAP)
        for g in range(1, n + 1):
            if g == main or sizes[g - 1] < MIN_AREA:
                continue
            gy, gx = np.nonzero(lab == g)
            inside = ((gy >= y0) & (gy <= y1) & (gx >= x0) & (gx <= x1)).mean()
            if inside < 0.6:      # 大部分落在主体包围盒外 → 孤立碎片
                hits.append((i, int(sizes[g - 1]), int(gx.mean()), int(gy.mean())))
    if hits:
        total += len(hits)
        desc = '; '.join('f%d 面积%d @(%d,%d)' % (i, s, x, y) for i, s, x, y in hits)
        print('%-8s %d 块: %s' % (name, len(hits), desc))
    else:
        print('%-8s 干净' % name)
print('\n合计疑似孤立碎片 %d 块' % total)
