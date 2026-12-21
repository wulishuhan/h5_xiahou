# -*- coding: utf-8 -*-
"""量化"这 12 格到底是不是一次连续动作"。

做法：每格取不透明掩码，算质心位移、面积比、与前一帧的 IoU。
一次连续动作相邻帧应该：质心小幅移动、面积基本不变、IoU 较高。
若某处 IoU 骤降 / 面积突变，说明素材在那里"换了个人/换了姿势"。
"""
import os
import numpy as np
from PIL import Image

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

def cells(fn, cols, cw, ch):
    a = np.array(Image.open(os.path.join(ANIM, fn)).convert('RGBA'))
    out = []
    for i in range(12):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        out.append(a[cy:cy + ch, cx:cx + cw, 3] > 128)
    return out

print('%-8s  %s' % ('atlas', 'IoU(与前帧) | 质心位移px | 面积比   断点标 !'))
summary = []
for name, fn, cols, cw, ch in SPECS:
    ms = cells(fn, cols, cw, ch)
    ious, shifts, ratios = [], [], []
    for i in range(1, 12):
        A, B = ms[i - 1], ms[i]
        inter = (A & B).sum()
        uni = (A | B).sum()
        ious.append(float(inter) / uni if uni else 0.0)
        ya, xa = np.nonzero(A); yb, xb = np.nonzero(B)
        if len(xa) and len(xb):
            d = np.hypot(xb.mean() - xa.mean(), yb.mean() - ya.mean())
        else:
            d = 999
        shifts.append(d)
        ratios.append(float(B.sum()) / A.sum() if A.sum() else 0)
    worst = int(np.argmin(ious))          # 最不连续的那一对
    bad_pairs = [i + 1 for i, v in enumerate(ious) if v < 0.55]   # 断点：帧 i -> i+1
    summary.append((name, np.mean(ious), min(ious), worst + 1, np.mean(shifts), max(shifts), bad_pairs))
    print('%-8s  meanIoU=%.2f  minIoU=%.2f@f%d->f%d  shift mean=%.1f max=%.1f  断点=%s'
          % (name, np.mean(ious), min(ious), worst + 1, worst + 2, np.mean(shifts), max(shifts), bad_pairs or '-'))

print('\n==== 最不连贯的 8 套（按 meanIoU 升序）====')
for row in sorted(summary, key=lambda r: r[1])[:8]:
    print('  %-8s meanIoU=%.2f  min=%.2f@f%d->f%d  位移max=%.0fpx  断点=%s' % (row[0], row[1], row[2], row[3], row[3] + 1, row[5], row[6] or '-'))
