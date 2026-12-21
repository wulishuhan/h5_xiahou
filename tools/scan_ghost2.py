# -*- coding: utf-8 -*-
"""量化每格的"半透明重影"程度。

真残影（拖影/分身）会把人物的一大片画成半透明，alpha 落在中间值；
正常抗锯齿只在外轮廓一圈几十个像素。所以看中间 alpha 占比就能定位。
同时生成 24 套的缩略总览图，方便肉眼复核。
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANIM = os.path.join(ROOT, 'subpkg', 'anim')
OUT = os.path.join(ROOT, '.tmp_shots')
os.makedirs(OUT, exist_ok=True)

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

print('%-8s %s' % ('atlas', '  半透明占比% / 每格   (标 * 表示 >6%，疑似拖影)'))
report = []
for name, fn, cols, cw, ch in SPECS:
    a = np.array(Image.open(os.path.join(ANIM, fn)).convert('RGBA'))
    alpha = a[:, :, 3]
    vals = []
    for i in range(12):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        al = alpha[cy:cy + ch, cx:cx + cw]
        solid = (al > 24).sum()
        mid = ((al > 40) & (al < 215)).sum()
        vals.append(0.0 if solid == 0 else mid * 100.0 / solid)
    report.append((name, vals))
    print('%-8s %s' % (name, ' '.join(('*%4.1f' if v > 6 else ' %4.1f') % v for v in vals)))

print('\n==== 半透明占比 >6% 的格（疑似残影/拖影）====')
for name, vals in report:
    hot = [(i, v) for i, v in enumerate(vals) if v > 6]
    if hot:
        print('  %-8s %s' % (name, ', '.join('f%d=%.1f%%' % (i, v) for i, v in sorted(hot, key=lambda t: -t[1]))))

# ---- 缩略总览：每套 12 格，4 套一张 ----
SC = 0.62
for g in range(6):
    group = SPECS[g * 4:(g + 1) * 4]
    if not group: break
    tiles = []
    for name, fn, cols, cw, ch in group:
        a = Image.open(os.path.join(ANIM, fn)).convert('RGBA')
        for i in range(12):
            cx, cy = (i % cols) * cw, (i // cols) * ch
            c = a.crop((cx, cy, cx + cw, cy + ch))
            tiles.append(c.resize((int(cw * SC), int(ch * SC))))
    tw, th = tiles[0].size
    sheet = Image.new('RGB', (tw * 6, th * 4 * 2), (26, 30, 38))
    for t_i, t in enumerate(tiles):
        row = t_i // 6          # 0..7
        col = t_i % 6
        sheet.paste(t, (col * tw, row * th), t)
    p = os.path.join(OUT, 'SRC_%d.png' % g)
    sheet.save(p)
    print('sheet', p, sheet.size, '->', [x[0] for x in group])
