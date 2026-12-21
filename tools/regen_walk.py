# -*- coding: utf-8 -*-
"""重新生成序列帧图集：把 AI 生成的单行 4 人长条切成 12 格新图集。

2026-12-10 起支持多套规格（walk 侧身 / fWalk 正面 / bWalk 背面），流程：
  1. 读 .tmp_shots/regen/ 下的行图（1536x1024 RGB，白底）；
  2. 白底抠除：近白(>=235)且与图边连通的区域判为背景，
     再把背景边缘 2px 内的近白(>=200)晕圈也擦掉（不伤内部白毛领/刀刃高光，
     它们被深色轮廓包裹、不与图边连通）；
  3. 8-连通域分人：主块 = 面积 >= 最大块 5%，小碎片（披风穗/枪缨）归入
     x 覆盖最近的主块；
  4. 每人裁 bbox -> 等比缩放到目标身高 -> 底边对齐 cell 内 footY、水平居中；
  5. 按行序拼成 4列x3行 图集（cell 尺寸与 render.js ANIM_* 一致）。

目标身高用 bbox 口径（含伸出头顶的枪尖），生成时 prompt 强制持枪角度与参考一致，
bbox 高一致即身体高基本一致。
输出 <out> + .tmp_shots/regen/frames/<tag>_f<i>.png + contact_<tag>.png
用法：<Python311> tools/regen_walk.py [walk|fwalk|bwalk|all]
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGEN = os.path.join(ROOT, '.tmp_shots', 'regen')
FRAMES = os.path.join(REGEN, 'frames')

# 与 render.js ANIM_* / gen_anim_meta.py SPECS 一致；TARGET_H=参考帧 bbox 高
SPECS = {
    'walk': {
        'out': 'anim_xiahou_walk_new.png',
        'cell_w': 160, 'cell_h': 211, 'foot_y': 203, 'target_h': 191,
        'rows': [
            '2D_game_sprite_sheet__one_sing_2026-12-10T02-35-53.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T02-37-55.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T02-38-13.png',
        ],
    },
    'fwalk': {
        'out': 'anim_xiahou_fwalk2_new.png',
        'cell_w': 143, 'cell_h': 208, 'foot_y': 200, 'target_h': 189,
        'rows': [
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-46-10.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-46-28.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-46-44.png',
        ],
    },
    'bwalk': {
        'out': 'anim_xiahou_bwalk2_new.png',
        'cell_w': 138, 'cell_h': 216, 'foot_y': 208, 'target_h': 198,
        'rows': [
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-47-07.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-47-26.png',
            '2D_game_sprite_sheet__one_sing_2026-12-10T06-47-49.png',
        ],
    },
}


def key_white(im):
    """白底 -> alpha。泛洪自图边，只擦与外界连通的白，内部白色细节不受影响。"""
    rgb = np.asarray(im.convert('RGB')).astype(np.int16)
    near_white = rgb.min(axis=2) >= 235
    lab, n = ndimage.label(near_white, structure=np.ones((3, 3), int))
    border_labels = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
    border_labels.discard(0)
    bg = np.isin(lab, list(border_labels))
    # 晕圈：背景边缘 2px 内的近白像素也判背景（AI 出图边缘带浅灰光晕）
    for _ in range(2):
        grow = ndimage.binary_dilation(bg, np.ones((3, 3), int)) & (rgb.min(axis=2) >= 200)
        if not grow.any():
            break
        bg |= grow
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    return np.dstack([np.asarray(im.convert('RGB')), alpha])


def split_figures(rgba):
    """一行图 -> 按从左到右顺序的人物 RGBA 列表。"""
    solid = rgba[:, :, 3] > 100
    lab, n = ndimage.label(solid, structure=np.ones((3, 3), int))
    if n == 0:
        return []
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    big = [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * 0.05]
    # 每个主块的 x 范围
    boxes = {}
    for b in big:
        ys, xs = np.nonzero(lab == b)
        boxes[b] = (xs.min(), xs.max())
    # 小碎片归入 x 覆盖/最近的主块
    assign = {b: [b] for b in big}
    for i, s in enumerate(sizes):
        lid = i + 1
        if lid in boxes:
            continue
        ys, xs = np.nonzero(lab == lid)
        cx = (xs.min() + xs.max()) / 2.0
        best = min(big, key=lambda b: min(abs(cx - boxes[b][0]), abs(cx - boxes[b][1])))
        assign[best].append(lid)
    figs = []
    for b in sorted(big, key=lambda b: boxes[b][0]):
        mask = np.isin(lab, assign[b])
        ys, xs = np.nonzero(mask)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        crop = rgba[y0:y1, x0:x1].copy()
        crop[:, :, 3] = np.where(mask[y0:y1, x0:x1], crop[:, :, 3], 0)
        figs.append(crop)
    return figs


def place(fig, cw, ch, foot_y, target_h):
    """缩放到 target_h，底边贴 foot_y、水平居中，返回 cell RGBA。"""
    h, w = fig.shape[:2]
    sc = target_h / float(h)
    nw, nh = max(1, int(round(w * sc))), target_h
    fig = np.asarray(Image.fromarray(fig).resize((nw, nh), Image.LANCZOS))
    if nw > cw:
        fig = fig[:, :cw]
        nw = cw
    cell = np.zeros((ch, cw, 4), np.uint8)
    x0 = (cw - nw) // 2
    y1 = foot_y + 1          # 内容底边落在 foot_y
    y0 = y1 - nh
    cell[y0:y1, x0:x0 + nw] = fig
    return cell


def build(tag):
    spec = SPECS[tag]
    cw, ch, foot_y, target_h = spec['cell_w'], spec['cell_h'], spec['foot_y'], spec['target_h']
    os.makedirs(FRAMES, exist_ok=True)
    all_figs = []
    for fn in spec['rows']:
        im = Image.open(os.path.join(REGEN, fn))
        figs = split_figures(key_white(im))
        print('%s %s -> %d figures' % (tag, fn, len(figs)))
        all_figs.extend(figs)
    assert len(all_figs) == 12, '%s: expect 12 figures, got %d' % (tag, len(all_figs))

    sheet = Image.new('RGBA', (cw * 4, ch * 3), (0, 0, 0, 0))
    for i, fig in enumerate(all_figs):
        cell = place(fig, cw, ch, foot_y, target_h)
        x0, y0 = (i % 4) * cw, (i // 4) * ch
        sheet.paste(Image.fromarray(cell), (x0, y0))
        Image.fromarray(cell).save(os.path.join(FRAMES, '%s_f%02d.png' % (tag, i)))

    out = os.path.join(ROOT, 'subpkg', 'anim', spec['out'])
    sheet.save(out)
    print('saved', out, sheet.size)

    contact = Image.new('RGBA', (cw * 4, ch * 3), (40, 40, 40, 255))
    contact.alpha_composite(sheet)
    contact.save(os.path.join(REGEN, 'contact_%s.png' % tag))
    print('saved contact_%s.png' % tag)


if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    for t in (list(SPECS) if which == 'all' else [which]):
        build(t)
