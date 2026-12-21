# -*- coding: utf-8 -*-
"""直接扫 24 套序列帧素材，找"一格里有多个身体"的残影帧。

判据：红色披风是全套最稳定的标识色。同一格里如果出现 2 个以上
面积可观的红色连通域，说明这一格画了两个人（残影/拖影/分身）。
同时报告每格内容是否顶到格边（被裁断）。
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

MIN_BLOB = 260   # 小于这个面积的红块当噪点/装饰

def analyze(name, fn, cols, cw, ch):
    path = os.path.join(ANIM, fn)
    im = Image.open(path).convert('RGBA')
    a = np.array(im).astype(int)
    rgb, alpha = a[:, :, :3], a[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    # 披风/头绳的红：高 R、明显压过 G
    red = (r > 95) & (r - g > 42) & (r - b > 32) & (alpha > 128)
    solid = alpha > 128

    rows = []
    for i in range(12):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        cell = red[cy:cy + ch, cx:cx + cw]
        sol = solid[cy:cy + ch, cx:cx + cw]
        lab, n = ndimage.label(cell)
        sizes = ndimage.sum(cell, lab, range(1, n + 1)) if n else np.array([])
        big = sorted([int(s) for s in sizes if s >= MIN_BLOB], reverse=True)
        # 内容是否顶到格边
        ys, xs = np.nonzero(sol)
        edge = ''
        if len(xs):
            if xs.min() <= 1: edge += 'L'
            if xs.max() >= cw - 2: edge += 'R'
            if ys.min() <= 1: edge += 'T'
            if ys.max() >= ch - 2: edge += 'B'
        rows.append((i, len(big), big[:3], edge))
    return rows

print('%-8s %s' % ('atlas', 'per-frame: redBlobs[areas]  edge-clip'))
issues = []
for name, fn, cols, cw, ch in SPECS:
    rows = analyze(name, fn, cols, cw, ch)
    line = []
    for i, nb, areas, edge in rows:
        tag = '%d' % nb
        if nb >= 2: tag += '!'
        if edge: tag += edge
        line.append(tag)
    print('%-8s %s' % (name, ' '.join('%-4s' % t for t in line)))
    for i, nb, areas, edge in rows:
        if nb >= 2:
            issues.append((name, i, nb, areas, edge))
        if edge:
            issues.append((name, i, 0, [], edge))

print('\n==== 可疑：一格多个红块（残影） ====')
for name, i, nb, areas, edge in issues:
    if nb >= 2:
        print('  %-8s f%-2d  %d 块  %s' % (name, i, nb, areas))
print('\n==== 内容顶到格边（被裁） ====')
for name, i, nb, areas, edge in issues:
    if nb == 0 and edge:
        print('  %-8s f%-2d  裁边方向 %s' % (name, i, edge))
