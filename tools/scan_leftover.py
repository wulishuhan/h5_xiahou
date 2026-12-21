#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""对当前 subpkg/anim/（清洗后）做漏网检测。

clean_bleed.py 的判据很保守（面积<主体14% + 贴边2px 才擦），
这个脚本用宽松判据列出所有"与主体不连通的独立块"，
按可疑度排序，人工决定要不要补进 HARD_CUTS / 放宽判据。

可疑度 = 面积大小（相对主体）× 是否贴边。
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANIM = os.path.join(ROOT, 'subpkg', 'anim')
EDGE = 2

suspects = []
for fn in sorted(os.listdir(ANIM)):
    if not fn.endswith('.png'):
        continue
    im = Image.open(os.path.join(ANIM, fn)).convert('RGBA')
    W, H = im.size
    cw, ch = W // 4, H // 3
    arr = np.array(im)
    for i in range(12):
        r, c = divmod(i, 4)
        y0, y1 = r * ch, (r + 1) * ch
        x0, x1 = c * cw, (c + 1) * cw
        alpha = arr[y0:y1, x0:x1, 3] > 128
        if not alpha.any():
            continue
        lab, n = ndimage.label(alpha)
        if n <= 1:
            continue
        sizes = ndimage.sum(alpha, lab, range(1, n + 1))
        k_main = int(np.argmax(sizes)) + 1
        main_area = sizes[k_main - 1]
        for k in range(1, n + 1):
            if k == k_main:
                continue
            area = sizes[k - 1]
            if area < 40:  # 40px 以下在游戏里根本看不见
                continue
            ys, xs = np.nonzero(lab == k)
            bx0, bx1 = xs.min(), xs.max()
            by0, by1 = ys.min(), ys.max()
            touch = (bx0 <= EDGE or bx1 >= cw - 1 - EDGE or
                     by0 <= EDGE or by1 >= ch - 1 - EDGE)
            # 疑似漏网：不连通且贴边，但面积 >= 14%（clean_bleed 不敢擦的大块）
            # 或 不连通但不贴边（孤岛）
            ratio = area / max(main_area, 1)
            if touch and ratio >= 0.14:
                level = 'HIGH'
            elif touch:
                level = 'MED'   # 理论上已被 clean_bleed 擦过，这里不该出现
            else:
                level = 'LOW'   # 不贴边孤岛，可能是画的一部分（如脱手武器）
            suspects.append((level, fn, i, int(area), round(ratio, 2),
                             (int(bx0), int(bx1), int(by0), int(by1))))

suspects.sort(key=lambda s: (s[0], -s[4]))
if not suspects:
    print('当前 anim/ 无任何 >=40px 的不连通独立块。')
for s in suspects:
    print('%-4s %-28s f%-2d area=%-6d ratio=%-5s bbox=%s' %
          (s[0], s[1].replace('anim_xiahou_', '').replace('.png', ''),
           s[2], s[3], s[4], s[5]))
print('\n共', len(suspects), '个候选')
