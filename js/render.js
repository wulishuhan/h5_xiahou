'use strict';
/* 等距渲染层：全部用 Canvas2D 路径手绘，零图片素材。
 * 绘制顺序 = 远景 → 地面 → 地面预警 → 按纵深排序的实体 → 空中特效 → HUD → 场景面板。 */

var combatMod = require('./combat.js');
var enemiesMod = require('./enemies.js');
var arenaMod = require('./arena.js');
var levelsMod = require('./levels.js');
var upgradeMod = require('./upgrade.js');
var blessingsMod = require('./blessings.js');
var allyMod = require('./ally.js');
var magatamaMod = require('./magatama.js');
var animMeta = require('./anim-meta.js');
var rigMod = require('./rig.js');
var M = arenaMod.M;
var RIG = rigMod.createRig();
var UPGRADES = upgradeMod.UPGRADES;

var PAL = {
  ink: '#e9edf7',
  dim: '#8b93a8',
  gold: '#ffd166',
  amber: '#ffb347',
  red: '#ff5d5d',
  blood: '#b8352c',
  jade: '#66e0a8',
  cyan: '#7fd8ff',
  violet: '#9b7bff',
  bg0: '#070a12',
  bg1: '#151d31',
  iron: '#323a4d',
  ironHi: '#4c5770',
  trim: '#d9a441',
  cape: '#8e2b2b',
  skin: '#e8c39b'
};

/* 每个主题给齐一整套配色：天空、台面砖、侧壁岩、包边、地面杂物、远景剪影。
 * 台面 a/b 是棋盘两色，edge 是场地轮廓，rim 是台沿亮边，sky/mesa 用来铺背景纵深。 */
/* 赛璐璐亮色版：台面是受光的暖沙/浅石，cliff 才是阴影面。
 * 原来九个主题全是夜蓝夜灰，拉近后地面和角色都糊在同一档亮度上；
 * 现在 sky 是白昼、a/b 差一档明度就够读砖缝，edge/cliff 负责把场地从背景里切出来。 */
var THEMES = {
  road: { a: '#e8c88c', b: '#dcbb7e', edge: '#96693a', glow: '#f2a53c', fog: 'rgba(255,232,190,0.16)',
    sky: '#bfe6f5', rim: '#fbeec6', cliff: '#b07c4a', cliffDark: '#7c5230', decal: '#c69a5e', mesa: '#9fd0b0', prop: '#a9773f' },
  field: { a: '#d6d98a', b: '#c8cd7a', edge: '#7d8a44', glow: '#8fd94f', fog: 'rgba(226,244,180,0.16)',
    sky: '#c4eaf0', rim: '#eef2b6', cliff: '#96a05c', cliffDark: '#616a34', decal: '#b3bb66', mesa: '#8cc79a', prop: '#7f8f42' },
  forest: { a: '#b6d487', b: '#a8c97b', edge: '#5c7a45', glow: '#6fd96a', fog: 'rgba(198,236,176,0.16)',
    sky: '#c9ecdc', rim: '#dcefb4', cliff: '#7a9159', cliffDark: '#4a5c37', decal: '#8fb46a', mesa: '#78bb8c', prop: '#6b8a4c' },
  temple: { a: '#eacd9f', b: '#dfbe8f', edge: '#95503a', glow: '#f2c14e', fog: 'rgba(255,214,168,0.16)',
    sky: '#ffd9ae', rim: '#f8ddba', cliff: '#b06a45', cliffDark: '#7a4229', decal: '#c9a071', mesa: '#dba07a', prop: '#a86844' },
  camp: { a: '#e4c58c', b: '#d8b87e', edge: '#947440', glow: '#e8a33d', fog: 'rgba(255,226,182,0.16)',
    sky: '#ffe0b6', rim: '#f6dcb4', cliff: '#a8834f', cliffDark: '#735934', decal: '#c19a63', mesa: '#c9a06a', prop: '#9c7a45' },
  altar: { a: '#dcd8e6', b: '#cfd0dd', edge: '#7c7494', glow: '#7fe0ea', fog: 'rgba(214,232,255,0.18)',
    sky: '#d3e6f7', rim: '#efeaf9', cliff: '#9c93b4', cliffDark: '#6a6184', decal: '#bcb4cc', mesa: '#a9b6d8', prop: '#8a7fa4' },
  pit: { a: '#e6d6b2', b: '#d9c9a5', edge: '#8f7a55', glow: '#d9c48a', fog: 'rgba(244,226,190,0.16)',
    sky: '#f0dcb4', rim: '#f6ead0', cliff: '#a8946a', cliffDark: '#6f5f42', decal: '#c4ae82', mesa: '#c2a87e', prop: '#9c8760' },
  gate: { a: '#e2a893', b: '#d69c88', edge: '#8f4a44', glow: '#ff8a5a', fog: 'rgba(255,198,168,0.16)',
    sky: '#ffb98a', rim: '#f2c6ae', cliff: '#a86a5c', cliffDark: '#6f4038', decal: '#bd8676', mesa: '#d98f6a', prop: '#9a5a4a' },
  endless: { a: '#cbbdd8', b: '#bfb1cd', edge: '#7a6290', glow: '#ff6ad5', fog: 'rgba(232,214,255,0.18)',
    sky: '#e2c9f2', rim: '#e6dcf2', cliff: '#9a80b4', cliffDark: '#66527e', decal: '#a994c4', mesa: '#b49ad4', prop: '#8a6fa4' }
};

/* 障碍是场地里的实体，颜色必须比台面重一档才站得住；
 * 但赛璐璐亮色下不能再压成黑块——原来柱子侧面 #31353c 比地面还深两级，
 * 拉近后就是一个挡视线的黑洞。现在统一走"亮顶面 + 中侧 + 深侧"的三段硬边。 */
var OB_STYLE = {
  stone: { top: '#d8cbb4', side: '#a8998d', dark: '#7a6f5c' },
  skull: { top: '#f0e6cc', side: '#c9b894', dark: '#8f8062' },
  tree: { top: '#a8d97e', side: '#6fa854', dark: '#4a7a3a' },
  wall: { top: '#e0d6c4', side: '#b3a68e', dark: '#7f7460' },
  coffin: { top: '#d9a86a', side: '#a87840', dark: '#6f4d26' },
  pillar: { top: '#e6d8c0', side: '#b8a88c', dark: '#847458' },
  banner: { top: '#e85a52', side: '#b83a38', dark: '#7d2626' },
  altar: { top: '#e8dcc4', side: '#b8ab90', dark: '#7f7460' },
  rubble: { top: '#cfc4ae', side: '#a09781', dark: '#6f6854' }
};

function themeOf(name) { return THEMES[name] || THEMES.road; }

/* #rrggbb 明暗偏移，用于从主题色推侧壁、面板等衍生色 */
function shadeHex(hex, amt) {
  if (!hex || hex.charAt(0) !== '#' || hex.length < 7) return hex;
  var v = parseInt(hex.slice(1, 7), 16);
  var rr = M.clamp(((v >> 16) & 255) + amt, 0, 255);
  var gg = M.clamp(((v >> 8) & 255) + amt, 0, 255);
  var bb = M.clamp((v & 255) + amt, 0, 255);
  var out = ((rr << 16) | (gg << 8) | bb).toString(16);
  while (out.length < 6) out = '0' + out;
  return '#' + out;
}

/* #rrggbb → rgba()，把主题色当半透明蒙色用 */
function rgbaOf(hex, a) {
  if (!hex || hex.charAt(0) !== '#' || hex.length < 7) return 'rgba(0,0,0,' + a + ')';
  var v = parseInt(hex.slice(1, 7), 16);
  return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')';
}

function createRenderer(opts) {
  var ctx = opts.ctx;
  var iso = opts.iso;
  /* 位图素材可选：测试与 node 冒烟里没有图，全部走矢量兜底 */
  var assets = opts.assets || { get: function () { return null; } };
  var r = {
    ctx: ctx,
    iso: iso,
    assets: assets,
    W: opts.W || 375,
    H: opts.H || 667,
    t: 0,
    horizon: 0,
    clouds: buildClouds(opts.seed || 20130124)
  };

  /* 取一张就绪的贴图；未就绪返回 null，调用方据此退回矢量画法 */
  function tex(key) { return assets.get ? assets.get(key) : null; }

  /* 云是赛璐璐的"星空替代物"：x/y 是归一化屏位，w 是团宽比例，
   * s 是整体缩放，p 只用来错开漂移相位。数量比星星少一半，
   * 因为一片云占的视觉面积顶十几颗星，多了天空就脏了。 */
  function buildClouds(seed) {
    var rand = M.rng(seed);
    var out = [];
    for (var i = 0; i < 11; i++) {
      out.push({ x: rand(), y: 0.03 + rand() * 0.30, w: 0.09 + rand() * 0.13,
        s: 0.7 + rand() * 0.8, p: rand() * 6.28 });
    }
    return out;
  }

  /* ---------- 基础工具 ---------- */
  function roundRect(x, y, w, h, rad) {
    var k = Math.min(rad, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + w - k, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + k);
    ctx.lineTo(x + w, y + h - k);
    ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
    ctx.lineTo(x + k, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - k);
    ctx.lineTo(x, y + k);
    ctx.quadraticCurveTo(x, y, x + k, y);
    ctx.closePath();
  }
  r.roundRect = roundRect;

  function text(str, x, y, size, color, align, opt) {
    opt = opt || {};
    if (typeof str !== 'string') str = String(str);
    ctx.save();
    ctx.font = (opt.bold === false ? '' : 'bold ') + Math.round(size) + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = opt.baseline || 'middle';
    if (opt.shadow) {
      ctx.shadowColor = opt.shadow;
      ctx.shadowBlur = opt.shadowBlur || 10;
    }
    if (opt.stroke) {
      ctx.lineWidth = opt.strokeWidth || 3;
      ctx.strokeStyle = opt.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color || PAL.ink;
    ctx.globalAlpha = opt.alpha === undefined ? 1 : opt.alpha;
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  r.text = text;

  /* 投影：径向渐变而不是实心椭圆。镜头拉近后一个 alpha 0.36 的黑椭圆
   * 读起来是地上挖了个坑，不是"人站在这儿"——边缘必须化开。
   * 渐变按圆算、用 scale 拉成椭圆，短轴方向才有同样的衰减。 */
  function shadow(cx, cy, rx, ry, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.34 : alpha;
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    var gr = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0.6)');
    gr.addColorStop(0.82, 'rgba(0,0,0,0.18)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* 世界朝向 → 屏幕方向角 */
  function screenAngle(fx, fy) {
    var ux = (fx - fy) * iso.tileW * 0.5;
    var uy = (fx + fy) * iso.tileH * 0.5;
    return Math.atan2(uy, ux);
  }

  /* 世界半径 → 屏幕像素（沿对角线取平均，够用即可） */
  function worldRpx(d) {
    return d * (iso.tileW * 0.5 + iso.tileH * 0.5) * 0.5 * 1.4;
  }
  r.worldRpx = worldRpx;

  /* ---------- 特效图集（Kenney Particle Pack，CC0 可商用）----------
   * 槽位顺序 = .tmp_shots/pack_fx.py 的 SLOTS，改一边必须改另一边。
   * 图集 8 列 x 4 行、每格 128px，颜色已在打包时按我们的调色板重着色。
   * 除 FX_GROUND 里那几格（焦痕/尘土/烟，压在地面上不发光）外，
   * 其余一律 'lighter' 叠加：赛璐璐的亮地面上，普通 alpha 混合的发光件根本看不见。 */
  var FX_COLS = 8, FX_CELL = 128;
  var FX_SLOTS = [
    'slash_wide', 'slash_thin', 'slash_cres', 'twirl_spin', 'twirl_loops',
    'flare_hit', 'star_crit', 'spark_white', 'spark_gold', 'spark_red',
    'spark_violet', 'spark_cyan', 'glow_soft', 'glow_gold', 'glow_jade',
    'ring_soft', 'ring_thin', 'ring_bold', 'magic_sigil', 'magic_runic',
    'magic_star', 'magic_burst', 'flame_core', 'muzzle_jet', 'flame_tall',
    'bolt_column', 'trace_streak',
    /* 2026-12-10 扩槽（完整 Kenney 包，槽位 27~52）：月牙/环/真火/火焰变体/
     * 喷焰/火花星形/符号/拖尾。顺序必须与 .tmp_shots/pack_fx.py 的 SLOTS 一致。 */
    'slash_arc4', 'twirl_slow', 'ring_ice', 'ring_soul',
    'fire_core', 'fire_lick', 'flame_blue', 'flame_jade', 'flame_violet', 'flame_gold',
    'jet_broad', 'jet_thin', 'jet_soul',
    'spark_pure', 'spark_ember', 'star_small', 'star_jade', 'star_white', 'star_violet', 'star_red',
    'symbol_heal', 'symbol_rune', 'streak_blue', 'streak_gold', 'streak_white', 'scratch_claw',
    /* 地面/体积层（FX_GROUND 按下标段划分，必须整体排在最后） */
    'smoke_puff', 'smoke_billow', 'scorch_a', 'scorch_b', 'dirt_clod',
    'dust_a', 'dust_b', 'dust_c', 'smoke_wisp', 'scorch_c', 'dust_peat'
  ];
  var FX = {};
  for (var fxi = 0; fxi < FX_SLOTS.length; fxi++) FX[FX_SLOTS[fxi]] = fxi;
  var FX_GROUND = {};
  for (var fgi = FX.smoke_puff; fgi < FX_SLOTS.length; fgi++) FX_GROUND[fgi] = 1;

  /* 把一格图集画到屏幕上。w 是正方形的边长（像素），sy 是纵向压扁系数
   * （等距地面用 0.5~0.55，立着的光效传 1）。
   * 返回 false 表示素材没到位，调用方退回矢量画法。 */
  function drawFxSprite(slot, cx, cy, w, alpha, rot, sy) {
    var im = tex('fxParticle');
    if (!im || !(slot >= 0) || !(w > 0.5) || alpha <= 0.004) return false;
    var col = slot % FX_COLS, row = (slot / FX_COLS) | 0;
    ctx.save();
    ctx.globalAlpha = M.clamp(alpha, 0, 1);
    ctx.globalCompositeOperation = FX_GROUND[slot] ? 'source-over' : 'lighter';
    ctx.translate(cx, cy);
    /* 先压扁再旋转：等距地面是个椭圆，旋转必须在压扁后的空间里做，
     * 顺序反过来会把月牙拧成一条斜杠，和矢量刃光的椭圆口径也对不上。 */
    if (sy !== undefined && sy !== 1) ctx.scale(1, sy);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(im, col * FX_CELL, row * FX_CELL, FX_CELL, FX_CELL, -w * 0.5, -w * 0.5, w, w);
    ctx.restore();
    return true;
  }

  /* ---------- 主角序列帧（八张图集，来源见 README 授权小节）----------
   * 尺寸/格数 = .tmp_shots/pack_anim.py 与 .tmp_shots/pack_clip.py 的输出，
   * 改一边必须改另一边，test/bundle_check.js 会拿图片真实尺寸核对这张表。
   * 脚底在每格里固定在 (footX, footY)，所以画的时候只要把脚底贴到落地点，帧与帧就不会上下跳；
   * 主体 bbox 高是 subjH，用来和骨骼的 h 对齐。
   * k 一律是 1，不是历史遗留的 0.95：sc = U*1.66*k/subjH，骨骼的身高就是 U*1.66，
   * k=0.95 让所有图集比骨骼矮 5%，一转身面向镜头（吃 ANIM_MIN_COS 退回骨骼）就看得见缩放。
   * 另一个坑是 subjH 必须是**身体**高而不是包围盒高：蓄力那段戟长期竖在头顶，
   * median/max 都会量到戟上（746 对 662），整个人被画小一档，只能人工指定定标值。
   * flipCos 记这套素材的原生朝向：横扫那套脸朝屏幕左（cos>0 时才翻面），
   * 大招那套脸朝右（cos<0 才翻），两套正好相反，写错就成了背对敌人放大招。 */
  /* 横扫图集已换成大头 Q 版（2026-12-07）：cell 234x210、脚底锚点 117/202，身高 189.5≈190。 */
  var ANIM_SWEEP = { cols: 4, cellW: 234, cellH: 210, footX: 117, footY: 202, subjH: 190, n: 12, k: 1, key: 'animSweep', flipCos: 1 };
  /* 大招图集已换成大头 Q 版（2026-12-07）：cell 221x216、脚底锚点 110/208，身高 189≈190。 */
  var ANIM_ULT = { cols: 4, cellW: 221, cellH: 216, footX: 110, footY: 208, subjH: 190, n: 12, k: 1, key: 'animUlt', flipCos: -1 };
  /* 走路是 12 帧一循环的原地步态，不是一次性动作，所以它没有 ANIM_PHASE/START 这类起点偏移。
   * 素材原生朝屏幕左，和横扫同向（flipCos 1）。 */
  /* 走路图集已换成大头 Q 版（2026-12-07，与 idle/正背面统一）：cell 160x211、脚底锚点 80/203，
   * 真实身高量得 189≈190，subjH 不变，只改格宽/脚底避免走→停缩放跳变。 */
  var ANIM_WALK = { cols: 4, cellW: 160, cellH: 211, footX: 80, footY: 203, subjH: 190, n: 12, k: 1, key: 'animWalk', flipCos: 1 };
  /* 待机：同一条即梦管线出的原地呼吸+披风摆动循环，戟的扛法和走路那套一模一样，
   * 所以走→停不再是"骨骼↔图集"的跨画法跳，只是同族两张图之间换个姿势。
   * 周期另算：素材整段 5 秒，照原速播回来看着像睡着了，压到 3.8 秒一轮才是呼吸的节奏。 */
  /* 待机图集已换成大头 Q 版（与正/背面统一三头身，2026-12-07）：cell 171×208、脚底锚点 85/200，
   * 真实身高量得 190，与原 idle 同高，故 subjH 不变；只改格宽和脚底，避免走→停缩放跳变。 */
  var ANIM_IDLE = { cols: 4, cellW: 171, cellH: 208, footX: 85, footY: 200, subjH: 190, n: 12, k: 1, key: 'animIdle', flipCos: 1 };
  var IDLE_CPS = 1 / 3.8;
  /* 翻滚：Vidu 出的团身→整圈→落地低架。它和上面几套不同，不能按每帧包围盒归一化——
   * 蹲下去时包围盒本来就该矮，逐帧缩放会把人抽扁；站立帧（924）才是真实身高，
   * 所以打包时定标取 max、水平锚点取质心（翻滚真的会在画面里平移，实测脚底 x 漂 +341 px）。 */
  /* 翻滚图集已换成大头 Q 版（2026-12-07）：cell 264x232、锚点 132/224，沿用 centroid 打包
   * （团身翻滚角色会真的在画面里平移，foot 锚点会晃），subjH 190 不变。 */
  var ANIM_ROLL = { cols: 4, cellW: 264, cellH: 232, footX: 132, footY: 224, subjH: 190, n: 12, k: 1, key: 'animRoll', flipCos: 1 };
  /* 旋斩：海螺首帧驱动的一段完整水平旋扫（起势→过头→落势→收势），12 格正好一圈。
   * 原生朝左（flipCos 1）。第 7 格那道青色弧光是模型自己加的扫击残影，
   * 尾巴被画面边裁掉一点，是这套素材唯一已知瑕疵。 */
  /* 旋斩图集已换成大头 Q 版（2026-12-07）：cell 223x216、脚底锚点 111/208，身高 187≈190。 */
  var ANIM_SPIN = { cols: 4, cellW: 223, cellH: 216, footX: 111, footY: 208, subjH: 190, n: 12, k: 1, key: 'animSpin', flipCos: 1 };
  /* 死亡：即梦出的低头→跪→半身→扑倒，长戟脱手。骨骼那套三段式是靠 crouch+hipY 凑的，
   * 看不到"撑不住"这个过程。素材整段 5 秒，压到 1.2 秒演完，最后一格是趴住的定格。 */
  /* 死亡图集已换成大头 Q 版（2026-12-07）：cell 260x288、脚底锚点 130/280，subjH 190 不变
   * （倒地动作按 pack 的 subj=190 定标，body_span 量趴地姿势不可靠）。 */
  var ANIM_DEAD = { cols: 4, cellW: 260, cellH: 288, footX: 130, footY: 280, subjH: 190, n: 12, k: 1, key: 'animDead', flipCos: 1 };
  var DEAD_T = 1.2;
  /* 蓄力：即梦出的"把戟举到位之后紧绷地撑住"。素材第 0-1 格是入势（戟从腰侧抬起来），
   * 第 2-11 格才是可持续的循环段，所以只在 2..11 之间绕，别把入势当成循环的一部分，
   * 否则看起来像每 1.6 秒重新举一次枪。脚底行实测极差 0 px，双脚是真钉住的。 */
  /* 蓄力图集已换成大头 Q 版（2026-12-07）：cell 184x228、脚底锚点 92/220，subjH 沿用 190。
   * 注：弓步低架+竖戟会让 body_span 量到 152（原版量到 210），都不可靠；定标以 pack 的 subj=190 为准。 */
  var ANIM_CHARGE = { cols: 4, cellW: 184, cellH: 228, footX: 92, footY: 220, subjH: 190, n: 12, k: 1, key: 'animCharge', flipCos: 1 };
  var CHARGE_T = 1.6;
  /* ---------- 正面/背面四张（散图关键帧，见 assets.js 同段注释）----------
   * subjH 的语义是"这张图集里站着的人从发顶到脚底占多少图集像素"，
   * 由 .tmp_shots/bodyheight.py 逐格量出来（兵器是细列，被列带筛掉了）。
   * 之前按头高推的 155/160 是错的：头在正侧面素材里被红头绳切断、在背面又没有脸，
   * 量出来的比值不能跨视角比。按 bodyheight 统一后，四张的渲染身高和
   * idle/walk 那族（187 格高 / subjH 190 → 170 px）对齐到 170。
   * flipCos 一律 0 —— 侧身素材要按朝向翻面，可正面素材翻面等于在 cos 过零点的瞬间
   * 左右镜像一次，正好在最该稳的地方跳一下；这批图本来就画成对称的。 */
  /* 2026-12-04 头身比重出：旧正/背面站立/走路图集的头只占身高 0.16-0.19（侧面 0.20-0.25），
   * 转身时头会肉眼可见地缩一圈。新种子强制 Q 版大头（头 0.29-0.35），subjH = bodyheight
   * 量出的真实身高，和侧面 idle/walk 同语义 —— 三朝向总身高一致，头不再切换大小。 */
  var ANIM_F_IDLE = { cols: 4, cellW: 136, cellH: 208, footX: 68, footY: 200, subjH: 170, n: 12, k: 1, key: 'animFIdle', flipCos: 0 };
  var ANIM_F_WALK = { cols: 4, cellW: 143, cellH: 208, footX: 71, footY: 200, subjH: 171, n: 12, k: 1, key: 'animFWalk', flipCos: 0 };
  var ANIM_B_IDLE = { cols: 4, cellW: 135, cellH: 208, footX: 67, footY: 200, subjH: 159, n: 12, k: 1, key: 'animBIdle', flipCos: 0 };
  var ANIM_B_WALK = { cols: 4, cellW: 138, cellH: 216, footX: 69, footY: 208, subjH: 173, n: 12, k: 1, key: 'animBWalk', flipCos: 0 };
  /* ---------- 正面/背面战斗十二张（散图关键帧 once/cycle 展开，见 assets.js 同段注释）----------
   * 尺寸来自 .tmp_shots/pack_poses.py 的输出；subjH 语义同样是"图集里站着的人发顶到脚底"，
   * 由渲染差分校准（蓄力/死亡这种没有站立帧的图集，标定值就是让画面里的人和别张一样大）。
   * 九个状态在正/背面全都吃图集，不再有骨骼兜底的那一带。 */
  var ANIM_F_SWEEP = { cols: 4, cellW: 182, cellH: 204, footX: 91, footY: 196, subjH: 205, n: 12, k: 1, key: 'animFSweep', flipCos: 0 };
  var ANIM_F_ULT = { cols: 4, cellW: 149, cellH: 206, footX: 74, footY: 198, subjH: 175, n: 12, k: 1, key: 'animFUlt', flipCos: 0 };
  var ANIM_F_ROLL = { cols: 4, cellW: 175, cellH: 220, footX: 87, footY: 212, subjH: 275, n: 12, k: 1, key: 'animFRoll', flipCos: 0 };
  var ANIM_F_SPIN = { cols: 4, cellW: 171, cellH: 199, footX: 85, footY: 191, subjH: 185, n: 12, k: 1, key: 'animFSpin', flipCos: 0 };
  var ANIM_F_CHARGE = { cols: 4, cellW: 139, cellH: 193, footX: 69, footY: 185, subjH: 175, n: 12, k: 1, key: 'animFCharge', flipCos: 0 };
  var ANIM_F_DEAD = { cols: 4, cellW: 185, cellH: 200, footX: 92, footY: 192, subjH: 270, n: 12, k: 1, key: 'animFDead', flipCos: 0 };
  var ANIM_B_SWEEP = { cols: 4, cellW: 178, cellH: 209, footX: 89, footY: 201, subjH: 200, n: 12, k: 1, key: 'animBSweep', flipCos: 0 };
  var ANIM_B_ULT = { cols: 4, cellW: 150, cellH: 210, footX: 75, footY: 202, subjH: 176, n: 12, k: 1, key: 'animBUlt', flipCos: 0 };
  var ANIM_B_CHARGE = { cols: 4, cellW: 162, cellH: 227, footX: 81, footY: 219, subjH: 190, n: 12, k: 1, key: 'animBCharge', flipCos: 0 };
  var ANIM_B_DEAD = { cols: 4, cellW: 183, cellH: 220, footX: 91, footY: 212, subjH: 255, n: 12, k: 1, key: 'animBDead', flipCos: 0 };
  var ANIM_B_ROLL = { cols: 4, cellW: 195, cellH: 226, footX: 97, footY: 218, subjH: 230, n: 12, k: 1, key: 'animBRoll', flipCos: 0 };
  var ANIM_B_SPIN = { cols: 4, cellW: 184, cellH: 223, footX: 92, footY: 215, subjH: 205, n: 12, k: 1, key: 'animBSpin', flipCos: 0 };
  /* 【已停用】三段连击的起手格。原设计是让每段在 12 格里错开 3/4/5 格，
   * 使判定帧正好压在"刃完全伸向画面左"的那三格上。但这 24 套素材实测每套只有
   * 5 个真实姿势（其余是复制填格），错开 1 格等于没错开、错开 3 格就少播两个姿势，
   * 三段反而看起来更跳。现在统一按唯一姿势序列从第一个姿势起手，见 uqFrame。 */
  var ANIM_PHASE = [0, 0, 0];
  var ANIM_PHASE_F = [0, 0, 0];
  /* 大招从第 6 格起播，不从第 0 格。伤害在按下那一刻就在 doUlt 里一圈结完了，
   * 而素材的前几格是举戟入势——照原样从第 0 格铺就会看见「人还举着、人已经飞出去」。
   * 新素材（即梦重出那版）里第 0-4 格是把戟举过头、第 4 格最高但戟尖被画面边裁掉，
   * 所以从第 3 格起播：慢动作（doUlt 末尾 slowMo(0.42, 0.38)，真实时间的前半段只走完
   * k=0→0.26）正好卡在 3→5 这几格的最高点与起手劈落上，后面 6-11 格是砸落与收势定住。
   * 这个起点和 ANIM_PHASE 一样是跟着素材版本量的，重出大招必须重新数。 */
  var ANIM_ULT_START = 3;
  /* 起手格在唯一姿势序列里的下标（锚点插值轴要从同一处起算，见 drawAnimClip） */
  var ANIM_ULT_START_UQ = uqIndex(ANIM_ULT, ANIM_ULT_START);
  /* （旧"收尾与骨骼交叉淡化"已撤：现在全状态都有专属图集，收尾直接全量播完，
   * 不再把写实骨架叠进 Q 版序列帧——那会看着像多了个半透明的人。重出素材
   * 想加过渡的话，应该是图集与图集之间的淡入，而不是回退到骨骼。） */
  /* 侧身素材只在横向朝向上成立；正对/背对镜头时骨骼的转向比硬压一张侧影耐看 */
  var ANIM_MIN_COS = 0.55;

  /* —— 唯一姿势取帧 ——
   * 逐套量下来（tools/gen_anim_meta.py 的 uniq）：这 24 套没有一套是 12 格连续动画，
   * 每套只有 5 种真实姿势（正面走路只有 1 种），其余是复制同一张图填满 12 格。
   * 按 12 格播的观感就是"同一姿势连停 2~3 格（约 85ms）、然后突然换成另一个姿势"，
   * 在 60fps 下读起来正是残影/错乱。所以帧号一律先落到唯一姿势序列上：
   *   once —— 一次性动作，按进度 k(0→1) 在唯一序列里走完
   *   loop —— 循环动作，按 k 的小数段在唯一序列里绕圈
   *   from —— 起手落在唯一序列的第几个姿势（三段连击各自错开一格）
   * 返回值仍是图集里的真实格号，贴图那一步不用动。 */
  function uqFrame(A, k, loop, from) {
    var m = animMeta[A.key];
    var u = m && m.uniq;
    if (!u || !u.length) {
      return loop ? Math.floor(((k % 1) + 1) % 1 * A.n) % A.n
                  : Math.min(A.n - 1, Math.round(k * (A.n - 1)));
    }
    if (u.length === 1) return u[0];
    if (loop) {
      var j = Math.floor(((k % 1) + 1) % 1 * u.length);
      return u[j < 0 ? 0 : (j >= u.length ? u.length - 1 : j)];
    }
    var lo = from ? (from < 0 ? 0 : (from > u.length - 1 ? u.length - 1 : from)) : 0;
    var q = lo + Math.round((k < 0 ? 0 : (k > 1 ? 1 : k)) * (u.length - 1 - lo));
    return u[q < 0 ? 0 : (q > u.length - 1 ? u.length - 1 : q)];
  }

  /* 这套素材唯一姿势太少（< min），循环播就是"抖一下抖一下"。
   * 正面走路只有 1 张图，播它等于原地滑行，不如回退骨骼让腿真的迈。 */
  function tooFewPoses(A, min) {
    var m = animMeta[A.key];
    return !!(m && m.uniq && m.uniq.length < min);
  }

  /* 把"12 格里的第几格"换算成唯一序列下标：取最后一个 <= cell 的姿势。
   * 大招的起播格（ANIM_ULT_START）是按 12 格量的，转成姿势下标才不会起手跳一格。 */
  function uqIndex(A, cell) {
    var m = animMeta[A.key];
    var u = m && m.uniq;
    if (!u || !u.length) return 0;
    var idx = 0;
    for (var i = 0; i < u.length; i++) if (u[i] <= cell) idx = i;
    return idx;
  }

  /* 步频跟着真实速度走：4.7 m/s 的冲刺和散步一个频率的话，主角看着像踩着传送带平移。
   * 骨骼和走路序列帧共用这一个节奏源，改一边另一边就慢半拍。 */
  function walkCadence() {
    return M.clamp(1.5 + pAnim.sp * 0.24, 1.5, 3.2);
  }

  /* 这一段序列帧该给多少不透明度：常态 1，只剩收尾那截时线性收到 0。 */
  /* （旧 animTailFade 已删：序列帧收尾不再向骨骼溶解，见 drawPlayer。） */

  /* 默认交回骨骼的动作。翻滚那套 12 格逐帧量下来，有 3 格的内容顶到格子边被裁
   * （f06/f07 只剩披风碎片、f11 只剩一条腿），再怎么对齐也拼不出一次翻滚；
   * 骨骼那套的 roll 是真绕侧轴翻一圈（见 rig 的 tumble），快速规避动作里风格差异
   * 看不出来，比露碎片强得多。这个开关留在这里，素材重出后删掉 roll 即可切回。 */
  r.animSkip = { roll: 1 };

  /* 该不该播序列帧、播哪一套的第几格。没得播就返回 null，主角照旧走骨骼。
   *
   * r.animSkip 是逐动作的兜底开关：某个动作的素材不成立时（比如翻滚那套
   * 12 格从头到尾都是蹲/跪，压根没有翻过去的动作），单独把该动作放回骨骼，
   * 其余动作继续用序列帧。调试时也可以临时置位对比两版观感。 */
  function animClipOf(p) {
    if (r.animOff) return null;
    var sk = r.animSkip;
    if (sk) {
      if (sk.roll && p.state === 'roll') return null;
      if (sk.spin && p.state === 'charged') return null;
      if (sk.charge && p.charging) return null;
      if (sk.sweep && p.state === 'attack') return null;
    }
    var sa = screenAngle(p.face.x, p.face.y);
    var cs = Math.cos(sa), sn = Math.sin(sa);
    /* 正对/背对镜头这一带来的也是另一套素材：站立、走路、闪避之外，出镗、大招、
     * 蓄力、死亡、翻滚、旋斩也都有正/背面图集，转身经过镜头方向时不再"图集→骨骼"跳一次。
     * sin>0 是朝镜头（画面下方），sin<0 是背朝镜头。 */
    if (Math.abs(cs) < ANIM_MIN_COS) {
      var front = sn > 0;
      /* 死亡排在最前：人已经倒了，不该还在播出镗或大招的帧 */
      if (p.dead) {
        var AD = front ? ANIM_F_DEAD : ANIM_B_DEAD;
        var kdd = M.clamp(pAnim.deadT / DEAD_T, 0, 1);
        return { A: AD, frame: uqFrame(AD, kdd) };
      }
      /* 蓄力（长按）：蓄力那套 12 格实际不能用 —— 逐帧量下来 f00~f09 的戟都停在
       * 人旁边 40px 左右、和手不接触（只有最后两格是握着的），长按蓄力会盯着看一两秒，
       * 一直悬着一根戟太出戏。改用待机帧：待机的戟是握在手里的，
       * "运劲"改由前倾、压缩和微震来读（见 drawPlayer 里 charging 的 clipTf）。 */
      if (p.charging) {
        var AC = front ? ANIM_F_IDLE : ANIM_IDLE;
        var kcc = (Math.max(0, p.animT || 0) / (CHARGE_T * 0.55)) % 1;
        return { A: AC, frame: uqFrame(AC, kcc, 1), loopK: 1 };
      }
      if (p.state === 'attack' && p.swing) {
        var kf = M.clamp(p.swingT / p.swing.dur, 0, 1);
        var ASW = front ? ANIM_F_SWEEP : ANIM_B_SWEEP;
        /* 和侧身同理：三段都把 5 个唯一姿势走完。原来按 ANIM_PHASE_F 错开 1/2/3 格，
         * 在 only-5-poses 的素材里等于第三段只剩两个姿势，一闪就完。 */
        return { A: ASW, frame: uqFrame(ASW, kf) };
      }
      /* 大招：正/背素材第 0 格就已经是举戟过头，不用像侧身那样先跳过举戟的几格 */
      if (p.state === 'ult') {
        var AU = front ? ANIM_F_ULT : ANIM_B_ULT;
        var kuu = M.clamp(p.stateT / combatMod.ULT.dur, 0, 1);
        return { A: AU, frame: uqFrame(AU, kuu) };
      }
      if (p.state === 'move') {
        var AW = front ? ANIM_F_WALK : ANIM_B_WALK;
        /* 正面走路整套只有 1 张画，播它等于原地滑行 —— 交给骨骼真迈腿 */
        if (tooFewPoses(AW, 2)) return null;
        var kwm = (Math.max(0, p.animT || 0) * walkCadence()) % 1;
        return { A: AW, frame: uqFrame(AW, kwm, 1), loopK: 1 };
      }
      if (p.state === 'blink') {
        var AB = front ? ANIM_F_IDLE : ANIM_B_IDLE;
        return { A: AB, frame: uqFrame(AB, 0) };
      }
      /* 翻滚、旋斩的正/背面图集都齐了，和侧身同一套帧号逻辑 */
      if (p.state === 'roll') {
        var AR = front ? ANIM_F_ROLL : ANIM_B_ROLL;
        var krl2 = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
        return { A: AR, frame: uqFrame(AR, krl2) };
      }
      if (p.state === 'charged') {
        /* 旋斩定格一格：这套的唯一姿势是几种"举着戟"的不同角度，不是转身序列，
         * 12 格播出来就是"举着戟换 5 个角度"，越看越像残影。
         * 转身交给 drawPlayer 里的水平缩放（sx = cos）。 */
        var AS = front ? ANIM_F_SPIN : ANIM_B_SPIN;
        return { A: AS, frame: uqFrame(AS, 0) };
      }
      if (p.state === 'idle' && !p.charging) {
        var AI = front ? ANIM_F_IDLE : ANIM_B_IDLE;
        var kim = (Math.max(0, p.animT || 0) * IDLE_CPS) % 1;
        return { A: AI, frame: uqFrame(AI, kim, 1), loopK: 1 };
      }
      return null;
    }
    /* 死亡排在最前：人已经倒了，不该还在播出镗或大招的帧 */
    if (p.dead) {
      var kd = M.clamp(pAnim.deadT / DEAD_T, 0, 1);
      return { A: ANIM_DEAD, frame: uqFrame(ANIM_DEAD, kd) };
    }
    /* 蓄力（长按）：同正面那条分支的理由 —— 蓄力套的戟有 10/12 格脱手悬空，不能用。
     * 改播待机帧（戟握在手里）并提速循环，前倾+压缩+微震由 clipTf 补。 */
    if (p.charging) {
      var kch = (Math.max(0, p.animT || 0) / (CHARGE_T * 0.55)) % 1;
      return { A: ANIM_IDLE, frame: uqFrame(ANIM_IDLE, kch, 1), loopK: 1 };
    }
    if (p.state === 'attack' && p.swing) {
      /* 三段连击共用这一套：每段都把 5 个唯一姿势走完（起手→挥出→触敌→收势→回正）。
       * 原来靠 ANIM_PHASE 错开 3/4/5 格，但 12 格里只有 5 个真姿势，
       * 错开一格其实就是"同一个姿势"，三段看着一样；错开更多又会少播一个姿势。
       * 判定时刻落在"挥出"那个姿势上，刃本来就在前面，这三段的手感差别由音效和顿帧给。 */
      var k = M.clamp(p.swingT / p.swing.dur, 0, 1);
      return { A: ANIM_SWEEP, frame: uqFrame(ANIM_SWEEP, k) };
    }
    /* 大招的伤害在按下那一刻就结完了，序列帧只是把这 0.82 秒演完：
     * 从举戟过头那个姿势起，顺势劈下 → 落步 → 收势，整段按进度铺满。 */
    if (p.state === 'ult') {
      var ku = M.clamp(p.stateT / combatMod.ULT.dur, 0, 1);
      return { A: ANIM_ULT, frame: uqFrame(ANIM_ULT, ku, 0, uqIndex(ANIM_ULT, ANIM_ULT_START)), fromK: ANIM_ULT_START_UQ };
    }
    /* 走路换成序列帧：骨骼的腿摆加到多大都没有位移感，这是试玩之后的结论。
     * 帧号 = (时钟 × 步频) 的小数段，在唯一姿势序列上绕圈，和骨骼用同一个 cadence。 */
    if (p.state === 'move') {
      if (tooFewPoses(ANIM_WALK, 3)) return null;
      var kw = (Math.max(0, p.animT || 0) * walkCadence()) % 1;
      return { A: ANIM_WALK, frame: uqFrame(ANIM_WALK, kw, 1), loopK: 1 };
    }
    /* 闪避只有 0.16 秒，不值得单独一段视频：取待机第一格当定格，
     * 至少和它前后的站立/走路是同一张画。 */
    if (p.state === 'blink') return { A: ANIM_IDLE, frame: uqFrame(ANIM_IDLE, 0) };
    /* 翻滚（侧身）：默认已交回骨骼（见 r.animSkip），这里留着给素材重出后切回。 */
    if (p.state === 'roll') {
      var krl = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
      return { A: ANIM_ROLL, frame: uqFrame(ANIM_ROLL, krl) };
    }
    /* 旋斩：这套唯一姿势是几种"举着戟"的不同角度，不是转身序列。
     * 定格在最完整的那一格，转身由 drawPlayer 的水平缩放（sx = cos）负责。 */
    if (p.state === 'charged') {
      return { A: ANIM_SPIN, frame: uqFrame(ANIM_SPIN, 0) };
    }
    if (p.state === 'idle' && !p.charging) {
      /* 代价：pAnim.exec/brake 那几段骨骼边界小动作在侧身时不再露出，
       * 要留它们得各自单独出一段素材，而不是退回骨骼。 */
      var ki = (Math.max(0, p.animT || 0) * IDLE_CPS) % 1;
      return { A: ANIM_IDLE, frame: uqFrame(ANIM_IDLE, ki, 1), loopK: 1 };
    }
    return null;
  }

  /* 这一套序列帧当前播到哪：0→1 的进度。和 animClipOf 里的 k 同源，
   * 单独抽出来是因为贴图那一步要做"位置插值"，需要连续的 k 而不是量化后的帧号。 */
  function clipProgress(p) {
    if (p.dead) return M.clamp(pAnim.deadT / DEAD_T, 0, 1);
    if (p.charging) return (Math.max(0, p.animT || 0) / (CHARGE_T * 0.55)) % 1;
    if (p.state === 'attack' && p.swing) return M.clamp(p.swingT / p.swing.dur, 0, 1);
    if (p.state === 'ult') return M.clamp(p.stateT / combatMod.ULT.dur, 0, 1);
    if (p.state === 'move') return (Math.max(0, p.animT || 0) * walkCadence()) % 1;
    if (p.state === 'roll') return M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
    if (p.state === 'charged') return (p.spinIndex + M.clamp(p.spinT / combatMod.CHARGED.spinDur, 0, 1)) % 1;
    if (p.state === 'idle') return (Math.max(0, p.animT || 0) * IDLE_CPS) % 1;
    return 0;
  }

  /* 把一格序列帧贴到世界落地点。返回 false 表示素材没到位，调用方退回骨骼。
   *
   * 【横向补偿必须插值，不能逐帧钉死】素材每格的站位并不一样：横扫的"着地点"
   * 从 x=65 飘到 168，那是"弓步靠左、马步靠右"的真实站位。不补偿的话，f1→f2
   * 人物在屏幕上瞬移 88px；但如果像之前那样把每帧都钉回中位数，人物会先在
   * 同一位置连续停 2~3 帧、然后姿势突变——60fps 下读起来就是"两个人叠着"的残影。
   * 现在按 clip.k 在相邻两个唯一姿势的着地点之间线性插值：位置连续地滑过去，
   * 姿势仍然是 5 档切换（素材只有这么多原画），但"人瞬移"那一下没有了。
   *
   * 纵向沿用逐帧修正：素材内容底边有 0~31px 高低差，不补会看到脚穿地。
   * bad 帧（只剩披风团/断腿）顺延到下一有效帧，不播也不占时长。
   *
   * tf 是给"素材动作本身不成立、只能靠变换补"的那几套用的：
   *   rot  —— 整图绕 pivot（素材像素，脚底以上为正）旋转，翻滚用它补出翻过去这一圈；
   *   lift —— 世界像素，往上抬，翻滚的腾空弧线；
   *   sx   —— 水平缩放，旋斩用它模拟绕竖直轴转身（|sx| 会被钳住，不让角色压成一条线）。
   * 只做素材做不到的那部分，不做通用变形，免得把本来就对的套也搅了。 */
  function drawAnimClip(clip, cx, cy, flip, alpha, tf) {
    var A = clip.A;
    var im = tex(A.key);
    if (!im) return false;
    var i = ((clip.frame % A.n) + A.n) % A.n;
    var meta = animMeta[A.key];
    var dx = 0, dy = 0;
    if (meta) {
      var bad = meta.bad;
      if (bad && bad.length) {
        for (var s = 0; s < A.n; s++) {
          var j = (i + s) % A.n;
          if (bad.indexOf(j) < 0) { i = j; break; }
        }
      }
      if (!(tf && tf.rigid)) {
        var u = meta.uniq;
        var kk = clip.k;
        if (u && u.length > 1 && kk !== undefined && kk !== null) {
          /* 锚点插值的时间轴必须和帧切换的时间轴一致：
           * uqFrame 循环态按 floor(k*uniq数) 切帧（切点在 k=j/N），
           * 旧实现按 floor(k*(uniq数-1)) 插值（切点在 k=g/(N-1)）——
           * 两条时间轴错开半拍，锚点补偿总是对不上当前画的姿势，
           * 每次换姿势位置都在"滑向错误的下一帧"。现在统一用同一条轴，
           * 循环态对 g+1 取模（绕圈连续），一次态钳到最后一个姿势。 */
          var N = u.length;
          var s, gg, g2, fr;
          if (clip.loopK) {
            s = ((kk % 1) + 1) % 1 * N;
            gg = Math.floor(s);
            if (gg >= N) gg = N - 1;
            fr = s - gg;
            g2 = (gg + 1) % N;
          } else {
            /* once 态的帧号从 fromK 起算（大招起手格），插值轴跟随 */
            var lo = clip.fromK || 0;
            s = lo + M.clamp(kk, 0, 1) * (N - 1 - lo);
            gg = Math.floor(s);
            if (gg >= N - 1) gg = N - 2, fr = 1;
            else fr = s - gg;
            g2 = gg + 1;
          }
          var c0 = meta.cx[u[gg]], c1 = meta.cx[u[g2]];
          dx = (c0 + (c1 - c0) * fr) - meta.cxRef;
        } else if (meta.cx[i] > 0) {
          dx = meta.cx[i] - meta.cxRef;
        }
        dy = meta.bot[i] - meta.fy;
        if (Math.abs(dy) < 3) dy = 0;
      }
    }
    var sc = (iso.tileH * iso.usk * 1.66 * (r.animK || A.k)) / A.subjH;
    ctx.save();
    ctx.globalAlpha = M.clamp(alpha, 0, 1);
    ctx.translate(cx, cy);
    if (tf && tf.jitter) ctx.translate(tf.jitter, 0);
    if (tf && tf.lift) ctx.translate(0, -tf.lift);
    if (flip) ctx.scale(-1, 1);
    if (tf && tf.squash) {
      /* 蓄力的"沉"：竖向压一点、横向补一点，保持体积不变，像整个人在往下按 */
      ctx.scale(1 + (1 - tf.squash) * 0.7, tf.squash);
    }
    if (tf && tf.skew) ctx.transform(1, 0, tf.skew, 1, 0, 0);
    if (tf && tf.sx !== undefined) {
      /* 负值要保留符号：那是"转到背面"的镜像，钳到正数就变成原地缩放了 */
      /* 最窄压到一半宽：0.19 秒一圈会两次经过 90°，钳太小就等于人闪没了，
       * 一半宽读成"侧过身"而不是"消失"。 */
      var sxv = tf.sx, sgn = sxv < 0 ? -1 : 1;
      if (Math.abs(sxv) < 0.5) sxv = sgn * 0.5;
      ctx.scale(sxv, 1);
    }
    /* 帧间对齐补偿必须在旋转**之前**做：它是素材坐标系里的修正量，
     * 放到 rotate 后面会被一起转走，翻滚到一半时人就被甩出画面。 */
    ctx.translate(-dx * sc, -dy * sc);
    if (tf && tf.rot) {
      /* 绕"身体重心"转，不是绕脚底：绕脚底转会把整个人甩到地面以下 */
      var py = (tf.pivot === undefined ? 0.34 : tf.pivot) * A.subjH * sc;
      ctx.translate(0, -py);
      ctx.rotate(tf.rot);
      ctx.translate(0, py);
    }
    ctx.drawImage(im, (i % A.cols) * A.cellW, ((i / A.cols) | 0) * A.cellH, A.cellW, A.cellH,
      -A.footX * sc, -A.footY * sc, A.cellW * sc, A.cellH * sc);
    ctx.restore();
    return true;
  }

  /* ---------- 背景 ---------- */
  var bgCache = { key: '', grad: null, fogKey: '', fog: null };

  /* 菜单背景画：cover 铺满再压一道暗幕，保证标题与按钮仍然读得清 */
  function drawPaint(bd) {
    var sc = Math.max(r.W / bd.width, r.H / bd.height);
    var dw = bd.width * sc, dh = bd.height * sc;
    ctx.save();
    ctx.drawImage(bd, (r.W - dw) / 2, (r.H - dh) * 0.34, dw, dh);
    var veil = ctx.createLinearGradient(0, 0, 0, r.H);
    veil.addColorStop(0, 'rgba(4,6,12,0.42)');
    veil.addColorStop(0.42, 'rgba(4,6,12,0.12)');
    veil.addColorStop(1, 'rgba(3,4,9,0.84)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, r.W, r.H);
    ctx.restore();
  }

  function drawBackdrop(g) {
    var th = themeOf(g.arena ? g.arena.theme : 'road');
    /* 战斗里保持程序化天空：贴图会抢走对敌人的注意力，也省一次全屏缩放绘制 */
    var bd = g.scene === 'battle' ? null : tex('backdrop');
    if (bd && bd.width > 1) { drawPaint(bd); return; }
    var key = th.sky + '|' + r.W + 'x' + r.H;
    if (bgCache.key !== key) {
      var grad = ctx.createLinearGradient(0, 0, 0, r.H);
      grad.addColorStop(0, shadeHex(th.sky, -30));
      grad.addColorStop(0.34, th.sky);
      grad.addColorStop(0.72, shadeHex(th.sky, 26));
      grad.addColorStop(1, shadeHex(th.sky, 44));
      bgCache.grad = grad;
      bgCache.key = key;
      bgCache.fogKey = '';
    }
    ctx.fillStyle = bgCache.grad;
    ctx.fillRect(0, 0, r.W, r.H);

    /* 云：三个错开的椭圆算一团，只在下缘压一条硬阴影。
     * 赛璐璐的体积是"一块暗面"而不是渐变，画成渐变就又回到写实那套了。
     * 漂移量对 1.2 取模，云从右侧出去后从左侧回来，接缝落在屏外。 */
    var i, s, cx, cy, cw, ch;
    for (i = 0; i < r.clouds.length; i++) {
      s = r.clouds[i];
      cw = r.W * s.w; ch = cw * 0.36;
      cx = ((((s.x + r.t * 0.0055 * s.s) % 1.2) + 1.2) % 1.2 - 0.1) * r.W - iso.camX * 0.6;
      cy = s.y * r.horizon;
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = '#fdfdf8';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.5, ch * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.34, cy + ch * 0.14, cw * 0.32, ch * 0.36, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.36, cy + ch * 0.16, cw * 0.3, ch * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaOf(th.sky, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx + cw * 0.02, cy + ch * 0.3, cw * 0.44, ch * 0.2, 0, 0, Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* 太阳：给整场一个统一的光源方向，角色与台沿的高光都朝它。
     * 挂在荒原上沿之上，地平线抬高时不会被地面吞掉。 */
    var mx = r.W * 0.78 - iso.camX * 1.2, my = Math.min(r.H * 0.13, r.horizon - r.H * 0.06);
    ctx.save();
    var mg = ctx.createRadialGradient(mx, my, 2, mx, my, r.W * 0.3);
    mg.addColorStop(0, 'rgba(255,238,180,0.42)');
    mg.addColorStop(0.35, 'rgba(255,214,150,0.12)');
    mg.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, r.W, r.H);
    ctx.fillStyle = 'rgba(255,246,214,0.96)';
    ctx.beginPath();
    ctx.arc(mx, my, r.W * 0.052, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,252,232,0.5)';
    ctx.lineWidth = Math.max(2, r.W * 0.012);
    ctx.beginPath();
    ctx.arc(mx, my, r.W * 0.072, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    /* 两道山脊：视差不同，镜头移动时远近分离。
     * 脊线挂在荒原上沿之上，下半截由地面盖住，读起来才是"平原尽头的山"。
     * 远脊只留一层天空雾色，压深了就把亮画风重新拖回夜里。 */
    var hz = r.horizon / r.H;      /* ridge() 的脊线高度按视口比例给 */
    ridge(hz - 0.075, 0.055, 0.10, rgbaOf(shadeHex(th.mesa, -22), 0.42), iso.camX * 2.2 + iso.camY * 1.1, 3.1);
    ridge(hz - 0.03, 0.085, 0.16, th.mesa, iso.camX * 3.6 + iso.camY * 1.8, 1.7);

    /* 主题光晕 */
    var fogKey = (g.arena ? g.arena.theme : 'road') + '|' + r.W + 'x' + r.H;
    if (bgCache.fogKey !== fogKey) {
      var rg = ctx.createRadialGradient(r.W / 2, r.H * 0.52, 20, r.W / 2, r.H * 0.52, r.H * 0.8);
      rg.addColorStop(0, th.fog);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      bgCache.fog = rg;
      bgCache.fogKey = fogKey;
    }
    ctx.fillStyle = bgCache.fog;
    ctx.fillRect(0, 0, r.W, r.H);
  }

  /* 折线山脊：base 是脊线高度比例，amp 是起伏，shift 随相机平移 */
  function ridge(base, amp, height, color, shift, freq) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-4, r.H);
    var n = 16;
    for (var i = 0; i <= n; i++) {
      var xx = -4 + (i / n) * (r.W + 8);
      var ph = (i * freq * 0.7) - shift * 0.01;
      var yy = r.H * (base - amp * (0.55 * Math.sin(ph) + 0.45 * Math.sin(ph * 2.3 + 1.1)));
      ctx.lineTo(xx, yy);
    }
    ctx.lineTo(r.W + 4, r.H * (base + height));
    ctx.lineTo(-4, r.H * (base + height));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- 场外景物：让场地不是浮在空屏幕上的一块菱形 ---------- */
  var sceneryCache = { key: '', items: null };

  function sceneryOf(a) {
    var key = a.theme + '|' + a.w + 'x' + a.h;
    if (sceneryCache.key === key) return sceneryCache.items;
    var rand = M.rng(Math.round(a.w * 131 + a.h * 977));
    var items = [];
    var kinds = ['mound', 'tree', 'column', 'banner', 'stone', 'bone', 'torch'];
    /* 贴着台面四条边撒一圈，而不是均匀撒到 1.7 倍之外。
     * 菱形的每条边对应台面的一条世界边，画面上的空白正好是这四条边外侧；
     * 均匀撒的话大半落在画面外，等于没画。 */
    var per = 26;
    for (var side = 0; side < 4; side++) {
      for (var n = 0; n < per; n++) {
        var t = rand();
        var off = 0.9 + rand() * rand() * 10;
        var x = side === 0 ? t * a.w : (side === 1 ? t * a.w : (side === 2 ? -off : a.w + off));
        var y = side === 0 ? -off : (side === 1 ? a.h + off : t * a.h);
        var front = side >= 2;      /* x>w 与 y>h 在台面近侧，要压住岩壁画 */
        var far = M.dist(x, y, a.w / 2, a.h / 2) / (a.w * 0.6);
        items.push({
          x: x, y: y, front: front ? 1 : 0,
          kind: kinds[Math.floor(rand() * kinds.length)],
          s: M.clamp((0.7 + rand() * 0.55) * (1.16 - M.clamp(far, 0, 2.2) * 0.18), 0.38, 1.15),
          p: rand() * 6.28,
          /* 近侧景物离台面越远越该沉进黑里：它们本来就在场外，
           * 保持半亮就成了飘在空洞里的红布条。 */
          dim: front ? M.clamp(0.5 - far * 0.16, 0.14, 0.5) : M.clamp(0.9 - far * 0.12, 0.46, 0.9)
        });
      }
    }
    items.sort(function (m, n) { return (m.x + m.y) - (n.x + n.y); });
    sceneryCache.key = key;
    sceneryCache.items = items;
    return items;
  }

  /* 地平线：荒原的上沿，再往上留给天空和山脊。
   * 场地顶角掉进画面时把它一起抬高，不然台面的角会插进天空里。 */
  function horizonFor(a) {
    var h = r.H * 0.24;
    if (a) {
      var wy0 = iso.wy(0, 0);
      if (wy0 > 0) h = Math.min(h, Math.max(0, wy0 - iso.tileH));
    }
    return h;
  }

  /* 远景地面：石台坐落在一片向地平线退去的荒原上，景物才有落脚处。
   * 只铺地平线以下——菱形永远填不满矩形视口的四个角，那几块空白要有地面接着，
   * 但整屏铺满会把月亮、星和山脊一起盖掉。 */
  function drawFarGround(a, th, soft) {
    var h = r.horizon;
    var gr = ctx.createLinearGradient(0, h, 0, Math.max(h + 2, iso.wy(a.w, a.h)));
    /* 地平线压亮做雾感，前景收到接近台面砖色：
     * 荒原要是纯黑，石台就成了悬在黑洞里的一块亮板。 */
    gr.addColorStop(0, shadeHex(th.cliff, 34));
    gr.addColorStop(0.35, shadeHex(th.cliff, 12));
    gr.addColorStop(1, shadeHex(th.b, 6));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-4, r.H + 4);
    var n = 14;
    for (var i = 0; i <= n; i++) {
      var xx = -4 + (i / n) * (r.W + 8);
      var ph = i * 1.3 - (iso.camX * 1.4 + iso.camY * 0.7) * 0.02;
      ctx.lineTo(xx, h + iso.tileH * (0.34 + 0.3 * Math.sin(ph) + 0.18 * Math.sin(ph * 2.1 + 0.7)));
    }
    ctx.lineTo(r.W + 4, r.H + 4);
    ctx.closePath();
    /* 引子/标题是整张绘景当底，荒原只压一层半透，别把画埋了 */
    ctx.globalAlpha = soft ? 0.5 : 1;
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.clip();
    /* 台面砖缝向外延出几格：荒原才像同一块铺地收了边，而不是另一张贴图 */
    var ext = 5;
    ctx.globalAlpha = soft ? 0.35 : 1;
    ctx.strokeStyle = 'rgba(214,222,240,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = -ext; gx <= a.w + ext; gx++) {
      var g0 = iso.w2s(gx, -ext), g1 = iso.w2s(gx, a.h + ext);
      ctx.moveTo(g0.x, g0.y);
      ctx.lineTo(g1.x, g1.y);
    }
    for (var gy = -ext; gy <= a.h + ext; gy++) {
      var h0 = iso.w2s(-ext, gy), h1 = iso.w2s(a.w + ext, gy);
      ctx.moveTo(h0.x, h0.y);
      ctx.lineTo(h1.x, h1.y);
    }
    ctx.stroke();
    /* 地平线压一道雾：地面与天空的接缝不要是一条硬边 */
    var fg = ctx.createLinearGradient(0, h - iso.tileH * 0.8, 0, h + iso.tileH * 2.4);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.4, th.fog);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, h - iso.tileH * 0.8, r.W, iso.tileH * 3.2);
    ctx.restore();
  }

  function drawScenery(g, th) {
    var a = g.arena;
    if (!a) return;
    drawFarGround(a, th, g.battle === false);
    drawProps(a, th, 0);
  }

  /* 近侧景物要压在台体岩壁之前画：它们站在台子前面，被岩壁盖住就穿帮了 */
  function drawNearScenery(g, th) {
    var a = g.arena;
    if (!a) return;
    drawProps(a, th, 1);
  }

  function drawProps(a, th, front) {
    var items = sceneryOf(a);
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.front !== front) continue;
      var cx = iso.wx(it.x, it.y), cy = iso.wy(it.x, it.y);
      /* 脚在地平线以上的景物是悬在天空里的，直接丢掉 */
      if (cx < -r.W * 0.6 || cx > r.W * 1.6 || cy < r.horizon || cy > r.H * 1.25) continue;
      ctx.save();
      ctx.globalAlpha = it.dim;
      drawProp(it.kind, cx, cy, iso.tileW * it.s, th, it);
      ctx.restore();
    }
  }

  function drawProp(kind, cx, cy, u, th, it) {
    var sway = Math.sin(r.t * 1.1 + it.p) * u * 0.03;
    if (kind === 'mound') {
      /* 荒冢前立的残碑：竖剪影在远景里也认得出，横椭圆只会像飞碟 */
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, u * 0.42, u * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      var mg = ctx.createLinearGradient(cx - u * 0.3, 0, cx + u * 0.3, 0);
      mg.addColorStop(0, shadeHex(th.prop, 16));
      mg.addColorStop(0.55, th.prop);
      mg.addColorStop(1, shadeHex(th.prop, -26));
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(cx - u * 0.24, cy);
      ctx.lineTo(cx - u * 0.28, cy - u * 0.66);
      ctx.quadraticCurveTo(cx, cy - u * 1.02, cx + u * 0.28, cy - u * 0.66);
      ctx.lineTo(cx + u * 0.24, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(cx - u * 0.16, cy - u * 0.5, u * 0.32, u * 0.05);
      /* 冢丘压在碑后，补足土堆的量感 */
      ctx.fillStyle = shadeHex(th.prop, -14);
      ctx.beginPath();
      ctx.ellipse(cx, cy - u * 0.04, u * 0.52, u * 0.16, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'tree') {
      ctx.strokeStyle = th.prop;
      ctx.lineWidth = Math.max(1.5, u * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + sway, cy - u * 1.5);
      ctx.moveTo(cx + sway * 0.6, cy - u * 0.9);
      ctx.lineTo(cx - u * 0.5 + sway, cy - u * 1.35);
      ctx.moveTo(cx + sway * 0.6, cy - u * 1.05);
      ctx.lineTo(cx + u * 0.46 + sway, cy - u * 1.5);
      ctx.stroke();
    } else if (kind === 'column') {
      /* 断柱：平头柱身 + 基座，尖顶会被读成一个上箭头 */
      ctx.fillStyle = shadeHex(th.prop, -18);
      ctx.fillRect(cx - u * 0.26, cy - u * 0.12, u * 0.52, u * 0.16);
      ctx.fillStyle = th.prop;
      ctx.fillRect(cx - u * 0.17, cy - u * 1.3, u * 0.34, u * 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(cx - u * 0.17, cy - u * 1.3, u * 0.1, u * 1.2);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = Math.max(1, u * 0.035);
      ctx.beginPath();
      ctx.moveTo(cx + u * 0.02, cy - u * 1.24);
      ctx.lineTo(cx + u * 0.02, cy - u * 0.16);
      ctx.stroke();
      ctx.fillStyle = shadeHex(th.prop, 10);
      ctx.fillRect(cx - u * 0.24, cy - u * 1.44, u * 0.48, u * 0.16);
    } else if (kind === 'banner') {
      /* 横杆上垂下的方旗：三角旗和杆子连读会像一个上箭头 */
      ctx.strokeStyle = th.prop;
      ctx.lineWidth = Math.max(1.2, u * 0.06);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + sway, cy - u * 1.75);
      ctx.moveTo(cx - u * 0.06 + sway, cy - u * 1.62);
      ctx.lineTo(cx + u * 0.62 + sway, cy - u * 1.56);
      ctx.stroke();
      /* 旗面：原版那种高饱和正红在暗色场景里会烧成一块贴纸，
       * 压暗、加一道纵向渐变和下垂的波边，才像挂在杆子上的一块旧布。 */
      var bTop = cy - u * 1.6, bBot = cy - u * 0.52;
      var bg = ctx.createLinearGradient(0, bTop, 0, bBot);
      bg.addColorStop(0, 'rgba(122,40,36,0.86)');
      bg.addColorStop(0.55, 'rgba(92,30,28,0.8)');
      bg.addColorStop(1, 'rgba(58,20,20,0.66)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(cx + u * 0.06 + sway, bTop);
      ctx.lineTo(cx + u * 0.56 + sway, bTop + u * 0.05);
      ctx.lineTo(cx + u * 0.56 + sway * 0.6, bBot + u * 0.1);
      ctx.quadraticCurveTo(cx + u * 0.31 + sway * 0.6, bBot - u * 0.16,
        cx + u * 0.06 + sway * 0.6, bBot + u * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,12,12,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(226,214,186,0.34)';
      ctx.fillRect(cx + u * 0.22 + sway * 0.8, bTop + u * 0.26, u * 0.16, u * 0.16);
    } else if (kind === 'torch') {
      ctx.strokeStyle = th.prop;
      ctx.lineWidth = Math.max(1.4, u * 0.07);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - u * 1.1);
      ctx.stroke();
      var fl = 0.6 + 0.4 * Math.sin(r.t * 5 + it.p);
      var tg = ctx.createRadialGradient(cx, cy - u * 1.25, 1, cx, cy - u * 1.25, u * 0.5 * fl);
      tg.addColorStop(0, 'rgba(255,220,150,0.95)');
      tg.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(cx, cy - u * 1.25, u * 0.5 * fl, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stone') {
      ctx.fillStyle = th.prop;
      ctx.beginPath();
      ctx.moveTo(cx - u * 0.3, cy);
      ctx.lineTo(cx - u * 0.18, cy - u * 0.85);
      ctx.lineTo(cx + u * 0.2, cy - u * 0.7);
      ctx.lineTo(cx + u * 0.32, cy);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(200,196,178,0.5)';
      ctx.lineWidth = Math.max(1, u * 0.05);
      ctx.beginPath();
      ctx.moveTo(cx - u * 0.35, cy - u * 0.05);
      ctx.lineTo(cx + u * 0.3, cy - u * 0.18);
      ctx.moveTo(cx - u * 0.2, cy + u * 0.08);
      ctx.lineTo(cx + u * 0.4, cy + u * 0.02);
      ctx.stroke();
    }
  }

  /* ---------- 场地：一块抬高的石台，而不是浮在黑幕上的菱形 ---------- */
  function slabCorners(a) {
    return {
      t: iso.w2s(0, 0), r: iso.w2s(a.w, 0),
      b: iso.w2s(a.w, a.h), l: iso.w2s(0, a.h)
    };
  }

  function drawSlabShadow(c, cliff) {
    ctx.save();
    /* 影子只要一层薄晕：台下的荒原是被它压暗的，压太狠就又成黑洞了 */
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#000';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = Math.max(18, iso.tileW * 0.5);
    ctx.beginPath();
    ctx.moveTo(c.t.x, c.t.y);
    ctx.lineTo(c.r.x, c.r.y);
    ctx.lineTo(c.b.x, c.b.y + cliff);
    ctx.lineTo(c.l.x, c.l.y + cliff);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* 把石纹铺到一个竖直平行四边形面上：p0→p1 是顶边，vlen 是垂直下落。
   * 调用方需已按该面裁剪；贴图铺完再压一道同色相的渐变，明暗仍归主题管。
   * 沿边一块块铺、不是一张压到底：台沿只有 tileH*1.5 高，
   * 把 1024 高的整张石纹一次压进这八十几个像素，纹理全挤成横向条纹，
   * 石台读起来像一叠木板。按面高等比切块才是砌出来的石头。 */
  function faceStone(p0, p1, vlen, lit, dark, wash, texA) {
    var img = tex('ground');
    if (!img || img.width < 2 || vlen <= 1) return false;
    var wk = wash === undefined ? 1 : wash;
    var ex = p1.x - p0.x, ey = p1.y - p0.y;
    var spanX = Math.abs(ex) || 1;
    var L = Math.sqrt(ex * ex + ey * ey) || 1;
    var ux = ex / L, uy = ey / L;
    var k = vlen / img.height;
    var block = img.width * k;
    var n = Math.max(1, Math.ceil(L / block));
    if (n > 14) { n = 14; block = L / n; k = block / img.width; }
    ctx.save();
    /* 箱体侧面的贴图浓度单独可调：地面纹理原样铺上去就是"砖砌货箱"，
     * 赛璐璐的体积应该主要靠平色 + 一道明暗，纹理只留一点痕迹。 */
    ctx.globalAlpha = texA === undefined ? 0.5 : texA;
    for (var i = 0; i < n; i++) {
      ctx.save();
      ctx.transform(k * ux, k * uy, 0, k, p0.x + ux * block * i, p0.y + uy * block * i);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    var washG = ctx.createLinearGradient(0, p0.y, 0, p0.y + vlen);
    washG.addColorStop(0, rgbaOf(lit, 0.34 * wk));
    washG.addColorStop(0.5, rgbaOf(dark, 0.62 * wk));
    washG.addColorStop(1, rgbaOf(dark, 0.88 * wk));
    ctx.fillStyle = washG;
    ctx.fillRect(p0.x - spanX, p0.y - 4, spanX * 3, vlen + 8);
    return true;
  }

  function drawCliff(c, th, cliff) {
    /* 两个朝向镜头的侧面：右侧 x=w，左侧 y=h */
    var faces = [
      { p0: c.r, p1: c.b, lit: th.cliff, dark: th.cliffDark },
      { p0: c.l, p1: c.b, lit: shadeHex(th.cliff, -12), dark: th.cliffDark }
    ];
    for (var f = 0; f < faces.length; f++) {
      var fce = faces[f];
      var grad = ctx.createLinearGradient(0, fce.p0.y, 0, fce.p0.y + cliff);
      grad.addColorStop(0, fce.lit);
      grad.addColorStop(0.6, fce.dark);
      /* 收到近黑会让台子底下读成一道虚空；停在暗岩色，下面接的是荒原 */
      grad.addColorStop(1, shadeHex(fce.dark, -8));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fce.p0.x, fce.p0.y);
      ctx.lineTo(fce.p1.x, fce.p1.y);
      ctx.lineTo(fce.p1.x, fce.p1.y + cliff);
      ctx.lineTo(fce.p0.x, fce.p0.y + cliff);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();
      /* 岩壁贴图沿平行四边形铺下去，台体才是砌出来的，不是一团黑 */
      var skinned = faceStone(fce.p0, fce.p1, cliff, fce.lit, fce.dark);
      /* 岩层横纹 + 砌块竖缝 */
      ctx.globalAlpha = skinned ? 0.28 : 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      var rows = M.clamp(Math.round(cliff / (iso.tileH * 0.9)), 4, 11);
      for (var k = 1; k <= rows; k++) {
        var oy = cliff * (k / (rows + 1));
        ctx.moveTo(fce.p0.x, fce.p0.y + oy);
        ctx.lineTo(fce.p1.x, fce.p1.y + oy);
      }
      ctx.stroke();
      ctx.globalAlpha = skinned ? 0.2 : 0.35;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      var spanX = Math.abs(fce.p1.x - fce.p0.x) || 1;
      var cols = M.clamp(Math.round(spanX / (iso.tileW * 0.55)), 2, 26);
      for (var i2 = 1; i2 < cols; i2++) {
        var tx = fce.p0.x + (fce.p1.x - fce.p0.x) * (i2 / cols);
        var ty = fce.p0.y + (fce.p1.y - fce.p0.y) * (i2 / cols);
        var stag = (i2 % 2) * cliff * 0.2;
        ctx.moveTo(tx, ty + stag);
        ctx.lineTo(tx, ty + cliff);
      }
      ctx.stroke();
      ctx.restore();
    }
    /* 台底投影：贴着下缘压一道暗边，石头才有重量 */
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.l.x, c.l.y + cliff);
    ctx.lineTo(c.b.x, c.b.y + cliff);
    ctx.lineTo(c.r.x, c.r.y + cliff);
    ctx.stroke();
    ctx.restore();
  }

  /* 台脚一圈浮土和碎石。底缘那道黑线一收就直接接上远景的暗地，
   * 石台于是读成"悬在空洞上的一块板"；压一层由亮到透的浮土、
   * 撒几粒塌出来的石头，台子才是坐在大地里、被人挖出来清场的。 */
  function drawSlabFoot(c, th, cliff) {
    var band = iso.tileH * 1.7;
    var faces = [[c.l, c.b], [c.r, c.b]];
    var n = 22;
    for (var f = 0; f < 2; f++) {
      var p0 = faces[f][0], p1 = faces[f][1];
      var y0 = p0.y + cliff, y1 = p1.y + cliff;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, y0);
      ctx.lineTo(p1.x, y1);
      ctx.lineTo(p1.x, y1 + band);
      ctx.lineTo(p0.x, y0 + band);
      ctx.closePath();
      ctx.clip();
      var gr = ctx.createLinearGradient(0, Math.min(y0, y1), 0, Math.max(y0, y1) + band);
      gr.addColorStop(0, rgbaOf(shadeHex(th.cliff, 46), 0.72));
      gr.addColorStop(0.45, rgbaOf(shadeHex(th.cliff, 20), 0.4));
      gr.addColorStop(1, rgbaOf(th.cliff, 0));
      ctx.fillStyle = gr;
      ctx.fillRect(Math.min(p0.x, p1.x) - band, Math.min(y0, y1),
        Math.abs(p1.x - p0.x) + band * 2, band * 2);
      ctx.fillStyle = rgbaOf(th.decal, 0.5);
      for (var i = 0; i < n; i++) {
        var t = (i + 0.5) / n;
        var hx = Math.sin((i + 1) * 12.9898 + f * 7.13) * 43758.5453;
        var hy = Math.sin((i + 1) * 4.1414 + f * 3.71) * 24634.6345;
        hx -= Math.floor(hx); hy -= Math.floor(hy);
        var x = p0.x + (p1.x - p0.x) * t + (hx - 0.5) * iso.tileW * 0.55;
        var y = y0 + (y1 - y0) * t + hy * band * 0.8 + 2;
        var s = iso.tileH * (0.05 + hx * 0.1);
        ctx.beginPath();
        ctx.ellipse(x, y, s, s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  /* 地面零碎：拉近后一格有 118 像素宽，只靠两三成格子上的一条淡裂纹，
   * 视野里就是一块洗干净的灰布——原版清版动作的地面永远铺着踩烂的碎料。
   * 这里按格号哈希在四成格子上撒一层平贴台面的东西：骨渣、碎石、刮痕、土渍。
   * 全画在地板里、不立起来，所以不挡人、不进深度排序，纯视觉密度。
   * 位置/类型/朝向全部由格号推导，同一块场地永远同一堆垃圾，也不碰 sim 的随机数。 */
  function fh(v) { var f = Math.sin(v) * 43758.5453; return f - Math.floor(f); }

  /* 每个主题的地面零碎密度：万骨坑该踩不动脚，官道只需要零星渣子。 */
  var CLUTTER_DENSITY = {
    road: 0.34, field: 0.44, forest: 0.3, temple: 0.36, camp: 0.4,
    altar: 0.38, pit: 0.6, gate: 0.34, endless: 0.36
  };

  function drawClutter(x0, x1, y0, y1, hw, hh, th, name) {
    /* 颜色从台面底色往上提，不用 th.decal：decal 是给裂纹描边定的，只比地面亮 20，
     * 铺在贴图上几乎看不见，暗主题（pit/gate）整片地板就糊成一团黑。 */
    var bone = shadeHex(th.a, 56), chip = shadeHex(th.a, 28), dirt = shadeHex(th.a, -16);
    var dens = CLUTTER_DENSITY[name] || 0.36;
    for (var x = x0; x < x1; x++) {
      for (var y = y0; y < y1; y++) {
        var d = fh(x * 12.9898 + y * 78.233);
        if (d > dens) continue;
        var gx = x + 0.5 + (fh(x * 4.127 + y * 26.13) - 0.5) * 0.78;
        var gy = y + 0.5 + (fh(x * 8.371 + y * 3.91) - 0.5) * 0.78;
        var kind = fh(x * 31.7 + y * 11.3);
        var rot = (fh(x * 6.71 + y * 19.37) - 0.5) * 3.1;
        var sz = 0.26 + 0.26 * fh(x * 15.13 + y * 7.77);
        var ca = Math.cos(rot) * sz, sa = Math.sin(rot) * sz;
        ctx.save();
        /* 地面投影：先按 rot 在地面里转，再套等距基（1,0)→(hw,hh)、(0,1)→(-hw,hh)。
         * 直接 ctx.rotate 会把碎料立起来贴在屏幕上，看着像浮在空中的贴纸。 */
        ctx.transform(hw * (ca - sa), hh * (ca + sa), -hw * (sa + ca), hh * (ca - sa),
          iso.wx(gx, gy), iso.wy(gx, gy));
        if (kind < 0.15) {
          /* 断骨：一头有节、一头是茬口。两头都画节就成了卡通狗骨头，
           * 而且每根一样长一样粗，一眼看出是同一个图章盖出来的。 */
          var bl = 0.22 + 0.3 * fh(x * 21.7 + y * 3.3);
          ctx.globalAlpha = 0.34 + 0.16 * fh(x * 9.1 + y * 33.7);
          ctx.fillStyle = bone;
          ctx.fillRect(-bl, -0.045, bl * 2, 0.09);
          ctx.beginPath();
          ctx.arc(-bl, -0.075, 0.062, 0, Math.PI * 2);
          ctx.arc(-bl, 0.075, 0.062, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(bl, 0, 0.05, 0.075, 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind < 0.55) {
          /* 碎石：三颗大小不一的碴子堆在一起 */
          ctx.globalAlpha = 0.32 + 0.2 * fh(x * 27.3 + y * 5.9);
          ctx.fillStyle = chip;
          ctx.beginPath();
          ctx.ellipse(-0.2, -0.06, 0.13, 0.1, 0.4, 0, Math.PI * 2);
          ctx.ellipse(0.12, 0.08, 0.1, 0.08, -0.3, 0, Math.PI * 2);
          ctx.ellipse(0.24, -0.14, 0.055, 0.045, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind < 0.79) {
          /* 刮痕：两三道平行的浅槽，像是兵器拖过去留下的 */
          ctx.globalAlpha = 0.26;
          ctx.fillStyle = dirt;
          for (var s = 0; s < 3; s++) {
            ctx.fillRect(-0.34, -0.16 + s * 0.15, 0.62 - s * 0.11, 0.04);
          }
        } else {
          /* 土渍：一摊洇开的水痕 */
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = dirt;
          ctx.beginPath();
          ctx.ellipse(0, 0, 0.34, 0.26, 0.3, 0, Math.PI * 2);
          ctx.ellipse(0.2, 0.14, 0.14, 0.1, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGround(g) {
    var a = g.arena;
    if (!a) return;
    var th = themeOf(a.theme);
    var c = slabCorners(a);
    /* 台体只做一道矮沿：沿拉满到屏幕底就把前面的荒原盖完了，
     * 场地于是读成"一张浮着的桌板"而不是"大地中的一块广场"。 */
    var cliff = iso.tileH * 1.5;
    drawSlabShadow(c, cliff);
    drawCliff(c, th, cliff);
    drawSlabFoot(c, th, cliff);

    var box = iso.visibleBox(1.2);
    var x0 = Math.max(0, Math.floor(box.x0)), x1 = Math.min(a.w, Math.ceil(box.x1));
    var y0 = Math.max(0, Math.floor(box.y0)), y1 = Math.min(a.h, Math.ceil(box.y1));
    var hw = iso.tileW * 0.5, hh = iso.tileH * 0.5;

    /* 台面：先铺一层整石底色，再用两条路径画棋盘，避免每格一次 fill */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c.t.x, c.t.y);
    ctx.lineTo(c.r.x, c.r.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.lineTo(c.l.x, c.l.y);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = shadeHex(th.b, 6);
    ctx.fillRect(0, 0, r.W, r.H);

    /* 石板贴图按 4x4 格一块平铺，不再整张场地拉伸。
     * 之前一张 512 铺满 21.7 格，等于每格只有 24 像素的原料被撑到 118：
     * 镜头一拉近，地面就是一坨没有砌缝的灰雾，砖纹全糊掉了。
     * 平铺后 1 格 ≈ 1 块砖，正好对上这个取景。
     * 每隔一块转 180°：贴图左上角烤了一圈暖光，直接重复会显出 4 格一次的
     * 明暗格子；180° 只把暖光换到对角、不改变砖的横竖方向，接缝也不跟着走。 */
    var gtex = tex('ground');
    if (gtex && gtex.width > 1) {
      var NB = 4, q = gtex.width;
      ctx.save();
      ctx.globalAlpha = 0.9;
      for (var bx = Math.floor(x0 / NB) * NB; bx < x1; bx += NB) {
        for (var by = Math.floor(y0 / NB) * NB; by < y1; by += NB) {
          ctx.save();
          ctx.transform(NB * iso.tileW * 0.5 / q, NB * iso.tileH * 0.5 / q,
            -NB * iso.tileW * 0.5 / q, NB * iso.tileH * 0.5 / q,
            iso.wx(bx, by), iso.wy(bx, by));
          /* 翻不翻由格号哈希决定，不用奇偶：奇偶（以及任何只用低位位的整数哈希）
           * 都会排成棋盘，暖光一左一右就成了规律格子。sin 哈希取小数位判半，
           * 分布散、又完全由坐标推导，同种子同画面。 */
          var gv = (bx / NB) * 12.9898 + (by / NB) * 78.233;
          var gf = Math.sin(gv) * 43758.5453;
          if (gf - Math.floor(gf) > 0.5) {
            ctx.translate(q / 2, q / 2);
            ctx.rotate(Math.PI);
            ctx.translate(-q / 2, -q / 2);
          }
          ctx.drawImage(gtex, 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
      ctx.fillStyle = rgbaOf(th.a, 0.46);
      ctx.fillRect(0, 0, r.W, r.H);
    }

    var crack = [];
    for (var cc = 0; cc < 2; cc++) {
      ctx.beginPath();
      for (var x = x0; x < x1; x++) {
        for (var y = y0; y < y1; y++) {
          if ((((x + y) & 1) === 0 ? 0 : 1) !== cc) continue;
          var cx = iso.wx(x + 0.5, y + 0.5);
          var cy = iso.wy(x + 0.5, y + 0.5);
          if (cx < -hw * 3 || cx > r.W + hw * 3 || cy < -hh * 4 || cy > r.H + hh * 4) continue;
          iso.diamond(cx, cy, hw, hh, ctx);
          /* 裂纹密度由格号哈希定，不用取模：x*7+y*13 再 %11 会沿对角线排成一列列
           * 等距的刻度，镜头拉近后一眼看出是程序画的格子。 */
          var chv = Math.sin(x * 3.71 + y * 9.13) * 43758.5453;
          if (chv - Math.floor(chv) < 0.26) crack.push(cx, cy);
        }
      }
      /* 有贴图时棋盘只当明暗起伏用，压到很淡，不然和贴图自己的砌缝打架 */
      ctx.globalAlpha = gtex ? 0.16 : 1;
      ctx.fillStyle = cc === 0 ? shadeHex(th.a, 24) : shadeHex(th.b, 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    /* 砖缝：沿世界网格拉两组平行线，比逐格描边便宜得多 */
    if (!gtex) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var gx = x0; gx <= x1; gx++) {
        var s0 = iso.w2s(gx, y0), s1 = iso.w2s(gx, y1);
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
      }
      for (var gy = y0; gy <= y1; gy++) {
        var e0 = iso.w2s(x0, gy), e1 = iso.w2s(x1, gy);
        ctx.moveTo(e0.x, e0.y);
        ctx.lineTo(e1.x, e1.y);
      }
      ctx.stroke();
    }

    /* 裂纹与主题碎料：位置由格坐标推导，同种子同画面 */
    if (crack.length) {
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = th.decal;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (var ci = 0; ci < crack.length; ci += 2) {
        var kx = crack[ci], ky = crack[ci + 1];
        ctx.moveTo(kx - hw * 0.4, ky);
        ctx.lineTo(kx + hw * 0.1, ky - hh * 0.35);
        ctx.lineTo(kx + hw * 0.5, ky + hh * 0.15);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = th.decal;
      for (var di = 0; di < crack.length; di += 2) {
        ctx.beginPath();
        ctx.ellipse(crack[di] + hw * 0.2, crack[di + 1] + hh * 0.3, hw * 0.09, hh * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawClutter(x0, x1, y0, y1, hw, hh, th, a.theme);

    /* 台面中心打一束天光，石头才不像剪影 */
    var mx = r.W / 2, my = iso.wy(a.w / 2, a.h / 2);
    var pool = ctx.createRadialGradient(mx, my - iso.tileH * 1.2, iso.tileW * 0.4, mx, my, iso.tileW * 4.6);
    pool.addColorStop(0, 'rgba(255,244,208,0.26)');
    pool.addColorStop(0.55, 'rgba(255,232,190,0.09)');
    pool.addColorStop(1, 'rgba(255,232,190,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, r.W, r.H);

    /* 靠墙一圈压暗，台面像被石沿罩住。亮画风里这道暗角必须收得很轻，
     * 而且不能是纯黑——黑会把暖沙地拉成灰，改成同色相压暗才像"檐下阴影"。 */
    var edgeGlow = ctx.createRadialGradient(mx, my, iso.tileW * 1.2, mx, my, Math.max(r.W, r.H) * 0.62);
    edgeGlow.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGlow.addColorStop(1, rgbaOf(shadeHex(th.b, -70), 0.16));
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(0, 0, r.W, r.H);
    ctx.restore();

    /* 台沿：后缘受光、前缘压暗 */
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = th.rim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.l.x, c.l.y);
    ctx.lineTo(c.t.x, c.t.y);
    ctx.lineTo(c.r.x, c.r.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,150,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.r.x, c.r.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.lineTo(c.l.x, c.l.y);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- 障碍（等距方块） ---------- */
  function drawObstacles(g, list) {
    var a = g.arena;
    for (var i = 0; i < a.obstacles.length; i++) {
      var ob = a.obstacles[i];
      var cx = iso.wx(ob.x, ob.y), cy = iso.wy(ob.x, ob.y);
      if (cx < -iso.tileW * 4 || cx > r.W + iso.tileW * 4) continue;
      var st = OB_STYLE[ob.kind] || OB_STYLE.stone;
      var halfW = ob.w * iso.tileW * 0.5, halfH = ob.h * iso.tileH * 0.5;
      var top = (ob.tall || 1) * iso.tileH * 1.05;
      /* 布景件不参与碰撞，所以可以只动视觉：镜头按"人要有这么大"取景，
       * 一格半的箱体比主角还高，一片下来就是仓库而不是战场。
       * 压扁 + 收边，读起来是脚边的一堆碎石；判定框原样保留。 */
      if (ob.through) {
        halfW *= 0.78; halfH *= 0.78; top *= 0.62;
      }
      var capW = 0, capH = 0, noBox = false, baseW = halfW;
      var lid = false, lumped = false;
      if (ob.kind === 'pillar') {
        /* 等宽方块看着就是木箱：收成柱身，顶上再压一块柱头 */
        capW = halfW; capH = halfH;
        halfW *= 0.6; halfH *= 0.6;
      } else if (ob.kind === 'coffin') {
        /* 棺材是躺着的，不是码起来的：压矮 + 顶面嵌一副盖板，
         * 否则一格半的等宽箱体在镜头下就是一只砖箱。 */
        top *= 0.58; lid = true;
      } else if (ob.kind === 'skull') {
        /* 骨堆同理要矮，顶面啃成不规则的堆，见下面和碎石走同一条支路 */
        top *= 0.72; lumped = true;
      } else if (ob.kind === 'rubble') {
        /* 碎砖是塌在地上的一摊，不是砌好的一堵：两格的 footprint 配上原高度，
         * 就是比主角还高的砖墙。压扁到半格，剪影才读成废墟。 */
        top *= 0.52; lumped = true;
      } else if (ob.kind === 'tree') {
        /* 战场上的树是枯木，不是公园绿化：不画箱体，也不画圆树冠，
         * 否则镜头放大后就是一根棒棒糖立在路中间。 */
        noBox = true;
        baseW = halfW;
      }

      if (noBox) {
        shadow(cx, cy, baseW * 0.7, baseW * 0.7 * (iso.tileH / iso.tileW), 0.32);
      } else {
        shadow(cx, cy + halfH * 0.35, halfW * 0.95, halfH * 0.95, 0.3);
      }

      if (!noBox) {
      /* 左侧面 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.lineTo(cx, cy + halfH);
      ctx.lineTo(cx, cy + halfH - top);
      ctx.lineTo(cx - halfW, cy - top);
      ctx.closePath();
      ctx.fillStyle = st.dark;
      ctx.fill();
      ctx.clip();
      faceStone({ x: cx - halfW, y: cy - top }, { x: cx, y: cy + halfH - top }, top, st.side, st.dark, 0.3, 0.2);
      ctx.restore();
      /* 右侧面 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx + halfW, cy);
      ctx.lineTo(cx, cy + halfH);
      ctx.lineTo(cx, cy + halfH - top);
      ctx.lineTo(cx + halfW, cy - top);
      ctx.closePath();
      ctx.fillStyle = st.side;
      ctx.fill();
      ctx.clip();
      faceStone({ x: cx, y: cy + halfH - top }, { x: cx + halfW, y: cy - top }, top, st.top, st.side, 0.3, 0.24);
      ctx.restore();
      /* 顶面：整块平色会读成一张贴纸，给一道由后缘到前缘的落差不。 */
      var tg = ctx.createLinearGradient(cx, cy - top - halfH, cx, cy - top + halfH);
      tg.addColorStop(0, shadeHex(st.top, 14));
      tg.addColorStop(1, st.side);
      ctx.fillStyle = tg;
      iso.diamond(cx, cy - top, halfW, halfH, ctx);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      /* 背光棱描一道亮线：没有这条边，方块看着像贴在地面上的贴纸 */
      ctx.strokeStyle = 'rgba(226,222,205,0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy - top);
      ctx.lineTo(cx, cy - top - halfH);
      ctx.lineTo(cx + halfW, cy - top);
      ctx.stroke();
      if (ob.kind === 'stone' || ob.kind === 'rubble' || lumped) {
        /* 笔方的菱形顶 + 垂直棱 = 骰子。石头和骨堆都得缺：啃掉两个顶角、再压一块碎面，
         * 轮廓一碎就读成断岩/骨堆而不是采石场的成品砖。缺口由下标派生，同场地同形状。 */
        var qa = fh(i * 12.9898 + 3.1), qb = fh(i * 7.7 + 9.3), qc = fh(i * 3.3 + 5.7);
        var qw = halfW * (0.2 + 0.22 * qa), qh = halfH * (0.2 + 0.22 * qa);
        ctx.fillStyle = st.side;
        ctx.beginPath();
        ctx.moveTo(cx - halfW, cy - top);
        ctx.lineTo(cx - halfW + qw * 2.1, cy - top - qh * 0.5);
        ctx.lineTo(cx - halfW + qw * 0.6, cy - top + qh * 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx, cy - top - halfH);
        ctx.lineTo(cx + qw * 1.7, cy - top - qh * 0.4);
        ctx.lineTo(cx - qw * 0.5, cy - top + qh * 0.9);
        ctx.closePath();
        ctx.fill();
        /* 凸起的一块碎面，比顶亮一档：顶面于是有了高低而不是一个平面 */
        ctx.fillStyle = shadeHex(st.top, 18);
        ctx.beginPath();
        ctx.moveTo(cx + halfW * (0.1 + 0.3 * qb), cy - top + halfH * (0.15 - 0.4 * qc));
        ctx.lineTo(cx + halfW * (0.42 + 0.2 * qb), cy - top + halfH * (0.5 - 0.3 * qc));
        ctx.lineTo(cx + halfW * (0.02 + 0.2 * qb), cy - top + halfH * (0.66 - 0.2 * qc));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (lid) {
        /* 盖板：顶面内缩一块更亮的菱形，再压两道铁箍在侧面上。
         * 有了这副盖，一具棺材的剪影就出来了，而不是一只钉死的木箱。 */
        ctx.fillStyle = shadeHex(st.top, 22);
        iso.diamond(cx, cy - top, halfW * 0.72, halfH * 0.72, ctx);
        ctx.fill();
        ctx.strokeStyle = 'rgba(46,30,16,0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(58,38,22,0.5)';
        /* 铁箍得跟着两个侧面走：直接 fillRect 会在菱形剪影外头多出一条横杠。 */
        var b0 = top * 0.34, b1 = top * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - halfW, cy - top + b0);
        ctx.lineTo(cx, cy + halfH - top + b0);
        ctx.lineTo(cx + halfW, cy - top + b0);
        ctx.lineTo(cx + halfW, cy - top + b1);
        ctx.lineTo(cx, cy + halfH - top + b1);
        ctx.lineTo(cx - halfW, cy - top + b1);
        ctx.closePath();
        ctx.fill();
      }
      /* 赛璐璐描边：剪影走一圈墨线，顶面与两侧面的交界再压两道内棱。
       * 没有描边的方块在亮砖地上就是一张贴纸，有了描边才和立绘是同一套画法。 */
      ctx.save();
      ctx.strokeStyle = 'rgba(46,30,16,0.7)';
      ctx.lineWidth = Math.max(1.5, iso.tileW * 0.017);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.lineTo(cx - halfW, cy - top);
      ctx.lineTo(cx, cy - top - halfH);
      ctx.lineTo(cx + halfW, cy - top);
      ctx.lineTo(cx + halfW, cy);
      ctx.lineTo(cx, cy + halfH);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy - top);
      ctx.lineTo(cx, cy - top + halfH);
      ctx.lineTo(cx + halfW, cy - top);
      ctx.moveTo(cx, cy - top + halfH);
      ctx.lineTo(cx, cy + halfH);
      ctx.stroke();
      ctx.restore();
      if (capW) {
        /* 柱头：一块比柱身宽的菱形压顶，剪影立刻不像箱子了 */
        var cpt = iso.tileH * 0.3;
        ctx.fillStyle = st.dark;
        iso.diamond(cx, cy - top + cpt * 0.55, capW, capH, ctx);
        ctx.fill();
        ctx.fillStyle = st.top;
        iso.diamond(cx, cy - top - cpt * 0.45, capW, capH, ctx);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      }

      if (ob.kind === 'tree') {
        /* 枯树：根部外撇、主干收分、几支折断的桠杈。位置从下标派生，不引随机数。
         * 不画树冠——这片战场是夜里挖出来的坟场，圆树冠只会读成棒棒糖。 */
        var th = iso.tileH * (2.5 + 0.45 * ((i % 3) - 1));
        var tw = Math.max(3, baseW * 0.34);
        var sway = Math.sin(r.t * 0.8 + i) * tw * 0.22;
        ctx.save();
        ctx.lineCap = 'round';
        /* 盘根：三四条从树干底部岔出去的地表根，把树"种"在地上而不是插上去 */
        ctx.strokeStyle = '#1c1610';
        ctx.lineWidth = Math.max(1.6, tw * 0.34);
        var roots = [[-1.5, 0.1], [1.35, 0.14], [-0.5, 0.42], [0.85, 0.5]];
        for (var ri = 0; ri < roots.length; ri++) {
          ctx.beginPath();
          ctx.moveTo(cx, cy - th * 0.02);
          ctx.quadraticCurveTo(cx + baseW * roots[ri][0] * 0.55, cy - tw * 0.5,
            cx + baseW * roots[ri][0], cy + baseW * roots[ri][1] * 0.5);
          ctx.stroke();
        }
        /* 主干：下粗上细，用两条贝塞尔围出轮廓再填，比单根描线更像木头 */
        ctx.beginPath();
        ctx.moveTo(cx - tw, cy + tw * 0.2);
        ctx.quadraticCurveTo(cx - tw * 0.52 + sway * 0.35, cy - th * 0.55, cx - tw * 0.2 + sway, cy - th);
        ctx.lineTo(cx + tw * 0.24 + sway, cy - th);
        ctx.quadraticCurveTo(cx + tw * 0.6 + sway * 0.3, cy - th * 0.5, cx + tw, cy + tw * 0.2);
        ctx.closePath();
        ctx.fillStyle = '#231b13';
        ctx.fill();
        ctx.strokeStyle = 'rgba(58,46,32,0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        /* 断桠：从主干不同高度岔出，末端平头表示折了而不是长了叶子 */
        ctx.strokeStyle = '#1e1710';
        var limbs = [[-1, 0.46, -1.7, 0.74, 0.5], [1, 0.58, 1.6, 0.86, 0.46],
                     [-1, 0.76, -1.15, 1.0, 0.34], [1, 0.86, 0.95, 1.1, 0.28]];
        for (var li = 0; li < limbs.length; li++) {
          var L = limbs[li];
          ctx.lineWidth = Math.max(1.2, tw * L[4]);
          ctx.beginPath();
          ctx.moveTo(cx + sway * L[1] * 0.7, cy - th * L[1]);
          ctx.quadraticCurveTo(cx + baseW * L[2] * 0.5 + sway * L[1], cy - th * (L[1] + 0.1),
            cx + baseW * L[2] + sway * L[3], cy - th * L[3]);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ob.kind === 'pillar') {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - halfW * 0.4, cy - top + halfH * 0.3);
        ctx.lineTo(cx - halfW * 0.4, cy + halfH * 0.3);
        ctx.moveTo(cx + halfW * 0.3, cy - top + halfH * 0.1);
        ctx.lineTo(cx + halfW * 0.3, cy + halfH * 0.5);
        ctx.stroke();
      } else if (ob.kind === 'skull') {
        /* 骨堆：一整只骷髅会被读成盒子上的图标，改成几颗小骷髅错落着堆，
         * 位置从下标派生，模拟与渲染都不能碰随机数。 */
        ctx.fillStyle = 'rgba(24,26,34,0.55)';
        iso.diamond(cx, cy - top, halfW * 0.94, halfH * 0.94, ctx);
        ctx.fill();
        var sk = Math.min(halfW, halfH * 2.2) * 0.3;
        var piles = [[0, -0.18, 1], [-0.46, 0.2, 0.72], [0.42, 0.26, 0.62]];
        for (var pk = 0; pk < piles.length; pk++) {
          var px = cx + halfW * piles[pk][0], py = cy - top + halfH * piles[pk][1] * 1.7;
          var ps = sk * piles[pk][2];
          ctx.fillStyle = 'rgba(216,208,186,' + (0.5 - pk * 0.07) + ')';
          ctx.beginPath();
          ctx.ellipse(px, py - ps * 0.1, ps * 0.62, ps * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px - ps * 0.26, py + ps * 0.3, ps * 0.52, ps * 0.3);
          ctx.fillStyle = 'rgba(16,18,24,0.8)';
          ctx.beginPath();
          ctx.ellipse(px - ps * 0.24, py - ps * 0.12, ps * 0.16, ps * 0.14, 0, 0, Math.PI * 2);
          ctx.ellipse(px + ps * 0.24, py - ps * 0.12, ps * 0.16, ps * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ob.kind === 'banner') {
        ctx.strokeStyle = '#d8cbb6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - top);
        ctx.lineTo(cx, cy - top - iso.tileH * 2.2);
        ctx.stroke();
        ctx.fillStyle = PAL.cape;
        ctx.beginPath();
        ctx.moveTo(cx, cy - top - iso.tileH * 2.2);
        ctx.lineTo(cx + iso.tileW * 0.5, cy - top - iso.tileH * 1.7 + Math.sin(r.t * 2) * 3);
        ctx.lineTo(cx, cy - top - iso.tileH * 1.2);
        ctx.closePath();
        ctx.fill();
      } else if (ob.kind === 'altar') {
        /* 祭坛顶刻一圈召魂纹：一个内菱形加一道椭圆，比单四方框像刻出来的 */
        var pulse = 0.35 + 0.25 * Math.sin(r.t * 2.2);
        ctx.save();
        ctx.fillStyle = 'rgba(111,201,217,0.1)';
        iso.diamond(cx, cy - top, halfW * 0.86, halfH * 0.86, ctx);
        ctx.fill();
        ctx.strokeStyle = 'rgba(127,216,255,' + pulse + ')';
        ctx.lineWidth = 1.6;
        iso.diamond(cx, cy - top, halfW * 0.62, halfH * 0.62, ctx);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy - top, halfW * 0.4, halfH * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(127,216,255,' + (pulse * 0.9) + ')';
        ctx.beginPath();
        ctx.arc(cx, cy - top, Math.max(1.2, halfW * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      list.push({ depth: M.clamp(iso.depth(ob.x, ob.y) + 0.55 * (ob.tall || 1), -1e9, 1e9), kind: 'none', ob: ob });
    }
  }

  /* ---------- 地面预警 / 出怪门 / 拾取 ---------- */
  function drawAoes(g) {
    for (var i = 0; i < g.aoes.length; i++) {
      var a = g.aoes[i];
      var cx = iso.wx(a.x, a.y), cy = iso.wy(a.x, a.y);
      var warned = a.t < a.warn;
      var k = warned ? a.t / Math.max(0.001, a.warn) : 1;
      var rr = worldRpx(a.r || 1.6);
      var rx = rr * 1.42, ry = rx * 0.5;
      ctx.save();
      if (a.kind === 'ring') {
        var span = Math.max(0.01, a.active);
        var p = M.clamp((a.t - a.warn) / span, 0, 1);
        var rad0 = worldRpx(a.r0 || 0.4) * 1.42;
        var rad1 = worldRpx(a.r1 || 6) * 1.42;
        var cur = warned ? rad0 + (rad1 - rad0) * k * 0.18 : rad0 + (rad1 - rad0) * p;
        ctx.globalAlpha = warned ? 0.62 : 0.85;
        /* 会打人的东西一律红色：金色在这个项目里是灵气、拾取、号角，
         * 扩散环用金色会被余光读成"捡东西的圈"，反而要凑近才敢确定。 */
        ctx.strokeStyle = PAL.red;
        ctx.lineWidth = warned ? 4.5 : 7;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cur, cur * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (!warned) {
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = '#ff8a5a';
          ctx.fill();
        } else {
          /* 环是"扩散出去才打人"：读条阶段画不出终点圈（r1 比半个屏幕还大，
           * 描出来只是一条横穿画面的乱弧）。改画十二道向外炸开的短刺，
           * 配一圈逐渐涨大的贴身环，读成"有东西要从主将身上推出来了"。
           * 短刺先压一道暗底再上亮色，不然在浅地砖上就是一层反光。 */
          var tick0 = cur * 1.14, tick1 = cur * 1.14 + 16 + 30 * k;
          for (var pass = 0; pass < 2; pass++) {
            ctx.globalAlpha = pass ? 0.9 : 0.5;
            ctx.strokeStyle = pass ? '#ff9a72' : 'rgba(52,16,12,0.85)';
            ctx.lineWidth = pass ? 3.5 : 7;
            for (var q = 0; q < 12; q++) {
              var qa = q / 12 * Math.PI * 2 + k * 0.4;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(qa) * tick0, cy + Math.sin(qa) * tick0 * 0.5);
              ctx.lineTo(cx + Math.cos(qa) * tick1, cy + Math.sin(qa) * tick1 * 0.5);
              ctx.stroke();
            }
          }
        }
      } else if (a.kind === 'sweep') {
        var ang = screenAngle(Math.cos(a.angle), Math.sin(a.angle));
        var half = (a.arc || 1.8) * 0.5;
        ctx.globalAlpha = warned ? 0.3 + 0.16 * k : 0.6;
        var grd = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
        grd.addColorStop(0, 'rgba(255,120,90,0.05)');
        grd.addColorStop(1, 'rgba(255,90,70,0.55)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (var s = 0; s <= 12; s++) {
          var aa = ang - half + (s / 12) * half * 2;
          ctx.lineTo(cx + Math.cos(aa) * rx, cy + Math.sin(aa) * ry);
        }
        ctx.closePath();
        ctx.fill();
        /* 扇形的两条边要描出来：主将突进那条通道只有 0.44 弧度，
         * 光靠洗色在斜 45° 的地砖上根本看不出边界在哪儿。先压暗底再上亮线。 */
        if (warned) {
          for (var sp = 0; sp < 2; sp++) {
            ctx.globalAlpha = sp ? 0.9 : 0.45;
            ctx.strokeStyle = sp ? '#ffb08a' : 'rgba(52,16,12,0.9)';
            ctx.lineWidth = sp ? 2.5 : 6;
            ctx.setLineDash([9, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          /* 零伤害的通道（主将突进）沿中线画三道前推的人字：
           * 它自己不打人，真正撞人的是主将本身，得把"他往这跑"说明白。 */
          if (!a.dmg) {
            ctx.globalAlpha = 0.55 + 0.35 * k;
            ctx.strokeStyle = '#ffd0a0';
            ctx.lineWidth = 3;
            for (var ch = 0; ch < 3; ch++) {
              var cd = rx * (0.28 + ch * 0.24) * (0.8 + 0.2 * k);
              var ca2 = 0.16;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(ang - ca2) * cd, cy + Math.sin(ang - ca2) * cd * 0.5);
              ctx.lineTo(cx + Math.cos(ang) * (cd + rx * 0.07), cy + Math.sin(ang) * (cd + rx * 0.07) * 0.5);
              ctx.lineTo(cx + Math.cos(ang + ca2) * cd, cy + Math.sin(ang + ca2) * cd * 0.5);
              ctx.stroke();
            }
          }
        }
      } else {
        /* 预警的圈从起手第一帧就是完整大小，玩家要先量得出"我站在里面"；
         * 收口的实心亮环只负责报时机——环收到圆心那一下就是落地。
         * 原来靠淡红洗色由小涨到大，在亮砖地上读成一片反光，圈内外分不出来。 */
        ctx.globalAlpha = warned ? 0.3 + 0.16 * k : 0.7;
        ctx.fillStyle = a.kind === 'thunder' ? 'rgba(242,193,78,0.5)' : 'rgba(198,54,44,0.5)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (warned) {
          var cw = 0.12 + 0.88 * (1 - k);
          /* 收口环先描一道暗底再压亮色：单靠一条半透明亮线，在浅色地砖上
           * 会糊成地砖缝的反光，读不出"还剩多久落"。 */
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = 'rgba(48,12,10,0.9)';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * cw, ry * cw, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = a.kind === 'thunder' ? '#ffe08a' : '#ff9a72';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * cw, ry * cw, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = warned ? 0.95 : 0.4;
        ctx.strokeStyle = a.kind === 'thunder' ? PAL.gold : PAL.red;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        /* 读条中的法阵：预警圈只有虚边，看不出"这东西正在攒"。
         * 一圈慢慢转、越攒越亮的符阵才把"还剩多久"演出来，而不是只报数。
         * 落雷用四芒星（天上下来的），其余用环状符阵（地里冒出来的）。 */
        if (warned) {
          drawFxSprite(a.kind === 'thunder' ? FX.magic_star : FX.magic_sigil,
            cx, cy, rx * 1.9, 0.16 + 0.4 * k, k * 2.2 + a.t * 0.7, 0.5);
        }
        if (!warned && (a.t - a.warn) < 0.22) {
          var fk = 1 - (a.t - a.warn) / 0.22;
          /* 整圈纯白实心盘在亮砖地上就是一个洞：外圈铺暖光、白芯收到一半，
           * 落地那一下才读成"炸开"而不是"地面少了一块"。 */
          ctx.globalAlpha = fk * 0.46;
          ctx.fillStyle = a.kind === 'thunder' ? PAL.gold : '#ff8a4a';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = fk * 0.7;
          ctx.fillStyle = '#ffe9b8';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * 0.46, ry * 0.46, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  /* 守点章的"站进来"：这只圈是本章唯一的胜负条件，读不出来就等于没有目标。
   * 当前镜头只看得见五格多宽，圈必须整个留在屏幕里，玩家才量得出自己在不在内——
   * 所以半径按"格"写死在关卡里（1.5 格），不跟场地一起放大。
   * 内底用暗洗而不是白雾：地面是亮砖，白色铺上去等于没画。 */
  function drawGoalZone(g) {
    var goal = g.goal;
    if (!goal || goal.type !== 'hold' || !goal.at) return;
    var cx = iso.wx(goal.at.x, goal.at.y), cy = iso.wy(goal.at.x, goal.at.y);
    var rx = worldRpx(goal.r) * 1.42, ry = rx * 0.5;
    var k = M.clamp(g.goalT / Math.max(0.001, goal.time), 0, 1);
    var on = !!g.goalInside;
    var pulse = 0.5 + 0.5 * Math.sin(g.time * 3.4);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.globalAlpha = on ? 0.24 + 0.05 * pulse : 0.15;
    ctx.fillStyle = '#2a2118';
    ctx.fill();
    /* 先压一道暗底再上亮边：斜45°的砖纹上，单根亮线会被读成地面反光 */
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = 'rgba(30,20,12,0.85)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = on ? 1 : 0.7;
    ctx.strokeStyle = on ? '#fbf7e6' : 'rgba(224,218,196,0.9)';
    ctx.lineWidth = 2.6;
    if (!on) ctx.setLineDash([12, 9]);   /* 出圈断表：不低头看 HUD 也知道表停了 */
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    /* 进度沿同一圈边线吃满一周 = 过关。画在边线上才读得出"这条边正在被走完"，
     * 缩在内圈会变成另一只不相干的环。 */
    if (k > 0.001) {
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = PAL.jade;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      ctx.stroke();
    }
    /* 四个斜角的短括线：椭圆在透视里没有硬角，靠括线给出边界在哪儿 */
    ctx.globalAlpha = on ? 0.9 : 0.55;
    ctx.strokeStyle = '#fff6dc';
    ctx.lineWidth = 2.4;
    for (var q = 0; q < 4; q++) {
      var aq = Math.PI / 4 + q * Math.PI / 2;
      var ox = Math.cos(aq), oy = Math.sin(aq) * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + ox * rx * 0.86, cy + oy * rx * 0.86);
      ctx.lineTo(cx + ox * rx, cy + oy * rx);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPortals(g) {
    for (var i = 0; i < g.pending.length; i++) {
      var it = g.pending[i];
      var lead = it.at - g.time;
      if (lead > 1.4) continue;
      var gate = g.arena.gate(it.gate || 0);
      var cx = iso.wx(gate.x, gate.y), cy = iso.wy(gate.x, gate.y);
      var k = 1 - M.clamp(lead / 1.4, 0, 1);
      var rr = worldRpx(0.85) * (0.5 + k * 0.9);
      ctx.save();
      ctx.globalAlpha = 0.35 + k * 0.5;
      var grd = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(2, rr));
      grd.addColorStop(0, 'rgba(155,123,255,0.9)');
      grd.addColorStop(1, 'rgba(70,40,120,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,170,255,' + (0.25 + k * 0.5) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * 0.7, rr * 0.35, r.t * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPickups(g, list) {
    for (var i = 0; i < g.pickups.length; i++) {
      var it = g.pickups[i];
      var cx = iso.wx(it.x, it.y), cy = iso.wy(it.x, it.y);
      var fade = it.t > it.life - 2.5 ? (0.35 + 0.65 * Math.abs(Math.sin(it.t * 7))) : 1;
      var bob = Math.sin(it.t * 3.2) * iso.tileH * 0.22;
      var col = it.kind === 'heal' ? PAL.jade : (it.kind === 'magatama' ? '#d8a24a' : PAL.cyan);
      /* 勾玉比药瓶更"实"一点：光球里叠一颗勾形玉，让人认得出这是装备 */
      var mag = it.kind === 'magatama';
      /* 魂玉/灵气的本体尺寸：原来 0.62 格高，加上 1.4 倍的光晕，
       * 镜头拉近后就是一个比主角还宽的光球——主将倒下那一下，
       * 尸身整个被它盖住。掉落物是配角，收到主角半身大小就够了。 */
      var rad = iso.tileH * 0.3;
      list.push({ depth: iso.depth(it.x, it.y), draw: function () {
        ctx.save();
        ctx.globalAlpha = 0.3 * fade;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad * 1.25, rad * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade;
        var grd = ctx.createRadialGradient(cx, cy - rad - bob, 1, cx, cy - rad - bob, rad * 1.5);
        grd.addColorStop(0, '#ffffff');
        grd.addColorStop(0.45, col);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(cx, cy - rad - bob, rad * 1.4, 0, Math.PI * 2);
        ctx.fill();
        if (mag) {
          /* 勾玉轮廓：光球中心画一枚反 C 形的勾 */
          ctx.strokeStyle = '#fff2cf';
          ctx.lineWidth = Math.max(2, rad * 0.3);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy - rad - bob, rad * 0.55, 0.6, 4.2);
          ctx.stroke();
        }
        ctx.restore();
      } });
    }
  }

  /* ---------- 亡灵 ---------- */
  function enemyBody(e) {
    var cx = iso.wx(e.x, e.y), cy = iso.wy(e.x, e.y);
    var U = iso.tileH * iso.usk;
    var flash = e.hitFlash > 0;
    var tint = e.tint || '#8fa0b5';
    var scale = (e.boss ? 2.5 : (e.elite ? 1.55 : 1.05));
    var h = U * 1.5 * scale;
    var wob = Math.sin(e.animT * (e.ai === 'runner' ? 9 : 4.2)) * U * 0.09;
    var spawnK = e.state === 'spawn' ? M.clamp(e.stateT / Math.max(0.05, e.spawnWarn || 0.55), 0, 1) : 1;
    var ang = screenAngle(e.face.x, e.face.y);
    return { cx: cx, cy: cy, U: U, flash: flash, tint: tint, scale: scale, h: h, wob: wob, ang: ang, k: spawnK };
  }

  function paint(fill) {
    ctx.fillStyle = fill;
  }

  function corpseDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U, h = b.h * (0.35 + 0.65 * b.k);
    shadow(cx, cy, iso.rxOf(e.r), iso.ryOf(e.r), 0.32 * b.k);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * b.k;
    paint(b.flash ? '#ffffff' : '#2b3327');
    /* 腿 */
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.32, cy - h * 0.05);
    ctx.lineTo(cx - U * 0.18, cy - h * 0.45);
    ctx.lineTo(cx + U * 0.05, cy - h * 0.45);
    ctx.lineTo(cx + U * 0.22, cy - h * 0.02);
    ctx.lineTo(cx + U * 0.02, cy + U * 0.02);
    ctx.lineTo(cx - U * 0.24, cy - h * 0.12);
    ctx.closePath();
    ctx.fill();
    /* 佝偻上身 */
    paint(b.flash ? '#fff' : b.tint);
    ctx.beginPath();
    ctx.ellipse(cx + U * 0.12, cy - h * 0.62 + b.wob, U * 0.55, U * 0.66, 0.25, 0, Math.PI * 2);
    ctx.fill();
    /* 破披风：给一团椭圆一个兵的形状 */
    paint(b.flash ? '#fff' : shade(b.tint, -34));
    ctx.beginPath();
    ctx.moveTo(cx + U * 0.06, cy - h * 0.9 + b.wob);
    ctx.lineTo(cx - U * 0.5, cy - h * 0.42 + b.wob);
    ctx.lineTo(cx - U * 0.36, cy - h * 0.1);
    ctx.lineTo(cx - U * 0.16, cy - h * 0.3);
    ctx.lineTo(cx - U * 0.02, cy - h * 0.06);
    ctx.closePath();
    ctx.fill();
    /* 手臂前伸 */
    ctx.strokeStyle = b.flash ? '#fff' : shade(b.tint, -18);
    ctx.lineWidth = U * 0.26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + U * 0.1, cy - h * 0.66 + b.wob);
    ctx.lineTo(cx + Math.cos(b.ang) * U * 0.95, cy - h * 0.6 + Math.sin(b.ang) * U * 0.5 + b.wob);
    ctx.stroke();
    /* 头 */
    paint(b.flash ? '#fff' : shade(b.tint, 14));
    ctx.beginPath();
    ctx.arc(cx + U * 0.2, cy - h * 0.95 + b.wob, U * 0.3, 0, Math.PI * 2);
    ctx.fill();
    /* 残盔 */
    paint(b.flash ? '#fff' : shade(b.tint, -22));
    ctx.beginPath();
    ctx.arc(cx + U * 0.2, cy - h * 0.96 + b.wob, U * 0.32, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    /* 眼窝鬼火 */
    ctx.fillStyle = 'rgba(150,235,255,0.95)';
    ctx.beginPath();
    ctx.arc(cx + U * 0.28, cy - h * 0.97 + b.wob, U * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (e.stunT > 0) drawStun(cx, cy - h * 1.15, U);
  }

  function runnerDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U, h = b.h * (0.4 + 0.6 * b.k);
    shadow(cx, cy, iso.rxOf(e.r * 1.1), iso.ryOf(e.r * 1.1), 0.3 * b.k);
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * b.k;
    if (e.state === 'lunge') {
      ctx.globalAlpha = 0.28;
      paint(b.tint);
      for (var i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(cx - Math.cos(b.ang) * U * i * 0.5, cy - h * 0.5 - Math.sin(b.ang) * U * i * 0.22, U * 0.4, U * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    paint(b.flash ? '#fff' : b.tint);
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.55, cy);
    ctx.quadraticCurveTo(cx - U * 0.1, cy - h * 1.05, cx + U * 0.62, cy - h * 0.55);
    ctx.quadraticCurveTo(cx + U * 0.2, cy - h * 0.2, cx - U * 0.15, cy + U * 0.05);
    ctx.closePath();
    ctx.fill();
    paint(b.flash ? '#fff' : shade(b.tint, 20));
    ctx.beginPath();
    ctx.arc(cx + U * 0.5, cy - h * 0.72, U * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,120,0.9)';
    ctx.lineWidth = U * 0.09;
    ctx.beginPath();
    ctx.moveTo(cx + U * 0.58, cy - h * 0.78);
    ctx.lineTo(cx + U * 0.75, cy - h * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  function throwerDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U, h = b.h * (0.4 + 0.6 * b.k);
    var lean = e.state === 'windup' ? M.clamp(e.stateT / 0.5, 0, 1) : 0;
    shadow(cx, cy, iso.rxOf(e.r), iso.ryOf(e.r), 0.3 * b.k);
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * b.k;
    paint(b.flash ? '#fff' : shade(b.tint, -25));
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.35, cy);
    ctx.lineTo(cx - U * 0.22, cy - h * 0.55);
    ctx.lineTo(cx + U * 0.24, cy - h * 0.55);
    ctx.lineTo(cx + U * 0.38, cy);
    ctx.closePath();
    ctx.fill();
    /* 肋骨 */
    ctx.strokeStyle = b.flash ? '#fff' : b.tint;
    ctx.lineWidth = U * 0.12;
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.62 - i * U * 0.22, U * 0.34, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    /* 举起骨刺 */
    ctx.save();
    ctx.translate(cx + U * 0.2, cy - h * 0.95);
    ctx.rotate(-0.6 - lean * 1.5 + b.ang * 0.15);
    ctx.strokeStyle = '#e8e2cf';
    ctx.lineWidth = U * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(U * 0.75, -U * 0.2);
    ctx.stroke();
    ctx.restore();
    paint(b.flash ? '#fff' : shade(b.tint, 18));
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.08, U * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function wraithDraw(e) {
    var b = enemyBody(e);
    var U = b.U, cx = b.cx, cy = b.cy - U * (1.1 + Math.sin(e.animT * 2.4) * 0.18);
    var k = b.k;
    ctx.save();
    ctx.globalAlpha = 0.22 * k;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(b.cx, b.cy, iso.rxOf(e.r * 0.8), iso.ryOf(e.r * 0.8), 0, 0, Math.PI * 2);
    ctx.fill();

    /* 怨灵：尖兜帽 + 撕成破条的下摆。圆顶配平滑波浪会被读成一头蒜 */
    ctx.globalAlpha = 0.82 * k;
    var grd = ctx.createLinearGradient(cx, cy - U * 1.5, cx, cy + U * 1.2);
    grd.addColorStop(0, b.flash ? '#fff' : '#d8c9ff');
    grd.addColorStop(0.42, b.flash ? '#fff' : b.tint);
    grd.addColorStop(1, 'rgba(58,42,108,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.74, cy + U * 0.52);
    ctx.quadraticCurveTo(cx - U * 0.86, cy + U * 0.1, cx - U * 0.58, cy - U * 0.42);
    /* 兜帽顶是圆的、往后偏，正中间一根尖会让整只鬼变成尖帽 */
    ctx.quadraticCurveTo(cx - U * 0.62, cy - U * 1.2, cx - U * 0.2, cy - U * 1.44);
    ctx.quadraticCurveTo(cx + U * 0.14, cy - U * 1.58, cx + U * 0.34, cy - U * 1.34);
    ctx.quadraticCurveTo(cx + U * 0.62, cy - U * 1.06, cx + U * 0.58, cy - U * 0.42);
    ctx.quadraticCurveTo(cx + U * 0.86, cy + U * 0.1, cx + U * 0.74, cy + U * 0.52);
    for (var i = 0; i < 4; i++) {
      var fx = cx + U * 0.74 - (i + 1) * U * 0.37;
      var flap = U * (0.5 + ((i % 2) === 0 ? 0.52 : 0.18) + 0.16 * Math.sin(e.animT * 4.2 + i * 1.9));
      ctx.quadraticCurveTo(fx + U * 0.2, cy + flap, fx, cy + U * 0.5);
    }
    ctx.closePath();
    ctx.fill();

    /* 袖里探出的两只骨爪 */
    ctx.strokeStyle = b.flash ? '#fff' : 'rgba(224,226,242,0.8)';
    ctx.lineWidth = U * 0.09;
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.5, cy - U * 0.3);
    ctx.quadraticCurveTo(cx - U * 0.88, cy + U * 0.08, cx - U * 0.7, cy + U * 0.4);
    ctx.moveTo(cx + U * 0.5, cy - U * 0.3);
    ctx.quadraticCurveTo(cx + U * 0.88, cy + U * 0.08, cx + U * 0.7, cy + U * 0.4);
    ctx.stroke();

    /* 兜帽底下是空的：一圈暗影压住两点鬼火 */
    ctx.fillStyle = 'rgba(12,10,26,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - U * 0.88, U * 0.3, U * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,235,255,0.95)';
    ctx.beginPath();
    ctx.arc(cx - U * 0.13, cy - U * 0.94, U * 0.075, 0, Math.PI * 2);
    ctx.arc(cx + U * 0.13, cy - U * 0.94, U * 0.075, 0, Math.PI * 2);
    ctx.fill();
    if (e.state === 'windup') {
      ctx.globalAlpha = 0.35 + 0.4 * M.clamp(e.stateT / 0.3, 0, 1);
      ctx.strokeStyle = '#ff8fd0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - U * 0.5, U * (0.9 + e.stateT), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function bruteDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U, h = b.h * (0.5 + 0.5 * b.k);
    shadow(cx, cy, iso.rxOf(e.r * 1.15), iso.ryOf(e.r * 1.15), 0.36 * b.k);
    ctx.save();
    ctx.globalAlpha = 0.7 + 0.3 * b.k;
    /* 腿 */
    paint(b.flash ? '#fff' : '#4a4436');
    ctx.fillRect(cx - U * 0.5, cy - h * 0.45, U * 0.42, h * 0.45);
    ctx.fillRect(cx + U * 0.1, cy - h * 0.45, U * 0.42, h * 0.45);
    /* 躯干甲 */
    paint(b.flash ? '#fff' : b.tint);
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.72, cy - h * 0.42);
    ctx.lineTo(cx - U * 0.6, cy - h * 1.02);
    ctx.lineTo(cx + U * 0.6, cy - h * 1.02);
    ctx.lineTo(cx + U * 0.72, cy - h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,52,40,0.85)';
    ctx.lineWidth = 1.4;
    for (var i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - U * 0.66, cy - h * (0.42 + i * 0.15));
      ctx.lineTo(cx + U * 0.66, cy - h * (0.42 + i * 0.15));
      ctx.stroke();
    }
    /* 巨盾 */
    ctx.save();
    ctx.translate(cx + Math.cos(b.ang) * U * 0.7, cy - h * 0.68 + Math.sin(b.ang) * U * 0.35);
    ctx.rotate(b.ang * 0.25);
    paint(b.flash ? '#fff' : '#6f7a8c');
    roundRect(-U * 0.42, -U * 0.7, U * 0.84, U * 1.4, U * 0.2);
    ctx.fill();
    ctx.strokeStyle = '#3a4152';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PAL.trim;
    ctx.beginPath();
    ctx.arc(0, 0, U * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    /* 头 */
    paint(b.flash ? '#fff' : '#d8d0b6');
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.16, U * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,110,80,0.95)';
    ctx.fillRect(cx - U * 0.22, cy - h * 1.2, U * 0.44, U * 0.09);
    ctx.restore();
    if (e.state === 'windup') drawChargeAura(cx, cy, U, e.stateT / Math.max(0.05, enemiesMod.TYPES.brute.slamWarn));
  }

  function summonerDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U, h = b.h * (0.5 + 0.5 * b.k);
    shadow(cx, cy, iso.rxOf(e.r), iso.ryOf(e.r), 0.3 * b.k);
    ctx.save();
    ctx.globalAlpha = 0.75 + 0.25 * b.k;
    /* 长袍 */
    var grd = ctx.createLinearGradient(cx, cy - h * 1.2, cx, cy);
    grd.addColorStop(0, b.flash ? '#fff' : '#5fa9c4');
    grd.addColorStop(1, b.flash ? '#ddd' : '#1e3a49');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.85, cy + U * 0.05);
    ctx.quadraticCurveTo(cx - U * 0.5, cy - h * 0.9, cx, cy - h * 1.12);
    ctx.quadraticCurveTo(cx + U * 0.5, cy - h * 0.9, cx + U * 0.85, cy + U * 0.05);
    ctx.closePath();
    ctx.fill();
    /* 兜帽 */
    paint(b.flash ? '#fff' : '#0f2430');
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.08, U * 0.36, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PAL.cyan;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.02, U * 0.12, 0, Math.PI * 2);
    ctx.fill();
    /* 环绕符文 */
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = PAL.cyan;
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 3; i++) {
      var aa = r.t * 1.6 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aa) * U * 0.95, cy - h * 0.75 + Math.sin(aa) * U * 0.35, U * 0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (e.state === 'cast') drawChargeAura(cx, cy, U, e.stateT / 0.55);
  }

  function bossDraw(e) {
    var b = enemyBody(e);
    var cx = b.cx, cy = b.cy, U = b.U * 1.25, h = b.h;
    var isGeneral = e.type === 'bossZhang';
    shadow(cx, cy, iso.rxOf(e.r * 1.1), iso.ryOf(e.r * 1.1), 0.42);
    ctx.save();
    /* 气场 */
    ctx.globalAlpha = 0.28 + 0.1 * Math.sin(r.t * 3);
    var ag = ctx.createRadialGradient(cx, cy - h * 0.6, 2, cx, cy - h * 0.6, U * 3.2);
    ag.addColorStop(0, isGeneral ? 'rgba(242,193,78,0.8)' : 'rgba(154,106,232,0.85)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.6, U * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    /* 盔翎与巾垂布最先画：压在披风后面才像从盔里伸出来，而不是糊在胸前 */
    var crownY = cy - h * 1.08;
    if (isGeneral) {
      ctx.fillStyle = 'rgba(226,234,247,0.8)';
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        ctx.beginPath();
        ctx.moveTo(cx + sgn * U * 0.24, crownY - U * 0.06);
        ctx.quadraticCurveTo(cx + sgn * U * 0.86, crownY - U * 1.18, cx + sgn * U * 1.22, crownY - U * 0.46);
        ctx.quadraticCurveTo(cx + sgn * U * 0.78, crownY - U * 0.66, cx + sgn * U * 0.32, crownY + U * 0.1);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#b8933a';
      ctx.lineWidth = U * 0.1;
      ctx.beginPath();
      ctx.moveTo(cx - U * 0.32, crownY + U * 0.04);
      ctx.quadraticCurveTo(cx - U * 0.72, cy - h * 0.9, cx - U * 0.86, cy - h * 0.5);
      ctx.moveTo(cx + U * 0.32, crownY + U * 0.04);
      ctx.quadraticCurveTo(cx + U * 0.72, cy - h * 0.9, cx + U * 0.86, cy - h * 0.5);
      ctx.stroke();
    }

    /* 披风 */
    ctx.fillStyle = isGeneral ? '#8f2f2c' : '#3a2b52';
    ctx.beginPath();
    ctx.moveTo(cx - U * 1.1, cy + U * 0.1);
    ctx.quadraticCurveTo(cx - U * 1.5, cy - h * 0.9, cx, cy - h * 1.15);
    ctx.quadraticCurveTo(cx + U * 1.5, cy - h * 0.9, cx + U * 1.1, cy + U * 0.1);
    ctx.closePath();
    ctx.fill();
    /* 躯干 */
    var grd = ctx.createLinearGradient(cx, cy - h, cx, cy);
    grd.addColorStop(0, b.flash ? '#fff' : (isGeneral ? '#3f7a5e' : '#7a52c0'));
    grd.addColorStop(1, b.flash ? '#eee' : (isGeneral ? '#1f4234' : '#33205c'));
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(cx - U * 0.72, cy);
    ctx.lineTo(cx - U * 0.62, cy - h * 0.92);
    ctx.lineTo(cx + U * 0.62, cy - h * 0.92);
    ctx.lineTo(cx + U * 0.72, cy);
    ctx.closePath();
    ctx.fill();
    /* 肩甲 */
    ctx.fillStyle = PAL.trim;
    ctx.beginPath();
    ctx.ellipse(cx - U * 0.72, cy - h * 0.86, U * 0.34, U * 0.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + U * 0.72, cy - h * 0.86, U * 0.34, U * 0.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (isGeneral) {
      /* 张浚：护臂是铁片叠的，短而硬 */
      ctx.fillStyle = '#3a4257';
      ctx.beginPath();
      ctx.moveTo(cx - U * 0.7, cy - h * 0.8);
      ctx.lineTo(cx - U * 0.98, cy - h * 0.34);
      ctx.lineTo(cx - U * 0.6, cy - h * 0.3);
      ctx.closePath();
      ctx.moveTo(cx + U * 0.7, cy - h * 0.8);
      ctx.lineTo(cx + U * 0.98, cy - h * 0.34);
      ctx.lineTo(cx + U * 0.6, cy - h * 0.3);
      ctx.closePath();
      ctx.fill();
    } else {
      /* 卢让：道袍广袖垂到膝，比躯干亮一档才看得出是两只袖子 */
      ctx.fillStyle = '#6b57a8';
      ctx.beginPath();
      ctx.moveTo(cx - U * 0.6, cy - h * 0.86);
      ctx.quadraticCurveTo(cx - U * 1.42, cy - h * 0.52, cx - U * 1.02, cy - h * 0.06);
      ctx.lineTo(cx - U * 0.52, cy - h * 0.16);
      ctx.closePath();
      ctx.moveTo(cx + U * 0.6, cy - h * 0.86);
      ctx.quadraticCurveTo(cx + U * 1.42, cy - h * 0.52, cx + U * 1.02, cy - h * 0.06);
      ctx.lineTo(cx + U * 0.52, cy - h * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    /* 头与冠：张浚是凤翅铁盔，卢让是骷髅压顶。
     * 之前那个尖三角会被读成侏儒帽，主将的份量全丢了。 */
    ctx.fillStyle = isGeneral ? '#e6e0d2' : '#cbbfd4';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.06, U * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isGeneral ? '#c8a23c' : '#e8e2d4';
    ctx.beginPath();
    ctx.arc(cx, crownY, U * 0.42, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isGeneral ? PAL.gold : '#2a2438';
    ctx.fillRect(cx - U * 0.44, crownY - U * 0.04, U * 0.88, U * 0.13);
    if (isGeneral) {
      ctx.fillStyle = '#c9413a';
      ctx.beginPath();
      ctx.ellipse(cx, crownY - U * 0.44, U * 0.13, U * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    /* 武器：张浚持大刀，卢让持骨杖 */
    ctx.save();
    ctx.translate(cx + U * 0.8, cy - h * 0.75);
    var swing = e.state === 'windup' ? -0.9 * M.clamp(e.stateT / 0.5, 0, 1) : (e.state === 'charging' ? 0.7 : 0);
    ctx.rotate(swing + b.ang * 0.2);
    ctx.strokeStyle = isGeneral ? '#b9c2d0' : '#2a2438';
    ctx.lineWidth = U * 0.14;
    ctx.beginPath();
    ctx.moveTo(-U * 0.2, U * 1.1);
    ctx.lineTo(U * 0.1, -U * 1.6);
    ctx.stroke();
    if (isGeneral) {
      ctx.fillStyle = '#dfe7f2';
      ctx.beginPath();
      ctx.moveTo(U * 0.1, -U * 1.6);
      ctx.lineTo(U * 0.62, -U * 1.32);
      ctx.lineTo(U * 0.12, -U * 1.1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = PAL.gold;
      ctx.beginPath();
      ctx.arc(U * 0.1, -U * 1.72, U * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    if (e.state === 'windup') drawChargeAura(cx, cy, U * 1.1, e.stateT / 0.8);
  }

  function drawStun(cx, cy, U) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,225,120,0.85)';
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 3; i++) {
      var a = r.t * 4 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * U * 0.5, cy + Math.sin(a) * U * 0.22, U * 0.09, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawChargeAura(cx, cy, U, k) {
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.45 * M.clamp(k, 0, 1);
    ctx.strokeStyle = '#ff9a6a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - U * 0.9, U * (1.5 - k * 0.7), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function shade(hex, amt) {
    var c = hex.replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var num = parseInt(c, 16);
    var rr = M.clamp(((num >> 16) & 255) + amt, 0, 255);
    var gg = M.clamp(((num >> 8) & 255) + amt, 0, 255);
    var bb = M.clamp((num & 255) + amt, 0, 255);
    return 'rgb(' + rr + ',' + gg + ',' + bb + ')';
  }

  /* billboard 立绘：脚底对齐世界点，宽度按图片比例推，朝向靠水平翻转。
   * 素材没就绪就返回 false，调用方继续画矢量 —— node 测试与无图环境走的就是这条。 */
  function billboard(key, cx, cy, h, opt) {
    opt = opt || {};
    var im = tex(key);
    if (!im || im.width < 2 || !(h > 0)) return false;
    /* turn：旋斩时把立绘横向压窄并在过半时翻面，一张图就能演出转身 */
    var turn = opt.turn === undefined ? 1 : opt.turn;
    var w = h * (im.width / im.height) * Math.max(0.14, Math.abs(turn));
    ctx.save();
    ctx.globalAlpha = opt.alpha === undefined ? 1 : opt.alpha;
    ctx.translate(cx, cy - (opt.rise || 0));
    if (opt.lean) ctx.rotate(opt.lean);
    if ((opt.flip ? 1 : -1) * turn < 0) ctx.scale(-1, 1);
    if (opt.squash) ctx.scale(1, opt.squash);
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.restore();
    if (opt.flash > 0.01) {
      /* 受击闪：立绘是带透明通道的矩形，不能像矢量那样整块刷白，
       * 用一团罩在轮廓上的柔光，边缘不会闪出方框 */
      var fy = cy - (opt.rise || 0) - h * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.6 * opt.flash;
      var fg = ctx.createRadialGradient(cx, fy, 1, cx, fy, w * 0.85);
      fg.addColorStop(0, 'rgba(255,252,244,0.9)');
      fg.addColorStop(0.55, 'rgba(255,236,214,0.32)');
      fg.addColorStop(1, 'rgba(255,236,214,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(cx - w, fy - h * 0.75, w * 2, h * 1.5);
      ctx.restore();
    }
    return true;
  }

  var UNIT_KEY = {
    corpse: 'unit_corpse', runner: 'unit_runner', thrower: 'unit_thrower',
    wraith: 'unit_wraith', brute: 'unit_brute', summoner: 'unit_summoner',
    bossZhang: 'unit_bossZhang', bossLu: 'unit_bossLu'
  };

  /* 骨架图集的清单键是 rig_<type>，立绘是 unit_<type>，两套前缀不能互推：
   * 早先用 'rig_' + UNIT_KEY[type] 拼出来的是 rig_unit_corpse，永远取不到，
   * 于是敌人一直走单张立绘，怪物骨架等于没接上。 */
  var RIG_KEY = {
    corpse: 'rig_corpse', runner: 'rig_runner', thrower: 'rig_thrower',
    wraith: 'rig_wraith', brute: 'rig_brute', summoner: 'rig_summoner',
    bossZhang: 'rig_bossZhang', bossLu: 'rig_bossLu'
  };

  /* 亡灵立绘路径：出怪口升起 + 呼吸起伏 + 起手后仰/突进前倾，
   * 浮空单位离地并缩小贴地投影。画不出来就交回矢量画法。 */
  /* 状态机 → 骨架相位：每个状态都按它自己的持续时间归一化，
   * 不然同一套姿态在 0.22 秒的疾尸起手和 0.75 秒的骨卫重踏上会走成两截。 */
  /* 主将的每一招配一个姿势：玩家从剪影就该读出这一下是砸下来、扫过来还是举杖引雷。
   * 招式名在 e.pending 里（enemies.js 起手时就写好了），预警时长取招式自己的 warn，
   * 不能用 cfg.windup——主将没有 windup，取默认 0.5 的话 0.85s 的雷暴只做到三分之二就定住。 */
  var BOSS_POSE = {
    bolt: 'bossThrust', javelin: 'bossThrust',
    summon: 'bossRaise', fan: 'bossRaise', storm: 'bossRaise',
    slam: 'bossStomp', ring: 'bossStomp',
    sweep: 'bossSweep',
    coffin: 'bossRaise',
    charge: 'bossCock'
  };

  /* 走位判定不能看 e.vx/vy：enemies.js 的 moveToward 是直接改 x/y 的，
   * vx/vy 只有被击退时才写。只看 vx 的话，亡灵全程是"站着呼吸、整具身子平移过来"，
   * 腿一步都不迈——主将尤其明显，它冷却间隙一直在压上。
   * 位移差在渲染层自己记，写在 _lx/_ly/_msp 上，模拟侧从不读这三个字段。 */
  function sampleMotion(e, dt) {
    var px = e._lx, py = e._ly;
    e._lx = e.x; e._ly = e.y;
    if (px === undefined) { e._msp = 0; return; }
    var dx = e.x - px, dy = e.y - py;
    var v = Math.sqrt(dx * dx + dy * dy) / Math.max(1e-4, dt || 1 / 60);
    e._msp = e._msp * 0.55 + v * 0.45;
  }

  function enemyPhase(e, cfg) {
    var st = e.state, p = 0;
    if (st === 'spawn') p = M.clamp(e.stateT / Math.max(0.05, e.spawnWarn || 0.55), 0, 1);
    else if (st === 'dead') {
      /* 主将的倒地单独走一条更慢的曲线，见 poseBossDie */
      if (e.boss) { st = 'bossDie'; p = M.clamp(e.stateT / 1.3, 0, 1); }
      else p = M.clamp(e.stateT / 0.5, 0, 1);
    }
    else if (e.boss && st === 'windup') {
      var mv = enemiesMod.BOSS_MOVES[e.pending];
      st = BOSS_POSE[e.pending] || 'windup';
      p = M.clamp(e.stateT / Math.max(0.05, mv ? mv.warn : 0.5), 0, 1);
    } else if (e.boss && st === 'charging') {
      st = 'bossCharge';
      p = M.clamp(e.stateT / 1.15, 0, 1);
    } else if (e.boss && st === 'stagger') {
      /* 读条被重击截断：主将趔趄、兵器压到地面，硬直时长取模拟侧的 staggerDur，
       * 画面和判定用同一条时长，才不会抖完了人还僵着。 */
      st = 'bossStagger';
      p = M.clamp(e.stateT / Math.max(0.2, e.staggerDur || 0.85), 0, 1);
    } else if (e.boss && st === 'recover') {
      /* 主将的收势沿用刚才那招，p 越过 1 之后由 rig 把姿势混回待机；
       * 走通用 poseRecover 会从"扑击收尾角"起跳，举杖打完那一下会硬闪一帧 */
      st = e.pending === 'charge' ? 'bossCharge' : (BOSS_POSE[e.pending] || 'recover');
      if (st !== 'recover') p = 1 + 0.6 * M.clamp(e.stateT / 0.6, 0, 1);
    } else if (st === 'windup') {
      var w = cfg.windup || cfg.slamWarn || 0.5;
      p = M.clamp(e.stateT / Math.max(0.05, w), 0, 1);
      if (cfg.slamWarn && !cfg.windup) st = 'slam';
    } else if (st === 'lunge') p = M.clamp(e.stateT / Math.max(0.05, cfg.lungeDur || 0.28), 0, 1);
    else if (st === 'recover') p = M.clamp(e.stateT / Math.max(0.05, cfg.recover || 0.5), 0, 1);
    else if (st === 'cast') p = M.clamp(e.stateT / 0.55, 0, 1);
    else if (st === 'charging') { st = 'slam'; p = M.clamp(e.stateT / 1.15, 0, 1); }
    else if (e.flying) st = 'float';
    else st = ((e._msp || 0) > 0.35 || (e.vx * e.vx + e.vy * e.vy) > 0.05) ? 'walk' : 'idle';
    return { state: st, p: p };
  }

  /* ---------- 姿态补间与二阶随动 ----------
   * 骨架每个状态的角度各自从零算，切换那一帧整副骨骼重算：腿迈到最大步幅时出刀，
   * 会先弹回中立位再扑出去。这里在渲染层记住"上一帧真正画出去的角度"，
   * 状态变化后的 0.1 秒里把它逐骨混回新姿态。
   * 窗口只有 0.1 秒，旧姿态按冻结处理就够——主将收势那种 0.6 秒的长过渡才需要
   * 让旧招式自己走完，见 rig.js 的 settleToIdle。
   * 缓存按 e.id 存在渲染层自己的表里，模拟实体一个字段都不写。 */
  var POSE_BLEND = 0.1;
  var poseMemo = {};
  var poseMemoN = 0;
  var poseDt = 1 / 60;

  /* 一阶低通和瞬时值的差就是滞后量。姿态说"枪要去这儿"，低通说"枪有质量，晚一点到"：
   * 收招时枪杆不再瞬间定死，会多拖小半拍再回来。武器和披风都跟手臂/躯干同向，
   * 所以"落后"就是取小的那一侧，直接加差值即可。 */
  function lagOf(m, key, target, rate) {
    var prev = m[key];
    if (prev === undefined) { m[key] = target; return 0; }
    prev += (target - prev) * (1 - Math.exp(-poseDt * rate));
    m[key] = prev;
    return prev - target;
  }

  function poseOf(id, ph, opt) {
    var to = RIG.pose(ph.state, ph.p, opt);
    var m = poseMemo[id];
    if (!m) {
      /* 极限模式一波一个 id，缓存不能只增不减 */
      if (poseMemoN > 160) { poseMemo = {}; poseMemoN = 0; }
      m = poseMemo[id] = { state: ph.state, bones: to };
      poseMemoN++;
      return to;
    }
    if (m.state !== ph.state) { m.from = m.bones; m.blend = POSE_BLEND; m.state = ph.state; }
    if (m.blend > 0) {
      m.blend -= poseDt;
      var q = M.clamp(1 - m.blend / POSE_BLEND, 0, 1);
      to = RIG.mix(m.from, to, q * q * (3 - 2 * q));
    }
    /* 旋斩时枪在公转，公转角是累计量，不该再叠一层滞后 */
    if (!to.orbit) to.weapon += lagOf(m, 'wLag', to.armF, 21) * 0.5;
    to.cape += lagOf(m, 'cLag', to.torso + to.lean, 11) * 0.5;
    m.bones = to;
    return to;
  }

  /* 骨架单位：零件图集就绪就按关节拼人。缺图集退回单张立绘，
   * 立绘也缺就退回矢量——三条路都不碰判定，也不碰模拟。 */
  /* 每种亡灵一层自己的背光色，色相同时兼作类型识别：
   * 跑者青、投者苔绿、骨卫铜、怨灵蓝、招魂者绯、尸将金、真人紫。
   * 亮色地面 + 亮色赛璐璐立绘，不打光的话小人糊在砖上，扑到跟前才分得出敌我。 */
  var UNIT_LIGHT = {
    corpse: '#93a4bb', runner: '#5fd0c8', thrower: '#9ad86a', brute: '#e0913f',
    wraith: '#7fb0ff', summoner: '#e05f8a', bossZhang: '#ffd27a', bossLu: '#b98cf0'
  };

  function unitBacklight(cx, cy, h, key, k) {
    var col = UNIT_LIGHT[key] || '#93a4bb';
    var rad = h * 0.62;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3 * k;
    var gr = ctx.createRadialGradient(cx, cy - h * 0.42, rad * 0.12, cx, cy - h * 0.42, rad);
    gr.addColorStop(0, rgbaOf(col, 0.5));
    gr.addColorStop(0.55, rgbaOf(col, 0.16));
    gr.addColorStop(1, rgbaOf(col, 0));
    ctx.fillStyle = gr;
    ctx.fillRect(cx - rad, cy - h * 0.42 - rad, rad * 2, rad * 2);
    ctx.restore();
  }

  function drawEnemyRig(e, b) {
    var atlas = tex(RIG_KEY[e.type]);
    if (!atlas) return false;
    var cfg = enemiesMod.TYPES[e.type] || {};
    var ph = enemyPhase(e, cfg);
    var fly = !!e.flying;
    var h = b.h * (0.45 + 0.55 * b.k);
    var rise = fly ? b.U * (0.55 + 0.12 * Math.sin(e.animT * 2.1)) : 0;
    var flash = e.hitFlash > 0 ? M.clamp(e.hitFlash / 0.12, 0, 1) : 0;
    shadow(b.cx, b.cy, iso.rxOf(e.r) * (fly ? 0.72 : 1), iso.ryOf(e.r) * (fly ? 0.72 : 1),
      (fly ? 0.2 : 0.34) * b.k);
    /* 主将进入下一阶段后背光抬起来：血条在屏幕底下，玩家看场面时需要一眼看出
     * "这已经不是我刚才打的那个了"，而不是靠地上多出来的圈。 */
    unitBacklight(b.cx, b.cy, h, e.type, b.k * (e.boss ? 1 + (e.phase || 0) * 0.55 : 1));
    /* 步频按体型分档：主将一身甲，倒腿和疾尸一个频率就成小跑了 */
    /* 主将倒地用的是渲染侧快照（见 case 'kill'），没有 id，共用一个缓存槽 */
    var bones = poseOf(e.id || 'ghost', ph, {
      t: e.animT, cadence: e.boss ? 0.85 : (e.ai === 'runner' ? 2.7 : e.elite ? 1.1 : 1.5),
      hurt: flash, kind: e.type
    });
    /* 亡灵从四面八方扑过来，朝向必须跟着走：只会左右翻面的话，
     * 从屏幕上方冲下来的兵看着像在倒退。 */
    var fc = RIG.facing(b.ang);
    RIG.draw({
      ctx: ctx, atlas: atlas, cx: b.cx, cy: b.cy - rise, h: h,
      turn: fc.turn, flip: fc.flip, back: fc.back, b: bones,
      alpha: (0.4 + 0.6 * b.k) * (fly ? 0.94 : 1) * fadeOf(e) * bossOcclusion(e)
    });
    unitFlash(b.cx, b.cy - rise - h * 0.5, h * 0.5, flash);
    return true;
  }

  /* 受击闪：骨架是散件拼的，没法整体刷白。
   * 之前是一团接近纯白的径向渐变盖在胸口，镜头拉近后每次挨打都在脑门上
   * 糊一团棉花——脸和枪都看不见，比不闪还糟。改成 lighter 叠加的暖光晕：
   * 只把零件提亮，不覆盖零件，闪完该有的朝向还得一眼读得出来。 */
  function unitFlash(cx, cy, rad, k) {
    if (k <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * k;
    var fg = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    fg.addColorStop(0, 'rgba(255,214,168,0.62)');
    fg.addColorStop(0.45, 'rgba(255,168,116,0.24)');
    fg.addColorStop(1, 'rgba(255,150,110,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.restore();
  }

  /* 单位绘制入口：骨架 → 单张立绘 → 矢量，逐级降级 */
  function drawEnemyBillboard(e) {
    var key = UNIT_KEY[e.type];
    if (!key) return false;
    var b = enemyBody(e);
    if (drawEnemyRig(e, b)) return true;
    if (!tex(key)) return false;
    var fly = !!e.flying;
    var rate = e.ai === 'runner' ? 8.2 : 3.4;
    var rise = fly ? b.U * (0.55 + 0.12 * Math.sin(e.animT * 2.1))
                   : Math.abs(Math.sin(e.animT * rate)) * b.U * 0.07;
    var lean = e.state === 'windup' ? -0.13 : (e.state === 'lunge' ? 0.17 : 0);
    var h = b.h * (0.45 + 0.55 * b.k);
    shadow(b.cx, b.cy, iso.rxOf(e.r) * (fly ? 0.72 : 1), iso.ryOf(e.r) * (fly ? 0.72 : 1),
      (fly ? 0.2 : 0.34) * b.k);
    unitBacklight(b.cx, b.cy, h, e.type, b.k);
    return billboard(key, b.cx, b.cy, h, {
      flip: Math.cos(b.ang) < 0,
      rise: rise,
      lean: lean,
      alpha: (0.4 + 0.6 * b.k) * (fly ? 0.94 : 1) * fadeOf(e),
      flash: e.hitFlash > 0 ? M.clamp(e.hitFlash / 0.12, 0, 1) : 0
    });
  }

  /* 渲染侧替身专用的透明度系数，活着的实体恒为 1 */
  function fadeOf(e) { return e.fade === undefined ? 1 : e.fade; }

  /* 本帧的模拟状态：drawEnemy* 只拿到单位，遮挡判断需要玩家坐标 */
  var viewG = null;

  /* 主将的立绘比玩家高两倍多，贴身那一瞬间能把玩家整个盖住——刚铺好的红圈
   * 和"我站在哪儿"就都看不见了。挡住玩家的那几帧把主将压成半透明：
   * 宁可主将淡一点，也不能看不见自己。 */
  function bossOcclusion(e) {
    var p = viewG && viewG.player;
    if (!p || !e.boss || p.dead) return 1;
    if (M.dist(e.x, e.y, p.x, p.y) > 1.7) return 1;
    if (iso.wy(e.x, e.y) < iso.wy(p.x, p.y)) return 1;   /* 在玩家身后，本来就压不到 */
    return 0.52;
  }

  /* 顿帧镜头脉冲：hitStop 越大，战场朝主角方向撑得越开，随冻结衰减自然回落。
   * 地面和单位分两段套同一个变换——中间隔着 title/rules 两个提前 return，
   * 一次 save 会漏 restore；只要中心和倍率一致就是同一个镜头。 */
  function camPunch(g) {
    if (g.scene !== 'battle' || !g.player || !g.arena) return null;
    var pk = M.clamp((g.hitStop || 0) / 0.16, 0, 1);
    if (pk < 0.01) return null;
    return { pk: pk, cx: iso.wx(g.player.x, g.player.y), cy: iso.wy(g.player.x, g.player.y) };
  }

  function pushPunch(cp) {
    if (!cp) return;
    ctx.save();
    ctx.translate(cp.cx, cp.cy);
    ctx.scale(1 + 0.032 * cp.pk, 1 + 0.032 * cp.pk);
    ctx.translate(-cp.cx, -cp.cy);
  }

  function popPunch(cp) { if (cp) ctx.restore(); }

  var DRAWERS = {
    corpse: corpseDraw, runner: runnerDraw, thrower: throwerDraw,
    wraith: wraithDraw, brute: bruteDraw, summoner: summonerDraw,
    bossZhang: bossDraw, bossLu: bossDraw
  };

  /* 角色脚下的公共底层：瞬移残影 → 贴地投影 → 无敌/大招光环。
   * 立绘与矢量两条路都要画，抽出来免得两边各写一遍。 */
  function playerUnderlay(p, cx, cy, U) {
    if (p.blinkTrail) {
      var bt = p.blinkTrail;
      var k2 = 1 - bt.t / 0.4;
      var a0 = iso.w2s(bt.x0, bt.y0), a1 = iso.w2s(bt.x1, bt.y1);
      ctx.save();
      ctx.globalAlpha = 0.5 * k2;
      ctx.strokeStyle = PAL.violet;
      ctx.lineWidth = U * 0.9 * k2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y - U * 0.7);
      ctx.lineTo(a1.x, a1.y - U * 0.7);
      ctx.stroke();
      ctx.restore();
    }
    shadow(cx, cy, iso.rxOf(p.r * 1.15), iso.ryOf(p.r * 1.15), 0.36);
    if (p.invulnT > 0 && !p.dead) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.18 * Math.sin(r.t * 18);
      ctx.strokeStyle = PAL.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, iso.rxOf(p.r * 1.7), iso.ryOf(p.r * 1.7), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* 主角是三头身 Q 版档位；8 种亡灵沿用写实档，两套关节比例互不影响。 */
  var PLAYER_PROFILE = 'chibi';

  /* 主角的起停与收势是渲染侧的节拍：模拟侧只有"在走 / 没在走"，
   * 而走路从零速到 4.7 m/s 是一帧完成的，画面需要一段加速和一段刹车来演。
   * 位移差在渲染层自己记，绝不写回玩家对象。 */
  var pAnim = { px: 0, py: 0, sp: 0, burst: 0, brake: 0, exec: 0, deadT: 0, seen: false };
  var BURST_T = 0.18, BRAKE_T = 0.16, EXEC_T = 0.3;

  function samplePlayer(p) {
    if (!p) { pAnim.seen = false; return; }
    /* 死亡序列帧必须自己计时：模拟侧一旦 dead 就不再推 stateT，
     * 照 stateT 取格会永远停在第一格（人僵在低头那一刻，后面跪地扑倒全看不到）。
     * 这是渲染侧的节拍，一个字段都不写回玩家。 */
    pAnim.deadT = p.dead ? pAnim.deadT + poseDt : 0;
    if (!pAnim.seen) {
      pAnim.seen = true; pAnim.px = p.x; pAnim.py = p.y;
      pAnim.sp = 0; pAnim.burst = 0; pAnim.brake = 0; pAnim.exec = 0;
      return;
    }
    var dx = p.x - pAnim.px, dy = p.y - pAnim.py;
    pAnim.px = p.x; pAnim.py = p.y;
    var v = Math.sqrt(dx * dx + dy * dy) / Math.max(1e-4, poseDt);
    /* 翻滚 12.5、瞬移更远：超过这个数就不是"跑起来了"，是换了地方，别记成起步 */
    if (v > 20) { pAnim.sp = 0; return; }
    var prev = pAnim.sp;
    pAnim.sp = pAnim.sp * 0.6 + v * 0.4;
    if (prev < 0.6 && pAnim.sp > 2.6) pAnim.burst = BURST_T;
    else if (prev > 2.4 && pAnim.sp < 0.9) pAnim.brake = BRAKE_T;
    if (pAnim.burst > 0) pAnim.burst -= poseDt;
    if (pAnim.brake > 0) pAnim.brake -= poseDt;
    if (pAnim.exec > 0) pAnim.exec -= poseDt;
  }

  /* 李存孝的状态机 → 骨架相位。三段镗按 swingStep 选招，
   * 旋斩传的是累计角度不是进度，武器要连续公转、不能每圈归零。 */
  function playerPhase(p) {
    var st = p.state, ph = 0, opt = { t: p.animT, cadence: 2.4, profile: PLAYER_PROFILE };
    if (p.dead) { st = 'dead'; ph = M.clamp((p.stateT || 0) / 0.6, 0, 1); }
    else if (p.charging) { st = 'charging'; opt.charge = M.clamp(p.chargeRatio || 0, 0, 1); }
    else if (st === 'attack') {
      ph = M.clamp(p.swingT / Math.max(0.05, p.swing ? p.swing.dur : 0.34), 0, 1);
      opt.step = p.swingStep;
    } else if (st === 'charged') {
      opt.spin = (p.spinIndex + M.clamp(p.spinT / combatMod.CHARGED.spinDur, 0, 1)) * Math.PI * 2;
    } else if (st === 'roll') ph = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
    else if (st === 'blink') ph = M.clamp(p.stateT / 0.16, 0, 1);
    else if (st === 'ult') ph = M.clamp(p.stateT / combatMod.ULT.dur, 0, 1);
    else if (st === 'move') st = 'walk';
    if (st === 'walk') opt.cadence = walkCadence();
    /* 四段边界动作，优先级从"手上正在做的事"往下排 */
    if (pAnim.exec > 0 && (st === 'idle' || st === 'walk' || (st === 'attack' && ph > 0.72))) {
      st = 'exec'; ph = 1 - M.clamp(pAnim.exec / EXEC_T, 0, 1);
    } else if (pAnim.burst > 0 && st === 'walk') {
      st = 'burst'; ph = 1 - M.clamp(pAnim.burst / BURST_T, 0, 1);
    } else if (pAnim.brake > 0 && (st === 'idle' || st === 'walk')) {
      st = 'brake'; ph = 1 - M.clamp(pAnim.brake / BRAKE_T, 0, 1);
    } else if (st === 'idle' && p.chainT > 0) {
      /* 连招窗口内不回到呼吸待机，改站临战架势 */
      st = 'guard';
    }
    opt.hurt = p.hitFlash > 0 ? M.clamp(p.hitFlash / 0.12, 0, 1) : 0;
    return { state: st, p: ph, opt: opt };
  }

  /* ---------- 副将援护演出 ----------
   * 一秒的过场武将：冲入（前倾疾跑）→ 出招（沉腰挥扫）→ 撤场。
   * 剪影比例向主角看齐（三头身 Q 版），但配色和兵器按副将区分——
   * 周德威铁槊红缨 / 李克用鸦儿硬弓 / 李嗣源突阵长枪。 */
  /* 副将演出的矢量 Q 版面将：三头身、大头、铠甲、战裙、披风。
   * 只在 1 秒演出里出现，用得起逐帧重算——不做图集，免得再背上
   * 一整套"素材版本 → 帧号表"的对齐债。朝向靠整身镜像，不用两套素材。 */
  function drawAllyActor(g, a) {
    var ally = allyMod.allyAt(a.id);
    var cx = iso.wx(a.x, a.y), cy = iso.wy(a.x, a.y);
    var U = iso.tileH * iso.usk;
    var h = U * 1.60;
    var ang = screenAngle(a.face.x, a.face.y);
    var strikeK = M.clamp((a.t - ally.strikeAt + 0.14) / 0.28, 0, 1);
    var running = a.t < ally.strikeAt;
    var leaving = a.t > ally.strikeAt + 0.12;
    var dir = Math.cos(ang) >= 0 ? 1 : -1;
    var swing = (strikeK > 0 && strikeK < 1) ? Math.sin(strikeK * Math.PI) : 0;
    var bob = running ? Math.abs(Math.sin(a.t * 24)) * U * 0.09 : Math.sin(a.t * 5.2) * U * 0.018;
    var lean = (running ? 4 : 2) + swing * 7;
    var alpha = leaving
      ? 1 - M.clamp((a.t - (ally.strikeAt + 0.3)) / (ally.dur - ally.strikeAt - 0.3), 0, 1) * 0.72
      : 1;
    var armor = ally.color;
    var dark = shade(armor, -50);
    var deeper = shade(armor, -70);
    var trim = '#d9b558';
    var skin = '#f6e6c6';

    var baseY = cy - bob;
    var hipY = baseY - h * 0.30;
    var shY = baseY - h * 0.60;
    var headY = baseY - h * 0.775;
    var hr = h * 0.165;
    var lx = cx - dir * lean * h * 0.012;

    shadow(cx, cy, iso.rxOf(0.52), iso.ryOf(0.52), 0.30);

    ctx.save();
    ctx.globalAlpha = M.clamp(alpha, 0.3, 1);
    /* 镜像坐标：一律按"面朝方向为正"写，翻面只在这一句 */
    ctx.translate(cx, 0);
    ctx.scale(dir, 1);
    ctx.translate(-cx, 0);

    /* ---- 披风：从肩后甩出去，跑动时更高，出招时被带起来 ---- */
    var wind = (running ? Math.sin(a.t * 12) : 0) * h * 0.05;
    ctx.fillStyle = deeper;
    ctx.beginPath();
    ctx.moveTo(lx - h * 0.02, shY + h * 0.02);
    ctx.quadraticCurveTo(lx - h * (0.24 + swing * 0.12), shY + h * 0.10 + wind,
      lx - h * 0.31, hipY + h * 0.17);
    ctx.quadraticCurveTo(lx - h * 0.13, hipY + h * 0.21, lx - h * 0.01, hipY + h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shade(armor, -30);
    ctx.lineWidth = Math.max(1, U * 0.022);
    ctx.stroke();

    /* ---- 腿：疾跑交替，出招时前后马步；战靴是两块实心 ---- */
    var step = running ? Math.sin(a.t * 24) : swing * 0.5;
    var footF = h * 0.10;
    var lfx = lx - h * 0.05 + step * footF;
    var rfx = lx + h * 0.05 - step * footF;
    ctx.strokeStyle = '#2e3428';
    ctx.lineWidth = Math.max(2.5, U * 0.105);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - h * 0.045, hipY);
    ctx.lineTo(lfx, baseY - h * 0.05);
    ctx.moveTo(lx + h * 0.045, hipY);
    ctx.lineTo(rfx, baseY - h * 0.05);
    ctx.stroke();
    ctx.fillStyle = '#6b4c2c';
    ctx.beginPath();
    ctx.ellipse(lfx + h * 0.015, baseY - h * 0.028, h * 0.055, h * 0.032, 0, 0, Math.PI * 2);
    ctx.ellipse(rfx + h * 0.015, baseY - h * 0.028, h * 0.055, h * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();

    /* ---- 战裙：腰下四片甲，出招时随马步铺开 ---- */
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(lx - h * 0.105, hipY - h * 0.03);
    ctx.lineTo(lx + h * 0.105, hipY - h * 0.03);
    ctx.lineTo(lx + h * (0.135 + swing * 0.02), hipY + h * 0.135);
    ctx.lineTo(lx - h * (0.135 + swing * 0.02), hipY + h * 0.135);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = Math.max(1, U * 0.018);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx - h * 0.07, hipY - h * 0.02);
    ctx.lineTo(lx - h * 0.075, hipY + h * 0.12);
    ctx.moveTo(lx, hipY - h * 0.03);
    ctx.lineTo(lx, hipY + h * 0.13);
    ctx.moveTo(lx + h * 0.07, hipY - h * 0.02);
    ctx.lineTo(lx + h * 0.075, hipY + h * 0.12);
    ctx.stroke();

    /* ---- 躯干：收腰甲，胸口护心镜 ---- */
    ctx.fillStyle = armor;
    ctx.beginPath();
    ctx.moveTo(lx - h * 0.148, shY);
    ctx.lineTo(lx + h * 0.148, shY);
    ctx.lineTo(lx + h * 0.105, hipY + h * 0.01);
    ctx.lineTo(lx - h * 0.105, hipY + h * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = Math.max(1, U * 0.02);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx, shY + h * 0.02);
    ctx.lineTo(lx, hipY);
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(lx + h * 0.01, shY + h * 0.10, h * 0.042, 0, Math.PI * 2);
    ctx.fill();
    /* 腰带：金线一道，把胸甲和战裙断开，不然躯干读成一整块红梯形 */
    ctx.fillStyle = shade(armor, -28);
    ctx.fillRect(lx - h * 0.115, hipY - h * 0.055, h * 0.23, h * 0.05);
    ctx.fillStyle = trim;
    ctx.fillRect(lx - h * 0.115, hipY - h * 0.022, h * 0.23, h * 0.012);

    /* ---- 肩甲：两片外扩的护肩 ---- */
    ctx.fillStyle = dark;
    for (var pi = 0; pi < 2; pi++) {
      var px = lx + (pi ? 1 : -1) * h * 0.145;
      ctx.beginPath();
      ctx.ellipse(px, shY + h * 0.03, h * 0.078, h * 0.058, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.lineWidth = Math.max(1, U * 0.018);
      ctx.stroke();
    }

    /* ---- 兵器 + 持械手：出招时整条兵器从身后扫到身前 ---- */
    var handX = lx + h * (0.115 + swing * 0.085);
    var handY = shY + h * 0.275 - swing * h * 0.04;   /* 手在腰侧，长杆不压脖子 */
    /* 待机/疾跑时兵器扛在肩后（角度朝画面后上方），出招那一段才甩到身前——
     * 之前待机角度朝前上，长杆正好从脸上横过去。 */
    var wa = (running ? -2.08 : -2.44) + swing * 2.92;
    var wLen = h * 0.95;
    var tipX = handX + Math.cos(wa) * wLen * 0.60;
    var tipY = handY + Math.sin(wa) * wLen * 0.60;
    var buttX = handX - Math.cos(wa) * wLen * 0.40;
    var buttY = handY - Math.sin(wa) * wLen * 0.40;
    /* 手（先画，兵器压在上面） */
    ctx.strokeStyle = skin;
    ctx.lineWidth = Math.max(2, U * 0.075);
    ctx.beginPath();
    ctx.moveTo(lx + h * 0.10, shY + h * 0.08);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    /* 杆 */
    ctx.strokeStyle = '#6d5637';
    ctx.lineWidth = Math.max(2, U * 0.048);
    ctx.beginPath();
    ctx.moveTo(buttX, buttY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    if (ally.kind === 'stun') {
      /* 李克用：鸦儿硬弓——晋王善射（"一箭双雕"），怒号喝退敌军。
       * 出招横扫时弓臂压弯、弓弦后拉，把"威慑"读出来。 */
      var bowR = h * 0.20 + swing * h * 0.04;
      var bcX = handX + Math.cos(wa) * bowR * 0.9;
      var bcY = handY + Math.sin(wa) * bowR * 0.9;
      var a1 = wa + Math.PI / 2 + 1.05, a2 = wa + Math.PI / 2 - 1.05;
      ctx.strokeStyle = '#7a5b3a';
      ctx.lineWidth = Math.max(2, U * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(bcX, bcY, bowR, a1, a2);
      ctx.stroke();
      /* 弓弦：两端连线，出招时向手侧拉出弧度感 */
      var s1x = bcX + Math.cos(a1) * bowR, s1y = bcY + Math.sin(a1) * bowR;
      var s2x = bcX + Math.cos(a2) * bowR, s2y = bcY + Math.sin(a2) * bowR;
      ctx.strokeStyle = 'rgba(233,237,247,0.85)';
      ctx.lineWidth = Math.max(1, U * 0.02);
      ctx.beginPath();
      ctx.moveTo(s1x, s1y);
      ctx.quadraticCurveTo(handX, handY, s2x, s2y);
      ctx.stroke();
    } else {
      /* 枪尖 / 戟头：一枚三角锋 + 侧刃 */
      ctx.fillStyle = '#e3e7f2';
      ctx.beginPath();
      ctx.moveTo(tipX + Math.cos(wa) * h * 0.10, tipY + Math.sin(wa) * h * 0.10);
      ctx.lineTo(tipX + Math.cos(wa + 1.9) * h * 0.035, tipY + Math.sin(wa + 1.9) * h * 0.035);
      ctx.lineTo(tipX + Math.cos(wa - 1.9) * h * 0.035, tipY + Math.sin(wa - 1.9) * h * 0.035);
      ctx.closePath();
      ctx.fill();
      if (ally.kind === 'nuke') {
        /* 周德威铁槊：锋后一束红缨（原方天画戟的月牙侧刃随三国阵容移除） */
        ctx.strokeStyle = '#c4392c';
        ctx.lineWidth = Math.max(1.5, U * 0.03);
        ctx.lineCap = 'round';
        for (var ti = 0; ti < 3; ti++) {
          ctx.beginPath();
          ctx.moveTo(tipX - Math.cos(wa) * h * 0.10, tipY - Math.sin(wa) * h * 0.10);
          ctx.quadraticCurveTo(
            tipX - Math.cos(wa) * h * (0.16 + ti * 0.02) - Math.sin(wa) * (ti - 1) * h * 0.045,
            tipY - Math.sin(wa) * h * (0.16 + ti * 0.02) + Math.cos(wa) * (ti - 1) * h * 0.045,
            tipX - Math.cos(wa) * h * (0.24 + ti * 0.015) - Math.sin(wa) * (ti - 1) * h * 0.075,
            tipY - Math.sin(wa) * h * (0.24 + ti * 0.015) + Math.cos(wa) * (ti - 1) * h * 0.075);
          ctx.stroke();
        }
      }
      /* 红缨 */
      ctx.fillStyle = '#c4392c';
      ctx.beginPath();
      ctx.arc(buttX + Math.cos(wa) * h * 0.32, buttY + Math.sin(wa) * h * 0.32, h * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }

    /* ---- 头：大头 + 束发 + 发冠；出招时随身体前压 ---- */
    var hx = lx + h * 0.012 + swing * h * 0.02;
    var hy = headY - swing * h * 0.012;
    /* 脖子 */
    ctx.fillStyle = skin;
    ctx.fillRect(hx - h * 0.028, hy + hr * 0.55, h * 0.056, h * 0.07);
    /* 头发底盘：整圆（之前是扇形填充，裁着中心一带连脸一起盖住了） */
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.05, hr * 1.00, 0, Math.PI * 2);
    ctx.fill();
    /* 脸：比头发小一圈，四周露出的那一圈就是鬓角与发际 */
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(hx + h * 0.004, hy + hr * 0.07, hr * 0.86, hr * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    /* 刘海：只压上半个额头，下半张脸留白给五官 */
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.ellipse(hx + h * 0.002, hy - hr * 0.10, hr * 0.88, hr * 0.50, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    /* 眼睛：两点，朝向一侧偏一点点，读得出在看哪 */
    ctx.fillStyle = '#1e1a14';
    ctx.beginPath();
    ctx.ellipse(hx + hr * 0.18, hy + hr * 0.14, hr * 0.072, hr * 0.115, 0, 0, Math.PI * 2);
    ctx.ellipse(hx + hr * 0.54, hy + hr * 0.14, hr * 0.062, hr * 0.105, 0, 0, Math.PI * 2);
    ctx.fill();
    /* 眉：短短两道，武将的凶相全靠它 */
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = Math.max(1.2, U * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx + hr * 0.06, hy + hr * 0.01);
    ctx.lineTo(hx + hr * 0.30, hy + hr * 0.03);
    ctx.moveTo(hx + hr * 0.44, hy + hr * 0.03);
    ctx.lineTo(hx + hr * 0.68, hy + hr * 0.01);
    ctx.stroke();
    /* 发髻 + 发冠 */
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.ellipse(hx - hr * 0.05, hy - hr * 1.12, hr * 0.30, hr * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(hx - hr * 0.32, hy - hr * 1.02, hr * 0.62, hr * 0.16);

    ctx.restore();

    /* ---- 出招斩击弧：贴在世界层，不参与镜像 ---- */
    if (swing > 0.05) {
      ctx.save();
      ctx.globalAlpha = M.clamp(alpha, 0, 1) * swing * 0.55;
      ctx.strokeStyle = ally.color;
      ctx.lineWidth = Math.max(3, U * 0.22);
      ctx.lineCap = 'round';
      var aa = ang + dir * (-0.9 + swing * 1.5);
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.52, h * 0.52, aa - 0.9, aa + 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- 李存孝 ---------- */
  function drawPlayer(g) {
    var p = g.player;
    if (!p) return;
    var cx = iso.wx(p.x, p.y), cy = iso.wy(p.x, p.y);
    var U = iso.tileH * iso.usk;
    /* 主角只比亡灵高一档：三头身的辨识度靠体型档位（头占四成），
     * 不是靠把 h 拉大——拉大了就成了一个站在战场上的巨人。 */
    var h = U * 1.66;
    var ang = screenAngle(p.face.x, p.face.y);
    var moving = (p.state === 'move');
    var stepF = moving ? Math.sin(p.animT * 11) : Math.sin(p.animT * 2.4) * 0.25;
    var bob = moving ? Math.abs(Math.sin(p.animT * 11)) * U * 0.12 : Math.sin(p.animT * 2.4) * U * 0.05;
    var lean = 0;
    var spearAng = ang * 0.35 - 0.5;
    var spin = 0;

    if (p.state === 'attack') {
      var k = M.clamp(p.swingT / p.swing.dur, 0, 1);
      lean = Math.sin(k * Math.PI) * 0.22;
      if (p.swingStep === 1) spearAng = ang * 0.4 - 0.05 + k * 0.1;   /* 突刺 */
      else spearAng = ang * 0.4 - 1.35 + k * (p.swingStep === 2 ? 2.7 : 2.2);
    } else if (p.state === 'charged') {
      spin = (p.spinIndex + M.clamp(p.spinT / combatMod.CHARGED.spinDur, 0, 1)) * Math.PI * 2;
      spearAng = spin;
    } else if (p.charging) {
      var cr = M.clamp(p.chargeRatio || 0, 0, 1);
      lean = -0.16 * cr;
      spearAng = ang * 0.35 - 0.5 - cr * 0.9;
    } else if (p.state === 'ult') {
      spearAng = ang * 0.35 - 0.5 - M.clamp(p.stateT / 0.35, 0, 1) * 1.6;
      lean = 0.18;
    }

    /* 出镗和大招优先播序列帧：一整段蹬地转腰挥扫、沉腰仰身举戟是画在一张图里的，
     * 骨骼凑不出这种全身协同；其余状态照旧走骨架。 */
    var ac = animClipOf(p);
    /* 位置插值要连续的进度，不是量化后的帧号（见 drawAnimClip 的说明） */
    if (ac) ac.k = clipProgress(p);
    /* 翻滚那套 12 格从头到尾只有蹲和跪，没有"翻过去"这一下；单纯播帧人是在原地
     * 越来越矮。用整图绕重心转一圈 + 一条腾空抛物线补出翻滚本身，
     * 素材负责"团身"，变换负责"滚过去"。 */
    var clipTf = null;
    if (ac && p.state === 'roll') {
      var kroll = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
      clipTf = {
        rot: -Math.PI * 2 * kroll,
        pivot: 0.5,
        lift: Math.sin(Math.PI * kroll) * U * 0.5,
        rigid: 1
      };
    } else if (ac && p.state === 'charged') {
      /* 旋斩那套 12 格是同一个举戟姿势的微动，没有转身。绕竖直轴转这东西在 2D 里
       * 只能靠水平缩放：cos 从 1 走到 -1，人先是转窄、再镜像成背面、再转回来。
       * 素材负责"举戟"，缩放负责"转过去"，两者叠起来才是一圈。 */
      var spk = (p.spinIndex + M.clamp(p.spinT / combatMod.CHARGED.spinDur, 0, 1)) % 1;
      clipTf = { sx: Math.cos(spk * Math.PI * 2) };
    } else if (ac && p.charging) {
      /* 蓄力现在是待机帧 + 变换：越蓄越沉、越蓄越抖，靠这三样读"力量在攒" */
      var cra = M.clamp(p.chargeRatio || 0, 0, 1);
      /* skew 取正：它作用在 flip 之后，此时 +y 一侧（画面下方）是脚，
       * 负 y 一侧是上身，正系数把上身推向"面朝的方向"。取负会变成后仰。 */
      clipTf = {
        skew: 0.12 + 0.24 * cra,
        squash: 1 - 0.12 * cra,
        lift: -cra * 5,
        jitter: Math.sin((p.animT || 0) * 46) * 2.6 * cra
      };
    }
    var underDone = false;
    if (ac) {
      playerUnderlay(p, cx, cy, U);
      underDone = true;
      var flash = p.hitFlash > 0 ? M.clamp(p.hitFlash / 0.12, 0, 1) : 0;
      if (drawAnimClip(ac, cx, cy, Math.cos(ang) * ac.A.flipCos > 0, (p.dead ? 0.7 : 1), clipTf)) {
        if (flash) unitFlash(cx, cy - h * 0.5, h * 0.5, flash);
        /* 序列帧画成就直接收工。以前这里留过一个"收尾 0.12s 溶解到骨骼"的过渡——
         * 那是只有攻击有图集、走路待机靠骨骼时代的接缝；现在全状态都有专属图集，
         * 骨骼只在收尾冒出来，还会把写实骨架叠在大头 Q 版上，看着像多了一个
         * 半透明的人。彻底退场，一格都不给骨骼露。 */
        return;
      }
    }

    /* 零件图集就绪就走骨架：枪法、翻滚、旋斩都由关节角驱动，
     * 不再靠一张立绘压扁翻转凑动作。主角是三头身档位。 */
    var rigAlpha = 1;   /* 溶解过渡已撤（见上），骨骼路径永远全量 */
    var rigIm = tex('rig_xiahou');
    if (rigIm) {
      var ph = playerPhase(p);
      var rp = 1;
      if (ph.state === 'blink') rp = 0.62;
      if (p.dead) rp = 0.7;
      if (!underDone) playerUnderlay(p, cx, cy, U);
      var rise = (p.state === 'move' || p.state === 'idle') ? bob : 0;
      /* 屏幕朝向角：面对/背对镜头最宽，朝屏幕左右时压成侧影；左右只差一个翻面。
       * 头例外——三头身的头太大，压扁会把脸投歪，有板块就按朝向取画好的那一张。 */
      var yaw = ang;
      var fc = RIG.facing(ang);
      if (ph.state === 'charged') {
        /* 旋斩一路转过去，身体跟着做完整的 360° 投影，
         * 枪已经在公转，身子只按档位 turnMin 收着，不会缩成一条线。 */
        yaw = ph.opt.spin;
        fc = RIG.facing(yaw);
      }
      var headIm = tex('head_xiahou');
      RIG.draw({
        ctx: ctx, atlas: rigIm, heads: headIm, headSlot: headIm ? RIG.headBucket(yaw) : null,
        profile: PLAYER_PROFILE,
        cx: cx, cy: cy - rise, h: h,
        turn: fc.turn, flip: fc.flip, back: fc.back, b: poseOf('player', ph, ph.opt),
        alpha: rp * rigAlpha
      });
      unitFlash(cx, cy - rise - h * 0.52, h * 0.52, ph.opt.hurt);
      return;
    }

    /* 立绘就绪就走 billboard：残影/投影/光环照旧，姿态用压扁、翻转和倾斜凑 */
    if (tex('unit_xiahou')) {
      var pa = 1;
      if (p.state === 'blink') pa = 0.6;
      if (p.dead) pa = 0.7;
      if (!underDone) playerUnderlay(p, cx, cy, U);
      var turn = 1, squash = 1, rot = lean * 0.45, rise = bob;
      if (p.state === 'roll') {
        var rk2 = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
        squash = 0.5; rot = rk2 * Math.PI * 2 * 0.5; rise = U * 0.3;
      } else if (p.state === 'charged') {
        turn = Math.sin(spin);
      } else if (p.state === 'attack') {
        turn = 1;
      }
      billboard('unit_xiahou', cx, cy, h, {
        flip: Math.cos(ang) < 0, turn: turn, squash: squash, lean: rot,
        rise: rise, alpha: pa * rigAlpha,
        flash: p.hitFlash > 0 ? M.clamp(p.hitFlash / 0.12, 0, 1) : 0
      });
      return;
    }

    if (p.state === 'roll') {
      /* 翻滚：缩成甲球滚动 */
      var rk = M.clamp(p.stateT / combatMod.ROLL.dur, 0, 1);
      ctx.save();
      shadow(cx, cy, iso.rxOf(p.r * 1.1), iso.ryOf(p.r * 1.1), 0.3);
      ctx.translate(cx, cy - U * 0.55);
      ctx.rotate(rk * Math.PI * 2 * (rk < 1 ? 1 : 0));
      ctx.fillStyle = p.hitFlash > 0 ? '#fff' : PAL.iron;
      ctx.beginPath();
      ctx.arc(0, 0, U * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PAL.trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-U * 0.6, 0);
      ctx.lineTo(U * 0.6, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }

    var alpha = rigAlpha;
    if (p.state === 'blink') alpha = 0.55 * rigAlpha;
    if (p.dead) alpha = 0.7 * rigAlpha;

    if (!underDone) playerUnderlay(p, cx, cy, U);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy - bob);
    ctx.rotate(lean * 0.35);

    var flip = Math.cos(ang) < 0 ? -1 : 1;

    /* 披风 */
    var capeSway = Math.sin(p.animT * 6) * U * 0.16 + (moving ? U * 0.22 : 0);
    ctx.fillStyle = p.hitFlash > 0 ? '#ffd9d0' : PAL.cape;
    ctx.beginPath();
    ctx.moveTo(-U * 0.1 * flip, -h * 0.95);
    ctx.quadraticCurveTo(-U * (1.15 + 0.1) * flip - capeSway, -h * 0.55, -U * 0.85 * flip - capeSway, U * 0.05);
    ctx.quadraticCurveTo(-U * 0.2 * flip, -h * 0.25, U * 0.16 * flip, -h * 0.9);
    ctx.closePath();
    ctx.fill();

    /* 腿 */
    ctx.fillStyle = p.hitFlash > 0 ? '#fff' : '#2a3040';
    ctx.beginPath();
    ctx.moveTo(-U * 0.3, -h * 0.42);
    ctx.lineTo(-U * 0.36 + stepF * U * 0.3, 0);
    ctx.lineTo(-U * 0.06 + stepF * U * 0.3, 0);
    ctx.lineTo(-U * 0.02, -h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(U * 0.06, -h * 0.42);
    ctx.lineTo(U * 0.1 - stepF * U * 0.3, 0);
    ctx.lineTo(U * 0.4 - stepF * U * 0.3, 0);
    ctx.lineTo(U * 0.34, -h * 0.42);
    ctx.closePath();
    ctx.fill();

    /* 甲裙 */
    ctx.fillStyle = p.hitFlash > 0 ? '#fff' : PAL.iron;
    ctx.beginPath();
    ctx.moveTo(-U * 0.48, -h * 0.62);
    ctx.lineTo(U * 0.5, -h * 0.62);
    ctx.lineTo(U * 0.42, -h * 0.36);
    ctx.lineTo(-U * 0.42, -h * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (var pl = 0; pl < 4; pl++) {
      var pxx = -U * 0.42 + (pl / 3) * U * 0.84;
      ctx.beginPath();
      ctx.moveTo(pxx, -h * 0.62);
      ctx.lineTo(pxx * 0.86, -h * 0.36);
      ctx.stroke();
    }

    /* 胸甲 */
    var tg = ctx.createLinearGradient(-U * 0.5, -h * 1.02, U * 0.5, -h * 0.6);
    tg.addColorStop(0, p.hitFlash > 0 ? '#fff' : PAL.ironHi);
    tg.addColorStop(1, p.hitFlash > 0 ? '#eee' : PAL.iron);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-U * 0.46, -h * 0.62);
    ctx.quadraticCurveTo(-U * 0.6, -h * 0.95, -U * 0.34, -h * 1.04);
    ctx.lineTo(U * 0.34, -h * 1.04);
    ctx.quadraticCurveTo(U * 0.6, -h * 0.95, U * 0.46, -h * 0.62);
    ctx.closePath();
    ctx.fill();
    /* 胸前兽面纹 */
    ctx.fillStyle = PAL.trim;
    ctx.beginPath();
    ctx.arc(0, -h * 0.84, U * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-U * 0.4, -h * 0.72);
    ctx.lineTo(U * 0.4, -h * 0.72);
    ctx.stroke();

    /* 头：独眼 + 眼罩 + 束发 */
    ctx.fillStyle = p.hitFlash > 0 ? '#fff' : PAL.skin;
    ctx.beginPath();
    ctx.arc(U * 0.04 * flip, -h * 1.16, U * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1f2b';
    ctx.beginPath();
    ctx.arc(U * 0.04 * flip, -h * 1.2, U * 0.29, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    /* 眼罩斜带 */
    ctx.strokeStyle = '#20242f';
    ctx.lineWidth = U * 0.1;
    ctx.beginPath();
    ctx.moveTo(-U * 0.24, -h * 1.22);
    ctx.lineTo(U * 0.3, -h * 1.08);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(U * 0.18 * flip, -h * 1.15, U * 0.055, 0, Math.PI * 2);
    ctx.fill();

    /* 持枪手 + 长枪 */
    var handX = Math.cos(spearAng) * U * 0.55 * (p.state === 'charged' ? 0.2 : 1);
    var handY = -h * 0.8 + Math.sin(spearAng) * U * 0.4;
    ctx.strokeStyle = p.hitFlash > 0 ? '#fff' : PAL.ironHi;
    ctx.lineWidth = U * 0.16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(U * 0.2 * flip, -h * 0.92);
    ctx.lineTo(handX * flip, handY);
    ctx.stroke();

    ctx.save();
    ctx.translate(handX * flip, handY);
    ctx.rotate(spearAng + (p.state === 'charged' ? 0 : 0.05));
    var shaft = U * 2.05;
    var sg = ctx.createLinearGradient(-shaft * 0.35, 0, shaft * 0.7, 0);
    sg.addColorStop(0, '#4a3826');
    sg.addColorStop(1, '#6b5233');
    ctx.strokeStyle = sg;
    ctx.lineWidth = U * 0.13;
    ctx.beginPath();
    ctx.moveTo(-shaft * 0.35, 0);
    ctx.lineTo(shaft * 0.62, 0);
    ctx.stroke();
    /* 枪尖 */
    ctx.fillStyle = '#e8f0ff';
    ctx.beginPath();
    ctx.moveTo(shaft * 0.62, -U * 0.16);
    ctx.lineTo(shaft * 0.98, 0);
    ctx.lineTo(shaft * 0.62, U * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.trim;
    ctx.fillRect(shaft * 0.55, -U * 0.12, U * 0.1, U * 0.24);
    ctx.restore();

    ctx.restore();

    /* 蓄力环 */
    if (p.charging) {
      var crr = M.clamp(p.chargeRatio || 0, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.4 + 0.5 * crr;
      ctx.strokeStyle = crr >= 1 ? PAL.gold : PAL.violet;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, iso.rxOf(p.r * (2.2 - crr * 0.9)), iso.ryOf(p.r * (2.2 - crr * 0.9)), r.t * 2, 0, Math.PI * 2 * (0.15 + crr * 0.85));
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- 抛射物 / 特效 ---------- */
  function drawProjectiles(g, list) {
    for (var i = 0; i < g.projectiles.length; i++) {
      (function (pr) {
        var cx = iso.wx(pr.x, pr.y), cy = iso.wy(pr.x, pr.y) - iso.tileH * 0.75;
        var ang = screenAngle(pr.vx, pr.vy);
        list.push({ depth: iso.depth(pr.x, pr.y) + 0.2, draw: function () {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          if (pr.kind === 'bone') {
            ctx.rotate(r.t * 8);
            ctx.fillStyle = '#e9e2cd';
            ctx.beginPath();
            ctx.ellipse(0, 0, iso.tileH * 0.42, iso.tileH * 0.16, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (pr.kind === 'thunder') {
            ctx.fillStyle = 'rgba(255,225,120,0.95)';
            ctx.beginPath();
            ctx.moveTo(-iso.tileH * 0.4, 0);
            ctx.lineTo(iso.tileH * 0.2, -iso.tileH * 0.22);
            ctx.lineTo(iso.tileH * 0.05, 0);
            ctx.lineTo(iso.tileH * 0.5, iso.tileH * 0.18);
            ctx.closePath();
            ctx.fill();
          } else if (pr.kind === 'javelin') {
            ctx.strokeStyle = '#d9e4f5';
            ctx.lineWidth = iso.tileH * 0.16;
            ctx.beginPath();
            ctx.moveTo(-iso.tileH * 0.9, 0);
            ctx.lineTo(iso.tileH * 0.9, 0);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(iso.tileH * 0.9, 0);
            ctx.lineTo(iso.tileH * 0.5, -iso.tileH * 0.18);
            ctx.lineTo(iso.tileH * 0.5, iso.tileH * 0.18);
            ctx.closePath();
            ctx.fill();
          } else {
            var grd = ctx.createRadialGradient(0, 0, 1, 0, 0, iso.tileH * 0.6);
            grd.addColorStop(0, '#fff');
            grd.addColorStop(0.5, pr.kind === 'qi' ? 'rgba(232,87,79,0.9)' : 'rgba(127,216,255,0.9)');
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(0, 0, iso.tileH * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } });
      })(g.projectiles[i]);
    }
  }

  function drawArcs(g) {
    for (var i = 0; i < g.arcs.length; i++) {
      var ac = g.arcs[i];
      var k = ac.t / ac.life;
      var cx = iso.wx(ac.x, ac.y), cy = iso.wy(ac.x, ac.y) - iso.tileH * 0.85;
      var base = screenAngle(Math.cos(ac.angle), Math.sin(ac.angle));
      var rr = worldRpx(ac.range) * (0.85 + k * 0.25);
      /* 素材到位时先垫一层月牙贴图，再画矢量亮线：
       * 贴图给的是"头亮尾散"的刀光形状，亮线给的是横扫过场的锐利脊线，
       * 少了任何一层都只有一半——所以两层都画，缺图自动只剩亮线。 */
      if (ac.spr >= 0) {
        /* 月牙贴图里那道亮带是横穿贴图中心的，不是贴着贴图边缘的弧：
         * 中心钉在人物身上时，亮带正好从胸口横切过去，0.2 秒里把人糊成一块白光。
         * 出刀的那三段按 sprOff 沿刃向外推到刃圈半径；旋斩的漩涡贴图本来就贴着身转，不外推。 */
        var so = (ac.sprOff || 0) * rr;
        drawFxSprite(ac.spr, cx + Math.cos(base) * so, cy + Math.sin(base) * so,
          rr * 2.15, (1 - k) * 0.9, base + Math.PI * 0.5, 0.55);
      }
      ctx.save();
      /* 刃光是"细亮线 + 宽晕"两层，不是一条粗描边：
       * 单层 tileH*0.5 的实色描边在 0.2 秒里就是一块贴在空中的胶带，
       * 刀光该有的是一闪即过的亮脊。晕层压到很淡，只负责让亮线不显干。 */
      ctx.lineCap = 'round';
      ctx.strokeStyle = ac.color;
      ctx.lineWidth = Math.max(1, iso.tileH * 0.12 * (1 - k) * ac.width);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * 0.55, 0, base - ac.arc * 0.5 + k * ac.arc * 0.5, base + ac.arc * 0.5);
      ctx.globalAlpha = (1 - k) * 0.22;
      ctx.lineWidth *= 3.4;
      ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.lineWidth = Math.max(1, iso.tileH * 0.12 * (1 - k) * ac.width);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(g) {
    var hasTex = !!tex('fxParticle');
    for (var i = 0; i < g.particles.length; i++) {
      var p = g.particles[i];
      if (p.spr >= 0 && FX_GROUND[p.spr]) continue;   /* 贴地的交给 drawDecals，画在单位下面 */
      var k = M.clamp(p.life / p.maxLife, 0, 1);
      var cx = iso.wx(p.x, p.y), cy = iso.wy(p.x, p.y) - iso.hpx(p.z);
      if (cx < -20 || cx > r.W + 20 || cy < -20 || cy > r.H + 20) continue;
      /* 带槽位的粒子按米给尺寸，跟着镜头缩放，才不会在近镜头里糊成一片光斑 */
      if (p.spr >= 0) {
        /* 出生 pop：粒子诞生后 15% 生命周期里从 1.3 倍缩回 1 倍，
         * 混战里的火光/星屑才有"蹦出来"的爆发感；alpha 前段提亮、末端快灭。 */
        var age = 1 - k;
        var pop = 1 + 0.3 * Math.max(0, 1 - age / 0.15);
        var w = worldRpx(p.size) * (0.55 + 0.7 * age) * pop * (p.sx || 1);
        if (hasTex) {
          drawFxSprite(p.spr, cx, cy, w, Math.min(1, k * 1.35), (p.rot || 0) + p.spin, 1);
          continue;
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(cx, cy, M.clamp(w * 0.2, 1.2, 8), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      if (p.kind === 'wisp') {
        var grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.size * 2.6);
        grd.addColorStop(0, p.color);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(cx, cy, p.size * 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.translate(cx, cy);
        ctx.rotate(p.spin);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.2, p.size * 1.7, p.size * 0.45);
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* 地面贴花层：震地焦痕、扬尘残迹。排在单位之前，才不会糊在角色脸上。 */
  function drawDecals(g) {
    var hasTex = !!tex('fxParticle');
    for (var i = 0; i < g.particles.length; i++) {
      var p = g.particles[i];
      if (!(p.spr >= 0) || !FX_GROUND[p.spr]) continue;
      var k = M.clamp(p.life / p.maxLife, 0, 1);
      var cx = iso.wx(p.x, p.y), cy = iso.wy(p.x, p.y);
      if (cx < -60 || cx > r.W + 60 || cy < -60 || cy > r.H + 60) continue;
      var w = worldRpx(p.size) * (1 + (1 - k) * 0.35);
      if (hasTex) { drawFxSprite(p.spr, cx, cy, w, k * 0.8, (p.rot || 0) + p.spin, 0.5); continue; }
      ctx.save();
      ctx.globalAlpha = k * 0.3;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.4, w * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* under 为真只画标了 under 的环（大招那种把主角罩住的大圈），为假画其余的。 */
  function drawRings(g, under) {
    for (var i = 0; i < g.rings.length; i++) {
      var rg = g.rings[i];
      if ((rg.under ? 1 : 0) !== (under ? 1 : 0)) continue;
      var k = rg.t / rg.life;
      var cx = iso.wx(rg.x, rg.y), cy = iso.wy(rg.x, rg.y);
      var rad = worldRpx(rg.r0 + (rg.r1 - rg.r0) * k);
      /* 贴图环垫在矢量描边下面：描边负责"边界读得清"，贴图负责"这一圈有厚度"。 */
      if (rg.spr >= 0) drawFxSprite(rg.spr, cx, cy, rad * 2.1, (1 - k) * 0.8, rg.spin * (1 - k), 0.5);
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.width * (1 - k * 0.6);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad, rad * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTexts(g) {
    for (var i = 0; i < g.texts.length; i++) {
      var tx = g.texts[i];
      var k = tx.life / tx.maxLife;
      var cx = iso.wx(tx.x, tx.y), cy = iso.wy(tx.x, tx.y) - iso.hpx(tx.z);
      text(tx.text, cx, cy, tx.size * (0.75 + k * 0.35), tx.color, 'center', {
        alpha: M.clamp(k * 1.6, 0, 1), stroke: 'rgba(0,0,0,0.65)', strokeWidth: 2.5
      });
    }
  }

  /* ---------- 事件 → 视觉 ---------- */
  /* 注意：特效随机数一律用 Math.random，不能消耗 g.rand，
   * 否则掉落/出怪的随机序列会被打乱，难度回归测试就失去意义。 */
  var marks = [];

  /* 主将的尸身。killEnemy 当场把 alive 置 false，模拟层下一帧就把实体摘走，
   * poseBossDie 没有载体，斩杀就变成"凭空消失 + 一把纸屑"。
   * 这里存一份只用于绘制的替身：不进 g.enemies、不读任何模拟状态，
   * 所以难度回归的数值一位都不动。 */
  var deathBodies = [];
  var BOSS_GHOST_LIFE = 1.95;

  function stageDeathBodies(dt, list) {
    for (var i = deathBodies.length - 1; i >= 0; i--) {
      var gh = deathBodies[i];
      gh.e.stateT += dt;
      gh.e.animT += dt;
      if (gh.e.stateT > BOSS_GHOST_LIFE) { deathBodies.splice(i, 1); continue; }
      gh.e.fade = M.clamp(1 - (gh.e.stateT - 1.3) / 0.65, 0, 1);
      if (!list) continue;
      (function (body) {
        list.push({ depth: iso.depth(body.x, body.y) + 0.2, draw: function () { drawEnemyBillboard(body); } });
      })(gh.e);
    }
  }


  function rr(a, b) { return a + Math.random() * (b - a); }

  /* opt.spr 给槽位（单个或数组，数组就随机取一张），此时尺寸按米算，
   * 缺素材就自动掉回原来那套点/碎片矢量画法。
   * opt.sprMix（默认 0.6）控制多大比例走贴图：剩下的仍然画矢量碎片，
   * 一片里既有碎骨又有火星，比全部换成贴图光点更有层次。 */
  function burst(g, x, y, n, opt) {
    var spr = opt.spr;
    var list = (spr === undefined || spr === null) ? null
      : (typeof spr === 'number' ? [spr] : spr);
    var mix = list === null ? 0 : (opt.sprMix === undefined ? 0.6 : opt.sprMix);
    for (var i = 0; i < n; i++) {
      var a = opt.angle === undefined ? rr(0, Math.PI * 2) : opt.angle + rr(-opt.spread, opt.spread);
      var sp = rr(opt.speed * 0.35, opt.speed);
      var slot = list && Math.random() < mix ? list[(Math.random() * list.length) | 0] : -1;
      g.addParticle({
        x: x, y: y, z: opt.z || 0.5,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        vz: rr(opt.up * 0.3, opt.up),
        life: rr(opt.life * 0.6, opt.life),
        size: slot >= 0 ? rr(opt.sprSize * 0.62, opt.sprSize) : rr(opt.size * 0.55, opt.size),
        color: opt.colors[(Math.random() * opt.colors.length) | 0],
        kind: opt.kind || 'dot',
        spr: slot,
        rot: slot >= 0 ? rr(0, Math.PI * 2) : 0,
        spinV: (opt.kind === 'shard' || slot >= 0) ? rr(-6, 6) : 0,
        g: opt.grav === undefined ? 7.5 : opt.grav
      });
    }
  }

  /* 亡魂上升：一半走图集光团（按米给尺寸，跟镜头缩放），
   * 一半留矢量 wisp 渐变球——两种叠着才有"一缕一缕"的层次，全换成贴图会糊成一团。 */
  function soulRise(g, x, y, tint, n) {
    for (var i = 0; i < (n || 5); i++) {
      var useSpr = Math.random() < 0.55;
      g.addParticle({
        x: x + rr(-0.3, 0.3), y: y + rr(-0.3, 0.3), z: rr(0.2, 0.8),
        vx: rr(-0.5, 0.5), vy: rr(-0.5, 0.5), vz: rr(1.4, 2.8),
        life: rr(0.7, 1.2),
        size: useSpr ? rr(0.2, 0.34) : rr(2.5, 5),
        color: Math.random() < 0.4 ? '#eaf6ff' : tint, kind: 'wisp', g: -1.2,
        spr: useSpr ? FX.glow_jade : -1,
        rot: rr(0, 6.283), spinV: rr(-1.4, 1.4)
      });
    }
  }

  function typeTint(t) {
    var cfg = enemiesMod.TYPES[t];
    return (cfg && cfg.tint) || '#8fa0b5';
  }

  /* 环境氛围特效：走路扬尘（不走事件队列，按状态持续发）。
   * 玩家 move 时每 0.21s 在脚后跟一缕尘土贴花（FX_GROUND 层，画在单位下面），
   * 翻滚时频率加倍、块头加大——"贴着地滚动"要有土腥味。
   * 2026-12-10 扩槽新增的 dust_a/dust_b 就是给这儿的。 */
  var dustClock = 0;
  function ambientFx(g, dt) {
    dustClock += dt || 0;
    var p = g && g.player;
    if (!p || g.scene !== 'battle' || g.outcome) return;
    var rolling = p.state === 'roll';
    if (p.state !== 'move' && !rolling) return;
    var step = rolling ? 0.06 : 0.21;
    if (dustClock < step) return;
    dustClock = 0;
    g.addParticle({
      x: p.x - (p.face.x || 0) * 0.35 + rr(-0.12, 0.12),
      y: p.y - (p.face.y || 0) * 0.35 + rr(-0.12, 0.12),
      z: 0, life: rolling ? rr(0.6, 0.9) : rr(0.45, 0.7),
      size: rolling ? rr(0.55, 0.85) : rr(0.3, 0.5),
      spr: Math.random() < 0.5 ? FX.dust_a : FX.dust_b,
      rot: rr(0, 6.283), spinV: rr(-0.8, 0.8), color: '#8a7f6a'
    });
  }

  r.applyEvents = function (events, g) {    for (var i = 0; i < events.length; i++) {
      var ev = events[i], d = ev.data || {};
      switch (ev.type) {
        case 'pointMark':
          marks.push({ x: d.x, y: d.y, t: 0 });
          if (marks.length > 8) marks.shift();
          break;

        case 'swing': {
          var stepCol = ['#eaf6ff', '#cfe6ff', '#ffd9a0'][d.step] || '#eaf6ff';
          /* 三段各配一种月牙：横扫宽、回马枪细、撩挑上挑，
           * 光看刀光就知道现在是第几段，不用数伤害数字。 */
          var stepSpr = [FX.slash_wide, FX.slash_thin, FX.slash_cres][d.step] || FX.slash_wide;
          g.addArc({
            x: d.x, y: d.y, angle: Math.atan2(d.face.y, d.face.x), arc: d.arc,
            range: d.range, color: stepCol, life: 0.2, width: d.step === 2 ? 1.5 : 1,
            spr: stepSpr, sprOff: 0.8
          });
          burst(g, d.x + d.face.x * d.range * 0.6, d.y + d.face.y * d.range * 0.6, d.step === 2 ? 8 : 4,
            { colors: [stepCol, '#8fa4c8'], speed: 1.6, up: 1.4, life: 0.3, size: 2.4, z: 0.9,
              spr: [FX.spark_white, FX.spark_gold], sprSize: 0.3 });
          break;
        }

        case 'chargedStart':
          g.addRing({ x: d.x, y: d.y, r0: 0.4, r1: 3.2, life: 0.4, color: PAL.gold, width: 4, spr: FX.ring_soft });
          /* 起手的两股反向漩涡：蓄力这件事要"看得见地在转"，只有一圈光环是不够的 */
          g.addParticle({ x: d.x, y: d.y, z: 0.7, life: 0.42, size: 1.15, spr: FX.twirl_loops, rot: rr(0, 6.283), spinV: 5.5, color: PAL.gold, g: 0.6 });
          burst(g, d.x, d.y, 14, { colors: ['#ffe58a', '#ffb347'], speed: 2.4, up: 2.6, life: 0.5, size: 3, z: 0.6,
            spr: [FX.flame_core, FX.spark_gold], sprSize: 0.34 });
          break;

        case 'spin': {
          /* 刃痕是一段弓形而不是整圈：旋斩每转一度都发一次 spin，
           * 满圈事件叠下来就是糊住半个战场的淡黄圆盘，反而看不出在转。 */
          g.addArc({ x: d.x, y: d.y, angle: rr(0, 6.28), arc: 2.3, range: d.range * 0.9, color: '#ffefc4', life: 0.19, width: 1.05, spr: FX.twirl_spin });
          g.addRing({ x: d.x, y: d.y, r0: 0.6, r1: d.range * 0.88, life: 0.24, color: d.hit ? PAL.gold : 'rgba(255,224,158,0.42)', width: 2.2, spr: d.hit ? FX.ring_bold : -1 });
          burst(g, d.x, d.y, d.hit ? 7 : 3, { colors: ['#fff3cf', '#ffb347'], speed: 3.2, up: 2.2, life: 0.3, size: 2.4, kind: 'shard', z: 0.8,
            spr: [FX.spark_white, FX.spark_gold], sprSize: 0.3 });
          break;
        }

        case 'chargeReady':
          g.addRing({ x: d.x, y: d.y, r0: 2.4, r1: 0.6, life: 0.3, color: PAL.gold, width: 3, spr: FX.magic_star });
          break;

        case 'roll':
          burst(g, d.x, d.y, 10, { colors: ['#c9d4e8', '#7f8ba0'], speed: 1.8, up: 1.2, life: 0.4, size: 3.4, z: 0.2, grav: 3,
            spr: [FX.smoke_puff, FX.dirt_clod], sprSize: 0.42 });
          /* 翻滚起点压一块大尘贴花，混战里才读得出"他从这儿滚过去的" */
          g.addParticle({ x: d.x, y: d.y, z: 0, life: 0.7, size: 0.95,
            spr: FX.dust_c, rot: rr(0, 6.283), spinV: rr(-0.6, 0.6), color: '#8a7f6a' });
          break;

        case 'blink':
          g.addRing({ x: d.x1, y: d.y1, r0: 0.3, r1: 2.4, life: 0.35, color: PAL.violet, width: 4, spr: FX.ring_thin });
          burst(g, d.x0, d.y0, 12, { colors: ['#9b7bff', '#cfc3ff'], speed: 2.6, up: 1.6, life: 0.45, size: 3, z: 0.7,
            spr: [FX.trace_streak, FX.spark_violet], sprSize: 0.4 });
          burst(g, d.x1, d.y1, 12, { colors: ['#9b7bff', '#eaf6ff'], speed: 2.2, up: 2.2, life: 0.5, size: 3, z: 0.7,
            spr: [FX.spark_violet, FX.glow_soft], sprSize: 0.36 });
          if (d.killed > 0) g.addText('瞬杀 x' + d.killed, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2,
            { color: PAL.violet, size: 17, z: 1.4, life: 0.8 });
          break;

        case 'reap':
          soulRise(g, d.x, d.y, '#9fe8b0', 8);
          g.addRing({ x: d.x, y: d.y, r0: 0.2, r1: 1.6, life: 0.3, color: '#9fe8b0', width: 2, spr: FX.ring_thin });
          break;

        case 'blessHeal':
          g.addText('+' + d.amt, d.x, d.y, { color: '#8fe0a0', size: 12, z: 1.5, life: 0.7, vz: 1.1 });
          /* 治疗符：脚下亮一圈 + 翠绿符文/星屑往上飘——只有飘字的话，
             回血这件事在混战里根本看不见（2026-12-10 扩槽 symbol_heal/star_jade） */
          g.addRing({ x: d.x, y: d.y, r0: 0.2, r1: 1.5, life: 0.45, color: '#8fe0a0', width: 3, spr: FX.ring_soft });
          for (var bh = 0; bh < 8; bh++) {
            g.addParticle({ x: d.x + rr(-0.5, 0.5), y: d.y + rr(-0.5, 0.5), z: rr(0.1, 0.5),
              vx: rr(-0.3, 0.3), vy: rr(-0.3, 0.3), vz: rr(1.2, 2.4),
              life: rr(0.6, 1.0), size: rr(0.16, 0.3), kind: 'wisp', g: -0.8, color: '#8fe0a0',
              spr: bh % 3 === 0 ? FX.symbol_heal : FX.star_jade,
              rot: rr(0, 6.283), spinV: rr(-1.5, 1.5) });
          }
          break;

        case 'allyStart':
          g.addRing({ x: d.x, y: d.y, r0: 0.3, r1: 2.2, life: 0.4, color: d.color || PAL.cyan, width: 4, spr: FX.ring_thin });
          g.addText(d.name + '！', d.x, d.y, { color: d.color || '#fff', size: 18, z: 2.0, life: 1.0, vz: 1.3 });
          break;

        case 'allyStrike': {
          var ac2 = d.color || '#ffd166';
          if (d.kind === 'pierce') {
            /* 龙胆突刺：沿冲向一串递进的斩圈，扫到哪亮到哪 */
            for (var pz = 0; pz < 6; pz++) {
              var pk = (pz + 1) / 7;
              g.addRing({ x: d.x + (d.faceX || 1) * d.radius * pk, y: d.y + (d.faceY || 0) * d.radius * pk,
                r0: 0.15, r1: 1.1, life: 0.26, color: ac2, width: 3, spr: FX.ring_thin });
            }
            g.addRing({ x: d.x + (d.faceX || 1) * d.radius, y: d.y + (d.faceY || 0) * d.radius,
              r0: 0.3, r1: 2.6, life: 0.4, color: ac2, width: 6, spr: FX.ring_bold });
          } else {
            g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: (d.radius || 4) * 1.3, life: 0.5,
              color: ac2, width: 8, spr: FX.ring_bold, under: 1 });
          }
          burst(g, d.x, d.y, d.kind === 'nuke' ? 30 : 18, {
            colors: [ac2, '#fff3cf', '#ffffff'], speed: d.kind === 'nuke' ? 4 : 3, up: 3.5,
            life: 0.6, size: 3.6, kind: 'shard', z: 0.8,
            spr: [FX.spark_gold, FX.spark_white, FX.star_crit], sprSize: 0.4
          });
          if (d.hit > 0) g.addText('援护 x' + d.hit, d.x, d.y, { color: ac2, size: 16, z: 1.9, life: 0.9 });
          break;
        }

        case 'allyDone':
          soulRise(g, d.x, d.y, '#cfe0ff', 6);
          break;

        case 'blessPick': {
          var rarColor = blessingsMod.RAR_COLORS[d.rar] || blessingsMod.RAR_COLORS[0];
          g.addRing({ x: d.x, y: d.y, r0: 0.4, r1: 3.2, life: 0.5, color: rarColor, width: 5, spr: FX.ring_thin });
          g.addText('「' + d.name + '」', d.x, d.y, { color: rarColor, size: 18, z: 2.0, life: 1.3, vz: 1.2 });
          burst(g, d.x, d.y, 14, {
            colors: [rarColor, '#fff3cf', '#c9d4cf'], speed: 2.4, up: 3, life: 0.6, size: 3, kind: 'wisp', z: 0.6, grav: -1,
            spr: [FX.glow_soft, FX.spark_white], sprSize: 0.34
          });
          break;
        }

        case 'ultStart':
          g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: 7.5, life: 0.5, color: '#ffd166', width: 8, spr: FX.ring_bold, under: 1 });
          burst(g, d.x, d.y, 26, { colors: ['#ffd166', '#ff8a4a', '#fff3cf'], speed: 3.5, up: 4.5, life: 0.8, size: 4, z: 0.5,
            spr: [FX.flame_tall, FX.muzzle_jet, FX.flame_core], sprSize: 0.62 });
          break;

        case 'ultBoom':
          /* 闪白从 0.32 降到 0.2：大招这 0.82 秒里主角有整段举戟怒吼的序列帧可看，
           * 白幕再糊满屏的话，等于把唯一演动作的那几十帧遮掉了。 */
          g.flash = Math.max(g.flash || 0, 0.2);
          g.addRing({ x: d.x, y: d.y, r0: 1, r1: d.radius * 1.35, life: 0.55, color: '#fff0c0', width: 10, spr: FX.ring_bold, under: 1 });
          g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: d.radius, life: 0.4, color: PAL.red, width: 5, spr: FX.magic_burst, under: 1 });
          /* 大招在地面留一圈焦痕：啖睛之怒该有"这一片被犁过"的余迹，
           * 只有一闪而过的光环的话，砍完和没砍过看起来一样。 */
          for (var ub = 0; ub < 5; ub++) {
            var ua = rr(0, Math.PI * 2), ur = rr(0.2, 1) * (d.radius || 6.6);
            g.addParticle({ x: d.x + Math.cos(ua) * ur, y: d.y + Math.sin(ua) * ur, z: 0,
              life: rr(1.6, 2.6), size: rr(0.9, 1.5), spr: ub % 2 ? FX.scorch_a : FX.scorch_b, rot: ua, color: '#2a2118' });
          }
          burst(g, d.x, d.y, 40, { colors: ['#ffd166', '#ff6a3a', '#ffffff'], speed: 5.5, up: 5, life: 0.9, size: 4.5, kind: 'shard', z: 0.6,
            spr: [FX.spark_gold, FX.spark_red, FX.star_crit], sprSize: 0.44 });
          /* 余烬上飘：大招犁完地面，真火余种慢慢往上烧一秒多——
             "这片地刚被犁过"的余味靠它（2026-12-10 扩槽的 fire_core/fire_lick） */
          for (var uf = 0; uf < 14; uf++) {
            var ua2 = rr(0, 6.283), ur2 = rr(0.2, 0.9) * (d.radius || 6.6);
            g.addParticle({ x: d.x + Math.cos(ua2) * ur2, y: d.y + Math.sin(ua2) * ur2, z: rr(0.2, 0.9),
              vx: rr(-0.4, 0.4), vy: rr(-0.4, 0.4), vz: rr(1.6, 3.2),
              life: rr(0.9, 1.6), size: rr(0.2, 0.4), kind: 'wisp', g: -0.6,
              color: Math.random() < 0.5 ? '#ffd166' : '#ff9a4a',
              spr: Math.random() < 0.55 ? FX.fire_core : (Math.random() < 0.5 ? FX.fire_lick : FX.flame_gold),
              rot: rr(0, 6.283), spinV: rr(-1.2, 1.2) });
          }
          g.addText('飞虎裂车', d.x, d.y, { color: PAL.gold, size: 26, z: 2.2, life: 1.1, vz: 1.4 });
          break;

        case 'hit': {
          /* 伤害数字要小到不挡住人：镜头拉近后 14 号的白字和 137 像素的主角
           * 差不多高，八只怪一起挨打时屏幕上是一片数字雨，人和枪全埋了。
           * 起手高度也从 1.25 抬到 1.55，让数字从头顶上方开始飘，不从脸上过。 */
          var col = d.kind === 'ult' ? '#ffd166' : (d.crit ? '#ffb347' : '#ffffff');
          g.addText(Math.round(d.dmg) + (d.armorClipped ? '⛨' : ''), d.x + rr(-0.35, 0.35), d.y + rr(-0.25, 0.25),
            { color: col, size: d.kind === 'ult' ? 18 : (d.crit ? 14.5 : 11.5), z: 1.55, life: 0.55 });
          burst(g, d.x, d.y, d.crit ? 8 : 4, {
            colors: ['#fff6d8', d.kind === 'blink' ? '#c8b3ff' : '#ffd9a0', '#c0392b'],
            speed: d.crit ? 2.8 : 1.8, up: 2, life: 0.32, size: 2.8, kind: 'shard', z: 0.85,
            spr: d.crit ? [FX.star_crit, FX.star_small, FX.spark_gold, FX.flare_hit] : [FX.spark_white, FX.spark_ember],
            sprSize: d.crit ? 0.46 : 0.3
          });
          break;
        }

        case 'kill': {
          var tint = typeTint(d.type);
          burst(g, d.x, d.y, d.boss ? 60 : (d.elite ? 24 : 14), {
            colors: [tint, '#e9e2cd', '#6f7a5a'], speed: d.boss ? 5 : 2.8, up: d.boss ? 4 : 2.6,
            life: d.boss ? 1.1 : 0.6, size: d.boss ? 5 : 3.4, kind: 'shard', z: 0.7,
            spr: [FX.spark_white, FX.dirt_clod], sprSize: d.boss ? 0.6 : 0.36
          });
          /* 尸散灰烬：亡灵的死不是倒下，是崩解——一团带自身色相的余烬慢慢上飘，
             比碎屑多活半秒，镜头拉近后"这里刚死过东西"的余味就靠它。 */
          burst(g, d.x, d.y, d.boss ? 18 : (d.elite ? 10 : 6), {
            colors: [tint, '#9a917c', '#565040'], speed: 1.1, up: 3.2, life: 0.95,
            size: 2.6, kind: 'wisp', z: 0.5, grav: -0.9,
            spr: [FX.glow_soft, FX.spark_white], sprSize: 0.3
          });
          soulRise(g, d.x, d.y, tint, d.boss ? 22 : (d.elite ? 10 : 6));
          g.addRing({ x: d.x, y: d.y, r0: 0.3, r1: d.boss ? 5.5 : (d.elite ? 2.4 : 1.6), life: d.boss ? 0.7 : 0.35, color: d.boss ? PAL.red : tint, width: d.boss ? 8 : 3,
            spr: d.boss ? FX.ring_bold : (d.elite ? FX.ring_thin : -1) });
          /* 斩首在地面留一块焦印，尸首散掉之后那一块还是"这里死过东西" */
          g.addParticle({ x: d.x, y: d.y, z: 0, life: d.boss ? 3.2 : (d.elite ? 1.9 : 1.2),
            size: d.boss ? 1.7 : (d.elite ? 1.0 : 0.66), spr: d.boss ? FX.scorch_b : FX.scorch_a,
            rot: rr(0, 6.283), color: '#2a2118' });
          if (d.gold > 0 && !d.boss) g.addText('+' + d.gold, d.x, d.y, { color: PAL.gold, size: 13, z: 1.6, life: 0.7 });
          /* 手上刚砍倒东西，收势多给一小段：刀落到底、压住、再抬起来。
             主将有自己的死亡演出，不抢这一段。 */
          if (!d.boss && g.player && M.dist(d.x, d.y, g.player.x, g.player.y) < 2.2) pAnim.exec = EXEC_T;
          if (d.boss) {
            g.flash = Math.max(g.flash || 0, 0.45);
            g.addText(d.type === 'bossLu' ? '真人已殒' : '尸将已殒', d.x, d.y, { color: PAL.gold, size: 24, z: 2.4, life: 1.4, vz: 1.2 });
            /* 实体已经没了，倒地只能靠这份渲染侧的快照接着演 */
            deathBodies.push({ e: {
              type: d.type, x: d.x, y: d.y, state: 'dead', stateT: 0, animT: 0,
              boss: true, elite: false, hp: 0, r: d.r || 0.6, phase: d.phase || 0,
              face: { x: d.fx || 0, y: d.fy || -1 }, hitFlash: 0, flying: false
            } });
            if (deathBodies.length > 3) deathBodies.shift();
          }
          break;
        }

        case 'spawn':
          burst(g, d.x, d.y, d.boss ? 26 : 10, {
            colors: ['#9b7bff', '#4a3a7a', '#cfc3ff'], speed: 1.8, up: 2.4, life: 0.7, size: 3.4, kind: 'wisp', z: 0.2, grav: -1,
            spr: [FX.spark_violet, FX.glow_soft], sprSize: d.boss ? 0.6 : 0.34
          });
          /* 亡灵是从地里被拽出来的：脚下先亮一圈符阵，再带出一缕土烟 */
          g.addParticle({ x: d.x, y: d.y, z: 0, life: d.boss ? 1.1 : 0.6,
            size: d.boss ? 1.6 : 0.8, spr: d.boss ? FX.magic_runic : FX.magic_sigil,
            rot: rr(0, 6.283), spinV: rr(-0.6, 0.6), color: PAL.violet });
          g.addParticle({ x: d.x, y: d.y, z: 0, life: d.boss ? 1.3 : 0.7,
            size: d.boss ? 1.4 : 0.8, spr: FX.dust_c, rot: rr(0, 6.283), spinV: rr(-0.5, 0.5), color: '#6a6152' });
          break;

        case 'materialize':
        case 'summonerBlink':
          g.addRing({ x: d.x, y: d.y, r0: 0.2, r1: 1.8, life: 0.35, color: PAL.cyan, width: 3, spr: FX.ring_thin });
          soulRise(g, d.x, d.y, PAL.cyan, 6);
          break;

        case 'shoot':
        case 'enemyShoot':
          burst(g, d.x, d.y, 5, { colors: ['#e9e2cd', '#b9c2d0'], speed: 1.6, up: 1.2, life: 0.25, size: 2.4, z: 1.1,
            spr: FX.spark_white, sprSize: 0.26 });
          break;

        case 'bossBolt':
          burst(g, d.x, d.y, 8, { colors: PAL.gold, speed: 2.2, up: 1.6, life: 0.3, size: 3, z: 1.4,
            spr: [FX.spark_cyan, FX.star_crit], sprSize: 0.34 });
          break;

        case 'bossTelegraph':
        case 'enemyWindup':
        case 'bruteAim':
          g.addText('!', d.x, d.y, { color: '#ffd166', size: 20, z: 2.1, life: 0.45, vz: 1.5 });
          break;

        case 'projHit':
          burst(g, d.x, d.y, 8, {
            colors: d.kind === 'thunder' ? ['#fff3cf', '#ffd166'] : (d.kind === 'qi' ? ['#ff8a7a', '#e8574f'] : ['#e9e2cd', '#b9c2d0']),
            speed: 2.6, up: 2, life: 0.35, size: 3, kind: 'shard', z: 1,
            spr: d.kind === 'thunder' ? [FX.spark_cyan, FX.flare_hit] : [FX.spark_white, FX.spark_red], sprSize: 0.32
          });
          break;

        case 'projExpire':
          burst(g, d.x, d.y, 4, { colors: ['#8fa4c8'], speed: 1, up: 1, life: 0.3, size: 2.4, z: 1 });
          break;

        case 'aoeLand': {
          var warm = d.kind === 'thunder' ? PAL.gold : '#ff7a5a';
          g.addRing({ x: d.x, y: d.y, r0: 0.4, r1: (d.r || 2) * 1.25, life: 0.4, color: warm, width: 6, spr: FX.ring_bold });
          burst(g, d.x, d.y, 18, { colors: [warm, '#fff3cf', '#5a3a2a'], speed: 3.6, up: 3.4, life: 0.55, size: 4, kind: 'shard', z: 0.3,
            spr: [FX.spark_gold, FX.flare_hit], sprSize: 0.44 });
          /* 落雷是一道光柱插下来，不只是地上一个圈 */
          if (d.kind === 'thunder') {
            g.addParticle({ x: d.x, y: d.y, z: 1.9, life: 0.34, size: 1.5,
              spr: FX.bolt_column, rot: rr(-0.2, 0.2), color: PAL.gold });
          }
          g.addParticle({ x: d.x, y: d.y, z: 0, life: 1.5, size: (d.r || 2) * 0.8,
            spr: FX.scorch_a, rot: rr(0, 6.283), color: '#2a2118' });
          break;
        }

        case 'bruteSlam':
        case 'bossSlam':
          g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: (d.r || 2.5) * 1.4, life: 0.45, color: '#ffd8a8', width: 7, spr: FX.ring_bold });
          burst(g, d.x, d.y, 22, { colors: ['#a08a6a', '#6f5a44', '#e9e2cd'], speed: 4, up: 3.2, life: 0.7, size: 4.5, kind: 'shard', z: 0.2,
            spr: [FX.dirt_clod, FX.smoke_puff], sprSize: 0.52 });
          g.addParticle({ x: d.x, y: d.y, z: 0, life: 2.2, size: (d.r || 2.5) * 0.95,
            spr: FX.scorch_b, rot: rr(0, 6.283), color: '#1b1410' });
          break;

        case 'bossRing':
        case 'bossFan':
        case 'bossStorm':
          g.addRing({ x: d.x, y: d.y, r0: 0.6, r1: 4.5, life: 0.5, color: d.kind === 'storm' ? PAL.gold : '#ff8a7a', width: 6,
            spr: d.kind === 'storm' ? FX.magic_star : FX.ring_bold });
          break;

        case 'bossChargeStart':
          g.addText('冲锋！', d.x, d.y, { color: '#ffd166', size: 16, z: 2.2, life: 0.7 });
          burst(g, d.x, d.y, 8, { colors: ['#e9e2cd', '#a08a6a'], speed: 2.4, up: 1.4, life: 0.4, size: 3, z: 0.2, grav: 4,
            spr: [FX.dirt_clod, FX.smoke_puff], sprSize: 0.46 });
          break;

        case 'bossPhase':
          /* 转场特写交给 drawPhaseCut（黑条 + 毛笔阶段名），这里只留场面特效。
           * 原来是一行飘字"XX 进入狂化"——主将换了形态，玩家只在屏幕上看到一行小字。 */
          hudState.cut = { t: 0, life: 1.25, name: d.name, phase: d.phase };
          g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: 5, life: 0.6, color: PAL.red, width: 8, spr: FX.magic_burst });
          burst(g, d.x, d.y, 30, { colors: ['#ff6a5a', '#ffd166'], speed: 4, up: 4, life: 0.8, size: 4, kind: 'shard', z: 0.8,
            spr: [FX.spark_red, FX.flame_core], sprSize: 0.5 });
          break;

        case 'bossCoffin':
          g.addRing({ x: d.x, y: d.y, r0: 3.4, r1: 0.7, life: 0.4, color: '#b98cf0', width: 5, spr: FX.magic_runic });
          burst(g, d.x, d.y, 20, { colors: ['#b98cf0', '#6f4bb0', '#e9e2cd'], speed: 3, up: 4.2, life: 0.7, size: 3.6, kind: 'shard', z: 0.5, grav: -0.4,
            spr: [FX.spark_violet, FX.glow_soft], sprSize: 0.4 });
          break;

        /* 预警被截下：圈从外沿往里塌，散成一股尸气。
         * 和 aoeLand 的"由内炸开"正好相反，一眼能分出这一下是没落下来还是落空了。 */
        case 'aoeCancel':
          /* 塌圈要快：它和大预警圈是同一个形状，在屏幕上多留半秒就会被读成"又有一个圈"。 */
          g.addRing({ x: d.x, y: d.y, r0: (d.r || 2) * 1.1, r1: 0.3, life: 0.24, color: '#cfe0ff', width: 3 });
          burst(g, d.x, d.y, 9, { colors: ['#cfe0ff', '#8fa4c8'], speed: 1.4, up: 2.2, life: 0.45, size: 2.6, kind: 'wisp', z: 0.8, grav: -0.8 });
          break;

        case 'bossInterrupt':
          g.addText('截断！', d.x, d.y, { color: '#8ce0ff', size: 20, z: 2.6, life: 0.85, vz: 1.6 });
          g.addRing({ x: d.x, y: d.y, r0: 0.4, r1: 2.6, life: 0.36, color: '#8ce0ff', width: 5, spr: FX.ring_thin });
          burst(g, d.x, d.y, 14, { colors: ['#8ce0ff', '#fff3cf', '#cfe0ff'], speed: 3.2, up: 2.6, life: 0.5, size: 3, kind: 'shard', z: 1,
            spr: [FX.spark_cyan, FX.flare_hit], sprSize: 0.42 });
          break;

        case 'markKill':
          /* 点杀目标落首：这一段要压过场上所有杂兵的死亡感——这一章就是为它设的。 */
          g.addText('斩!', d.x, d.y, { color: '#ffd25e', size: 34, z: 3.2, life: 1.1, vz: 1.4 });
          g.addRing({ x: d.x, y: d.y, r0: 0.5, r1: 4.2, life: 0.5, color: '#ff5a44', width: 7, spr: FX.magic_burst });
          g.addRing({ x: d.x, y: d.y, r0: 3.4, r1: 0.4, life: 0.4, color: '#fff0c8', width: 3, spr: FX.ring_bold });
          burst(g, d.x, d.y, 26, { colors: ['#ff5a44', '#ffd25e', '#e9e2cd'], speed: 3.6, up: 3.4, life: 0.8, size: 3.8, kind: 'shard', z: 0.8,
            spr: [FX.star_crit, FX.spark_red, FX.flare_hit], sprSize: 0.5 });
          g.addParticle({ x: d.x, y: d.y, z: 0, life: 2.8, size: 1.5, spr: FX.scorch_b, rot: rr(0, 6.283), color: '#1b1410' });
          break;

        case 'goalEnter':
          g.addRing({ x: g.player.x, y: g.player.y, r0: (d.r || 2) * 0.7, r1: (d.r || 2) * 1.06, life: 0.34, color: '#7ef2b0', width: 3.5, spr: FX.ring_soft });
          break;

        case 'goalLeave':
          /* 出圈要留一句话：守点章最容易犯的错是为了追残兵跑出去，
           * 而进度断掉这件事本身没有任何声音，玩家会以为计时器坏了。 */
          if (g.player) g.addText('离开阵地 · 计时停', g.player.x, g.player.y,
            { color: '#ffd2c4', size: 14, z: 2.1, life: 0.95, vz: 1 });
          break;

        case 'wraithBurst':
          g.addRing({ x: d.x, y: d.y, r0: 0.3, r1: 2.2, life: 0.35, color: '#ff8fd0', width: 4, spr: FX.ring_thin });
          burst(g, d.x, d.y, 16, { colors: ['#ff8fd0', '#c9b6ff'], speed: 3, up: 2.4, life: 0.5, size: 3.4, kind: 'wisp', z: 0.9, grav: -0.5,
            spr: [FX.spark_violet, FX.glow_soft], sprSize: 0.38 });
          break;

        case 'playerHurt':
          g.addText('-' + d.dmg, d.x, d.y, { color: '#ff6a5a', size: 19, z: 1.5, life: 0.7 });
          burst(g, d.x, d.y, 14, { colors: ['#ff5d5d', '#b8352c'], speed: 3.2, up: 2.6, life: 0.5, size: 3.4, z: 0.9,
            spr: [FX.spark_red, FX.flare_hit], sprSize: 0.36 });
          break;

        case 'playerDead':
          g.flash = Math.max(g.flash || 0, 0.4);
          burst(g, d.x, d.y, 40, { colors: ['#ff5d5d', '#8e2b2b', '#e9e2cd'], speed: 4, up: 3.5, life: 1.1, size: 4.5, kind: 'shard', z: 0.6,
            spr: [FX.smoke_billow, FX.spark_red], sprSize: 0.7, sprMix: 0.4 });
          g.addParticle({ x: d.x, y: d.y, z: 0, life: 3.4, size: 1.6, spr: FX.scorch_b, rot: rr(0, 6.283), color: '#1b1410' });
          break;

        case 'comboBreak':
          g.addText('连击中断', g.player ? g.player.x : d.x, g.player ? g.player.y : d.y,
            { color: '#9fb0c8', size: 14, z: 1.9, life: 0.55 });
          break;

        case 'energyFull':
          g.addText('灵气已满 · 滑动释放', d.x, d.y, { color: PAL.gold, size: 16, z: 2.2, life: 1.3, vz: 1 });
          g.addRing({ x: d.x, y: d.y, r0: 2.6, r1: 0.5, life: 0.45, color: PAL.gold, width: 4, spr: FX.magic_star });
          burst(g, d.x, d.y, 10, { colors: [PAL.gold, '#fff3cf'], speed: 1.4, up: 2.6, life: 0.7, size: 3, z: 0.8, grav: -1.6,
            spr: FX.glow_gold, sprSize: 0.34 });
          break;

        case 'pickup':
          burst(g, d.x, d.y, 12, {
            colors: d.kind === 'heal' ? ['#7ef2b0', '#2fa865'] : ['#8ce0ff', '#3a7fd6'],
            speed: 2.4, up: 3, life: 0.55, size: 3, kind: 'wisp', z: 0.6, grav: -1.5,
            spr: d.kind === 'heal' ? FX.glow_jade : FX.glow_soft, sprSize: 0.3
          });
          break;

        default:
          break;
      }
    }
  };

  function drawMarks(g, dt) {
    for (var i = marks.length - 1; i >= 0; i--) {
      var mk = marks[i];
      mk.t += dt;
      if (mk.t > 0.5) { marks.splice(i, 1); continue; }
      var k = mk.t / 0.5;
      var cx = iso.wx(mk.x, mk.y), cy = iso.wy(mk.x, mk.y);
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = 'rgba(233,237,247,0.9)';
      ctx.lineWidth = 2;
      iso.diamond(cx, cy, iso.tileW * 0.35 * (1 + k), iso.tileH * 0.35 * (1 + k), ctx);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- HUD：左上英雄面板 + 右上战况面板，全部矢量绘制 ---------- */
  var hudState = { ghost: -1, hold: 0, mark: 0, call: null, cut: null };

  /* 皮铁贴图铺进任意圆角矩形：只做质感，明暗仍靠 veil 压回来保证文字可读 */
  function skin(rc, alpha, veil, rad) {
    var img = tex('panel');
    if (!img || img.width < 2) return;
    ctx.save();
    roundRect(rc.x, rc.y, rc.w, rc.h, rad === undefined ? 11 : rad);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, rc.x, rc.y, rc.w, rc.h);
    ctx.globalAlpha = 1;
    if (veil) {
      var v = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
      v.addColorStop(0, 'rgba(8,10,18,' + (0.5 * veil).toFixed(3) + ')');
      v.addColorStop(1, 'rgba(3,4,9,' + (0.72 * veil).toFixed(3) + ')');
      ctx.fillStyle = v;
      ctx.fillRect(rc.x, rc.y, rc.w, rc.h);
    }
    ctx.restore();
  }

  /* 深色底板：竖向渐变 + 皮铁贴图 + 冷高光 + 细描边，比裸文字堆在战场上干净 */
  function panel(rc, alpha) {
    var k = alpha === undefined ? 1 : alpha;
    ctx.save();
    var gr = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gr.addColorStop(0, 'rgba(24,31,48,' + (0.86 * k).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(6,9,17,' + (0.92 * k).toFixed(3) + ')');
    ctx.fillStyle = gr;
    roundRect(rc.x, rc.y, rc.w, rc.h, 11);
    ctx.fill();
    skin(rc, 0.62 * k, k, 11);
    ctx.strokeStyle = 'rgba(233,237,247,' + (0.18 * k).toFixed(3) + ')';
    ctx.lineWidth = 1;
    roundRect(rc.x, rc.y, rc.w, rc.h, 11);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.10 * k).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(rc.x + 10, rc.y + 1.5);
    ctx.lineTo(rc.x + rc.w - 10, rc.y + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- 原版 HUD 构件 ---------- */

  /* 斜切平行四边形：原版所有状态条两头都是这个形状，统一向右倒 */
  function slantPath(x, y, w, h, sk) {
    ctx.beginPath();
    ctx.moveTo(x + sk, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - sk, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  }

  /* 斜切分段条：黑色底槽比当前值长（受击拖尾追上来），填充带刻度与顶光 */
  function segBar(rc, ratio, ghost, colA, colB, opt) {
    opt = opt || {};
    ratio = M.clamp(ratio, 0, 1);
    ghost = M.clamp(ghost === undefined ? ratio : ghost, 0, 1);
    var sk = Math.max(3, rc.h * 0.44);
    var ticks = opt.ticks || 8;
    ctx.save();
    slantPath(rc.x, rc.y, rc.w, rc.h, sk);
    ctx.fillStyle = 'rgba(4,5,10,0.92)';
    ctx.fill();
    if (ghost > ratio + 0.002) {
      slantPath(rc.x, rc.y, Math.max(sk + 2, rc.w * ghost), rc.h, sk);
      ctx.fillStyle = 'rgba(158,34,26,0.86)';
      ctx.fill();
    }
    if (ratio > 0.002) {
      slantPath(rc.x, rc.y, Math.max(sk + 2, rc.w * ratio), rc.h, sk);
      var gg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
      gg.addColorStop(0, colA);
      gg.addColorStop(0.5, colB);
      gg.addColorStop(1, shade(colB, -40));
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#fff';
      ctx.fillRect(rc.x - sk, rc.y + 1, rc.w + sk * 2, rc.h * 0.36);
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = 'rgba(26,8,2,0.7)';
      ctx.lineWidth = 1;
      for (var s = 1; s < ticks; s++) {
        var tx = rc.x + rc.w * (s / ticks);
        ctx.beginPath();
        ctx.moveTo(tx + sk, rc.y);
        ctx.lineTo(tx, rc.y + rc.h);
        ctx.stroke();
      }
      ctx.restore();
    }
    slantPath(rc.x, rc.y, rc.w, rc.h, sk);
    ctx.strokeStyle = 'rgba(240,244,252,0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  /* 征战徽记：左上小铁牌。原版记角色等级，我们没有养成，改记第几章 / 第几波 */
  function lvBadge(rc, tag, num, hot) {
    ctx.save();
    var gg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gg.addColorStop(0, 'rgba(52,60,80,0.95)');
    gg.addColorStop(1, 'rgba(11,14,22,0.96)');
    ctx.fillStyle = gg;
    roundRect(rc.x, rc.y, rc.w, rc.h, 9);
    ctx.fill();
    skin(rc, 0.46, 0.5, 9);
    ctx.strokeStyle = hot ? 'rgba(255,209,102,0.85)' : 'rgba(233,237,247,0.26)';
    ctx.lineWidth = 1.4;
    roundRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, 9);
    ctx.stroke();
    ctx.restore();
    text(tag, rc.x + rc.w / 2, rc.y + rc.h * 0.24, 9, 'rgba(222,232,248,0.72)', 'center');
    text(String(num), rc.x + rc.w / 2, rc.y + rc.h * 0.64, rc.h * 0.44, '#f7f9ff', 'center',
      { stroke: 'rgba(0,0,0,0.72)', strokeWidth: 3 });
  }

  /* 灵魂宝石一排：灵气每充满一档点亮一颗。
   * 原来是描边的扁椭圆，空着的时候八个圈排在一起就是八个"0"，读起来像一排数字
   * 而不是能量刻度。改成刻面菱形：形状本身把"格"和"数"分开，空档只留一点底光。 */
  function soulGems(rc, filled, total) {
    var gw = rc.w / total;
    var rx = Math.min(gw * 0.36, rc.h * 0.34);
    var ry = Math.min(gw * 0.5, rc.h * 0.46);
    for (var i = 0; i < total; i++) {
      var cx = rc.x + gw * (i + 0.5), cy = rc.y + rc.h / 2;
      var on = i < filled;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
      if (on) {
        var gg = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
        gg.addColorStop(0, '#ffffff');
        gg.addColorStop(0.45, '#cfe0f6');
        gg.addColorStop(1, '#6f8fc4');
        ctx.fillStyle = gg;
      } else {
        ctx.fillStyle = 'rgba(7,10,17,0.72)';
      }
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(246,250,255,0.85)' : 'rgba(132,148,174,0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();
      /* 台面棱线：菱形中间那道横切面，是"刻过"而不是"圈出来"的关键 */
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy);
      ctx.lineTo(cx - rx * 0.42, cy - ry * 0.42);
      ctx.lineTo(cx + rx * 0.42, cy - ry * 0.42);
      ctx.lineTo(cx + rx, cy);
      ctx.globalAlpha = on ? 0.55 : 0.16;
      ctx.strokeStyle = on ? '#ffffff' : '#9fb2cc';
      ctx.stroke();
      if (!on) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = 'rgba(120,150,196,0.55)';
        ctx.beginPath();
        ctx.arc(cx, cy + ry * 0.12, Math.max(0.8, rx * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* 分段小轨：头像下面那排琥珀格，用来读瞬移冷却 */
  function segTrack(rc, ratio, col) {
    var n = 4, sk = Math.max(2, rc.h * 0.5);
    var gap = 2.5;
    var pw = (rc.w - gap * (n - 1)) / n;
    var lit = ratio * n;
    for (var i = 0; i < n; i++) {
      var x = rc.x + i * (pw + gap);
      ctx.save();
      slantPath(x, rc.y, pw, rc.h, sk);
      ctx.fillStyle = 'rgba(4,5,10,0.8)';
      ctx.fill();
      var k = M.clamp(lit - i, 0, 1);
      if (k > 0.02) {
        ctx.clip();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.35 + 0.65 * k;
        ctx.fillRect(x - sk, rc.y, pw * k, rc.h);
      }
      ctx.restore();
      slantPath(x, rc.y, pw, rc.h, sk);
      ctx.strokeStyle = k >= 1 ? 'rgba(240,244,252,0.34)' : 'rgba(240,244,252,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  /* STAGE 箭头进度：白字 + 一排右向箭头，已过波染红，当前波呼吸，未过波青灰 */
  function stageRow(rc, cleared, total, cur) {
    text('STAGE', rc.x + 2, rc.y + 8, 12, '#f4f7ff', 'left', { stroke: 'rgba(0,0,0,0.85)', strokeWidth: 3 });
    var lw = 42;
    var n = Math.max(1, Math.min(total, 9));
    var aw = Math.min(13, (rc.w - lw - 6) / n);
    var ah = 11, y = rc.y + 1;
    for (var i = 0; i < n; i++) {
      var x = rc.x + lw + i * aw;
      var done = i < cleared, now = (i === cur && !done);
      ctx.save();
      ctx.globalAlpha = done ? 1 : (now ? 0.7 + 0.3 * Math.sin(r.t * 6) : 0.34);
      /* 整排都是红箭：打过的亮红、当前半透、没打的暗红。
       * 原来未打的是青绿，一排箭头一半红一半绿，读起来像两种不同的东西，
       * 而不是"同一条进度走到哪儿了"。 */
      ctx.fillStyle = done ? '#ff4a3c' : (now ? '#e8564a' : '#8c2f2a');
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + aw * 0.66, y + ah * 0.5);
      ctx.lineTo(x, y + ah);
      ctx.lineTo(x + aw * 0.2, y + ah * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /* 深色药丸 + 圆形徽标 + 右对齐数值：原版分数与金币的容器 */
  function pill(rc, badge, value, col, valCol) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,13,0.74)';
    roundRect(rc.x, rc.y, rc.w, rc.h, rc.h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,237,247,0.18)';
    ctx.lineWidth = 1;
    roundRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, rc.h / 2);
    ctx.stroke();
    var bx = rc.x + rc.h * 0.5;
    ctx.beginPath();
    ctx.arc(bx, rc.y + rc.h / 2, rc.h * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
    text(badge, bx, rc.y + rc.h / 2 + 0.5, rc.h * 0.46, 'rgba(16,10,4,0.92)', 'center');
    text(value, rc.x + rc.w - 6, rc.y + rc.h / 2, rc.h * 0.66, valCol || '#f4f7ff', 'right',
      { stroke: 'rgba(0,0,0,0.6)' });
  }

  /* 顶部中央计时组：沙漏 + 用时 + 斩首 + 余敌 */
  function clockPill(rc, timeStr, kills, left) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,13,0.66)';
    roundRect(rc.x, rc.y, rc.w, rc.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,237,247,0.16)';
    ctx.lineWidth = 1;
    roundRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, 6);
    ctx.stroke();
    var hx = rc.x + 12, hy = rc.y + rc.h / 2, s = rc.h * 0.26;
    ctx.fillStyle = PAL.amber;
    ctx.beginPath();
    ctx.moveTo(hx - s, hy - s * 1.4);
    ctx.lineTo(hx + s, hy - s * 1.4);
    ctx.lineTo(hx, hy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - s, hy + s * 1.4);
    ctx.lineTo(hx + s, hy + s * 1.4);
    ctx.lineTo(hx, hy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(timeStr, rc.x + 22, rc.y + rc.h / 2, 12.5, '#f4f7ff', 'left');
    text('斩 ' + kills, rc.x + rc.w * 0.58, rc.y + rc.h / 2, 11, PAL.ink, 'center');
    text('余 ' + left, rc.x + rc.w - 8, rc.y + rc.h / 2, 11,
      left > 0 ? 'rgba(226,238,252,0.9)' : 'rgba(120,200,150,0.95)', 'right');
  }

  /* 头像牌：原版的头像是一块带内亮边的圆角铁框，低血整张压红 */
  function drawPortrait(rc, p) {
    var low = p.hp / p.maxHp <= 0.3;
    ctx.save();
    roundRect(rc.x, rc.y, rc.w, rc.h, 8);
    var gr = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gr.addColorStop(0, low ? '#7e2f2c' : '#3b4762');
    gr.addColorStop(1, low ? '#280d10' : '#141a29');
    ctx.fillStyle = gr;
    ctx.fill();
    /* 有头像贴图就裁成同一枚圆角框，没图退回「李」字 */
    var face = tex('portrait');
    if (face && face.width > 1) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(face, rc.x - rc.w * 0.06, rc.y - rc.h * 0.04, rc.w * 1.12, rc.h * 1.12);
      if (low) {
        ctx.fillStyle = 'rgba(120,20,16,0.42)';
        ctx.fillRect(rc.x - rc.w, rc.y - rc.h, rc.w * 3, rc.h * 3);
      }
      ctx.restore();
    } else {
      text('李', rc.x + rc.w / 2, rc.y + rc.h / 2 + 1, rc.w * 0.52, low ? '#ffdcd4' : '#f4e7c9', 'center');
    }
    ctx.strokeStyle = low ? PAL.red : 'rgba(233,237,247,0.3)';
    ctx.lineWidth = 1.5;
    roundRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,214,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rc.x + 5, rc.y + 1.5);
    ctx.lineTo(rc.x + rc.w - 5, rc.y + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  /* 大招键：原版是方牌技能钮，充能改成自底向上的液面，灵气细进度交给宝石排 */
  function drawUltButton(rc, ratio, full) {
    var cx = rc.x + rc.w / 2, cy = rc.y + rc.h / 2;
    ctx.save();
    if (full) {
      ctx.globalAlpha = 0.14 + 0.12 * Math.sin(r.t * 5.5);
      var halo = ctx.createRadialGradient(cx, cy, rc.w * 0.2, cx, cy, rc.w * 0.95);
      halo.addColorStop(0, 'rgba(255,196,80,0.9)');
      halo.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(cx - rc.w, cy - rc.h, rc.w * 2, rc.h * 2);
      ctx.globalAlpha = 1;
    }
    var gg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gg.addColorStop(0, 'rgba(44,52,72,0.95)');
    gg.addColorStop(1, 'rgba(9,12,20,0.96)');
    ctx.fillStyle = gg;
    roundRect(rc.x, rc.y, rc.w, rc.h, 10);
    ctx.fill();
    ctx.save();
    roundRect(rc.x, rc.y, rc.w, rc.h, 10);
    ctx.clip();
    if (!full) {
      /* 未满时不能只摆一个空盒子——那是占位图，不是技能钮。
       * 底上刻一枚裂成两半的车轮（大招就叫飞虎裂车），液面涨起来时从下往上把它浸没，
       * 进度于是有了参照，空着的时候也知道这颗钮是干什么的。 */
      var wr = Math.min(rc.w, rc.h) * 0.24, wy = cy - rc.h * 0.1, gap = wr * 0.24;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(168,196,232,0.6)';
      for (var side = -1; side <= 1; side += 2) {
        var ox = cx + side * gap;
        ctx.beginPath();
        ctx.arc(ox, wy, wr, side > 0 ? -1.05 : Math.PI - 1.05, side > 0 ? 1.05 : Math.PI + 1.05);
        ctx.stroke();
        /* 辐条：轮子撕成两半，剩下的半圈还得撑得住，否则只像两个括号 */
        ctx.beginPath();
        for (var sp = 0; sp < 3; sp++) {
          var ang = (sp - 1) * 0.62 + (side > 0 ? 0 : Math.PI);
          ctx.moveTo(ox, wy);
          ctx.lineTo(ox + Math.cos(ang) * wr * 0.84, wy + Math.sin(ang) * wr * 0.84);
        }
        ctx.stroke();
      }
      /* 裂口：一道从轮轴撕过去的白痕 */
      ctx.strokeStyle = 'rgba(176,72,58,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - wr * 0.12, wy - wr * 1.3);
      ctx.lineTo(cx + wr * 0.14, wy);
      ctx.lineTo(cx - wr * 0.06, wy + wr * 1.35);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    var fh = rc.h * M.clamp(ratio, 0, 1);
    var lg = ctx.createLinearGradient(0, rc.y + rc.h - fh, 0, rc.y + rc.h);
    lg.addColorStop(0, full ? 'rgba(255,214,120,0.9)' : 'rgba(118,192,255,0.78)');
    lg.addColorStop(1, full ? 'rgba(206,94,18,0.95)' : 'rgba(26,70,146,0.92)');
    ctx.fillStyle = lg;
    ctx.fillRect(rc.x, rc.y + rc.h - fh, rc.w, fh);
    if (fh > 2) {
      ctx.fillStyle = full ? 'rgba(255,236,190,0.95)' : 'rgba(190,226,255,0.8)';
      ctx.fillRect(rc.x, rc.y + rc.h - fh, rc.w, 1.5);
    }
    ctx.restore();
    skin(rc, 0.4, 0.5, 10);
    ctx.strokeStyle = full ? 'rgba(255,209,102,0.95)' : 'rgba(233,237,247,0.24)';
    ctx.lineWidth = full ? 2 : 1.2;
    roundRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, 10);
    ctx.stroke();
    ctx.restore();
    /* 钮上的读数只留一个：液面高度 + 血条下那排宝石已经在报同一档灵气，
     * 再钉一个百分比就成了同一件事在屏幕上写三遍。满时才回到招式提示。 */
    text(full ? '裂' : '灵气', cx, full ? cy - 5 : cy + rc.h * 0.32, full ? 21 : 11,
      full ? '#ffe6ac' : '#bcd2ee', 'center',
      { stroke: 'rgba(40,10,4,0.8)', strokeWidth: full ? 4 : 2 });
    if (full) {
      text('滑动释放', cx, cy + 13, 9.5, 'rgba(255,226,172,0.85)', 'center');
    }
  }

  /* 副将援护钮：圆徽 + 环形能量。就绪时金环呼吸、名字点亮；
   * 演出中压灰停表，能量归零从空环重新爬。 */
  function drawAllyBtn(rc, a) {
    var ally = allyMod.allyAt(a.id);
    var cx = rc.x + rc.w / 2, cy = rc.y + rc.h / 2, rad = rc.w / 2 - 3;
    var k = M.clamp(a.energy / a.max, 0, 1);
    var isReady = allyMod.ready(a);
    ctx.save();
    ctx.fillStyle = 'rgba(16,22,18,0.74)';
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    if (isReady) {
      ctx.globalAlpha = 0.12 + 0.1 * Math.sin(r.t * 5);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(cx, cy, rad + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(233,237,247,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 2, 0, Math.PI * 2);
    ctx.stroke();
    if (k > 0.01 || isReady) {
      ctx.strokeStyle = isReady ? '#ffd166' : ally.color;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, rad - 2, -Math.PI / 2, -Math.PI / 2 + M.clamp(k, 0.02, 1) * Math.PI * 2);
      ctx.stroke();
    }
    /* 名字当徽记：一位副将一个字，比小人头像省地方也不认错 */
    text(ally.name.charAt(0), cx, cy + 1, 17,
      isReady ? '#ffe9b0' : 'rgba(233,237,247,0.9)', 'center',
      { stroke: 'rgba(10,16,10,0.9)', strokeWidth: 3 });
    text(isReady ? '援护！' : (a.active ? '演出中' : Math.floor(k * 100) + '%'),
      cx, cy + rad + 8, 9,
      isReady ? '#ffd166' : 'rgba(233,237,247,0.65)', 'center',
      { stroke: 'rgba(10,16,10,0.8)', strokeWidth: 2 });
    ctx.restore();
  }

  function iconButton(rc, kind, accent) {
    ctx.save();
    var gr = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gr.addColorStop(0, 'rgba(30,38,56,0.9)');
    gr.addColorStop(1, 'rgba(10,14,24,0.9)');
    ctx.fillStyle = gr;
    roundRect(rc.x, rc.y, rc.w, rc.h, 11);
    ctx.fill();
    ctx.strokeStyle = accent ? 'rgba(255,209,102,0.55)' : 'rgba(233,237,247,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    var cx = rc.x + rc.w / 2, cy = rc.y + rc.h / 2;
    ctx.strokeStyle = accent ? PAL.gold : PAL.ink;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    if (kind === 'pause') {
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 8);
      ctx.lineTo(cx - 5, cy + 8);
      ctx.moveTo(cx + 5, cy - 8);
      ctx.lineTo(cx + 5, cy + 8);
      ctx.stroke();
    } else if (kind === 'sound') {
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 3);
      ctx.lineTo(cx - 5, cy - 3);
      ctx.lineTo(cx - 1, cy - 8);
      ctx.lineTo(cx - 1, cy + 8);
      ctx.lineTo(cx - 5, cy + 3);
      ctx.lineTo(cx - 9, cy + 3);
      ctx.closePath();
      ctx.fill();
      if (accent) {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 3, cy - 5);
        ctx.lineTo(cx + 10, cy + 5);
        ctx.moveTo(cx + 10, cy - 5);
        ctx.lineTo(cx + 3, cy + 5);
        ctx.stroke();
      } else {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx + 2, cy, 5, -0.9, 0.9);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(cx + 2, cy, 9, -0.8, 0.8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* 军令条：守点/限时/点杀章各有一句"现在该干什么"。
   * 贴在顶部胶囊正下方而不是屏幕中央——中央永远留给预警圈和主角脚下。
   * 默认歼灭章没有这条，HUD 排布和第 1/4/8 章完全一致。 */
  function drawObjective(g) {
    var st = (g.goalStatus && g.goalStatus()) || null;
    var rc = g.ui.status;
    if (!st || !rc || g.outcome) return 0;
    var h = 20, y = rc.y + rc.h + 4;
    var w = Math.max(rc.w, 168);
    var x = rc.x + rc.w / 2 - w / 2;
    var k = M.clamp(st.prog / Math.max(0.001, st.total), 0, 1);
    var isMark = st.kind === 'mark';
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,13,0.62)';
    roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,237,247,0.16)';
    ctx.lineWidth = 1;
    roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 5);
    ctx.stroke();
    ctx.fillStyle = isMark ? '#8f2318' : '#26564a';
    roundRect(x + 4, y + 4, 24, h - 8, 3);
    ctx.fill();
    text('令', x + 16, y + h / 2 + 0.5, 11.5, '#f7ecd6', 'center');
    text(st.label, x + 34, y + h / 2 + 0.5, 11.5, isMark ? '#ffd2c4' : PAL.amber, 'left');
    text(st.value + (st.hint ? ' · ' + st.hint : ''), x + w - 8, y + h / 2 + 0.5, 11,
      st.hint ? '#ff9a86' : '#eef3ff', 'right');
    /* 压底细条：限时是余量在退，守点是进度在涨，读数已经各写各的，条形不必再解释 */
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 34, y + h - 4.4, w - 46, 2.2);
    ctx.fillStyle = isMark ? '#ff5a44' : PAL.jade;
    ctx.fillRect(x + 34, y + h - 4.4, (w - 46) * k, 2.2);
    ctx.restore();
    return h + 4;
  }

  function drawHud(g, dt) {
    var ui = g.ui, p = g.player;
    if (!p) return;

    var hpRatio = M.clamp(p.hp / p.maxHp, 0, 1);
    if (hudState.ghost < 0) hudState.ghost = hpRatio;
    if (hpRatio < hudState.ghost) {
      hudState.hold += dt;
      /* 残影先停一下再追，被打时能看清掉了多少 */
      if (hudState.hold > 0.25) hudState.ghost += (hpRatio - hudState.ghost) * M.clamp(dt * 6, 0, 1);
    } else {
      hudState.ghost = hpRatio;
      hudState.hold = 0;
    }

    var low = hpRatio <= 0.3;
    var full = p.energy >= combatMod.ULT.cost;
    var eRatio = M.clamp(p.energy / combatMod.ULT.cost, 0, 1);

    /* 左上：底板 + 征战徽记 + 头像，右侧斜切血条 / 灵气 / 灵魂宝石 */
    panel(ui.plate, 0.52);
    lvBadge(ui.lv, g.mode === 'endless' ? '波' : '章',
      g.mode === 'endless' ? Math.max(1, g.waveIndex + 1) : Math.max(1, g.levelIndex), full);
    drawPortrait(ui.portrait, p);
    segBar(ui.hp, hpRatio, hudState.ghost,
      low ? '#f6faff' : '#ffdf7a', low ? '#ff6a5a' : '#ff8f22', { ticks: 8 });
    text(Math.max(0, Math.round(p.hp)) + '/' + p.maxHp, ui.hp.x + ui.hp.w - 6, ui.hp.y + ui.hp.h / 2 + 0.5,
      10, hpRatio > 0.62 ? 'rgba(48,16,4,0.92)' : '#ffe9e4', 'right');
    segBar(ui.energy, eRatio, undefined,
      full ? '#ffe58a' : '#a6e2ff', full ? '#ffb347' : '#3a86e0', { ticks: 4 });
    soulGems(ui.gems, Math.floor(eRatio * 8 + 0.001), 8);

    /* 头像下四格琥珀：瞬移冷却，读满即就绪 */
    var blinkK = p.blinkCd > 0 ? 1 - p.blinkCd / combatMod.BLINK.cd : 1;
    segTrack(ui.blink, blinkK, blinkK >= 1 ? '#ffb347' : '#6b7690');

    drawUltButton(ui.ultBtn, eRatio, full);
    /* 副将援护钮：跟大招钮同一套"就绪呼吸"语言 */
    if (g.allyState && ui.allyBtn) drawAllyBtn(ui.allyBtn, g.allyState);

    /* 右上：STAGE 箭头轨道 + 分数 / 金币药丸 */
    var wl = ui.waveLabel;
    var cyc = g.mode === 'endless' ? 8 : Math.max(1, g.waves.length);
    var wIdx = Math.max(0, g.waveIndex);
    /* 守点/限时的编组会循环重压，箭头跟着回卷：
     * 让它一路全红会变成"已经打通了却还在打"，看着像卡住了。 */
    var stage = g.mode === 'endless' ? wIdx % 8 : (g.goal ? wIdx % cyc : wIdx);
    stageRow(rect(wl.x, wl.y + 1, wl.w, 14), stage, cyc, stage);
    pill(rect(wl.x, wl.y + 20, wl.w, 19), 'P', g.score, '#b8352c');
    pill(rect(wl.x, wl.y + 42, Math.max(74, wl.w * 0.7), 15), '金', g.goldRun, '#d9a441', PAL.gold);

    /* 顶部中央：用时 / 斩首 / 余敌 */
    var mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
    clockPill(ui.status, mm + ':' + (ss < 10 ? '0' : '') + ss, g.kills, g.enemies.length + g.pending.length);
    var goalH = drawObjective(g);

    /* 连击：数字 + 斜体 COMBO 标 + 衰减细条，节拍一眼可见 */
    /* 结算那一帧要收起来：连击大字和「战场已清」叠在同一个位置，
     * 而这时候连击已经不再变化，留着只会压住标题。 */
    if (g.combo > 1 && !g.outcome) {
      var ck = M.clamp(g.comboT / 2.6, 0, 1);
      var size = 24 + Math.min(20, g.combo * 0.45);
      /* 连击大字要让开顶部胶囊（用时/斩首/余敌）：它原来固定画在 20% 高度，
       * 竖屏上正好压在胶囊那一行，两个数字糊成一坨。军令条同理。 */
      var st = g.ui && g.ui.status;
      var cy = Math.max(r.H * 0.2 + 8, (st ? st.y + st.h : r.H * 0.16) + 14 + size * 0.42 + goalH);
      var cx = r.W * 0.5;
      var col = g.combo >= 40 ? '#ff4a3c' : (g.combo >= 20 ? PAL.gold : PAL.amber);
      text(g.combo + '', cx, cy, size, col, 'center', {
        alpha: 0.6 + 0.4 * ck, stroke: 'rgba(0,0,0,0.7)', strokeWidth: 4,
        shadow: g.combo >= 20 ? 'rgba(255,120,60,0.6)' : null
      });
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.translate(cx, cy + size * 0.58);
      ctx.rotate(-0.1);
      text('COMBO', -14, 0, 12, '#ff6a5a', 'center', { stroke: 'rgba(0,0,0,0.72)', strokeWidth: 3 });
      /* 倍率贴在 COMBO 同一行：跳档那一下要能看见数字在变。
       * 贴在连击大字右边会压到顶部的用时/余敌胶囊，所以跟着斜体行走。 */
      var cmul = g.comboMultiplier();
      if (cmul > 1) {
        text('×' + (cmul % 1 ? cmul.toFixed(1) : cmul), 22, 0, 13, PAL.gold, 'left',
          { stroke: 'rgba(0,0,0,0.75)', strokeWidth: 3, shadow: 'rgba(255,170,60,0.55)' });
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = 'rgba(4,5,10,0.8)';
      ctx.fillRect(cx - 34, cy + size * 0.58 + 12, 68, 3);
      ctx.globalAlpha = 0.9 * ck;
      ctx.fillStyle = col;
      ctx.fillRect(cx - 34, cy + size * 0.58 + 12, 68 * ck, 3);
      ctx.restore();
    }
    if (g.combo < 10) hudState.mark = 0;
    /* 报号跟着倍率档走，不再是另一套只有连击门槛的暗号 */
    var TIERS = g.comboTiers || [];
    for (var q = 1; q < TIERS.length; q++) {
      if (g.combo >= TIERS[q].at && hudState.mark < TIERS[q].at) {
        hudState.mark = TIERS[q].at;
        hudState.call = { text: TIERS[q].name, t: 0, n: TIERS[q].at };
      }
    }
    if (hudState.call) {
      hudState.call.t += dt;
      var ct = hudState.call.t;
      if (ct > 1.5) hudState.call = null;
      else {
        var ca = ct < 0.18 ? ct / 0.18 : (ct > 1.1 ? (1.5 - ct) / 0.4 : 1);
        var pop = ct < 0.24 ? 0.72 + 0.28 * (ct / 0.24) : 1;
        var ry = r.H * 0.3;
        text('军衔 ×' + hudState.call.n, r.W / 2, ry - 30, 11.5, 'rgba(255,214,120,0.92)', 'center',
          { alpha: ca, stroke: 'rgba(0,0,0,0.7)' });
        ctx.save();
        ctx.translate(r.W / 2, ry);
        ctx.scale(pop, pop);
        ctx.translate(-r.W / 2, -ry);
        brushText(hudState.call.text, r.W / 2, ry, Math.min(40, r.W * 0.104), '#8f1d16',
          { fill2: '#d8442f', alpha: ca });
        ctx.restore();
      }
    }

    /* BOSS 血条：主将头像 + 名字 + 阶段刻度，一眼知道现在打的是谁 */
    var boss = null;
    for (var i = 0; i < g.enemies.length; i++) if (g.enemies[i].boss) { boss = g.enemies[i]; break; }
    if (boss) {
      var bw = Math.min(r.W - 40, 316), bx = (r.W - bw) / 2, by = r.H - g.safeBottom - 62;
      panel(rect(bx - 8, by - 18, bw + 16, 44), 0.92);
      var fsize = 34;
      var face = tex(boss.type === 'bossLu' ? 'bossLu' : 'bossZhang');
      if (face && face.width > 1) {
        ctx.save();
        roundRect(bx, by - 12, fsize, fsize, 6);
        ctx.clip();
        ctx.drawImage(face, bx, by - 12, fsize, fsize);
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,120,100,0.6)';
        ctx.lineWidth = 1.5;
        roundRect(bx, by - 12, fsize, fsize, 6);
        ctx.stroke();
      } else {
        text(boss.name.charAt(0), bx + fsize / 2, by + fsize / 2 - 12, 18, '#ffd9d0', 'center');
      }
      var tx = bx + fsize + 9;
      text(boss.name, tx, by - 6, 12, '#ffd9d0', 'left');
      for (var ph = 0; ph < 3; ph++) {
        ctx.save();
        ctx.globalAlpha = boss.phase >= ph ? 0.95 : 0.28;
        ctx.fillStyle = boss.phase >= ph ? PAL.red : '#5a6070';
        ctx.beginPath();
        ctx.arc(bx + bw - 8 - ph * 11, by - 8, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      segBar(rect(tx, by, Math.max(40, bx + bw - tx), 11), boss.hp / boss.maxHp, undefined,
        '#ffb0a4', '#c8342a', { ticks: 10 });
    }

    iconButton(ui.pause, 'pause', g.paused);
    iconButton(ui.sound, 'sound', g.state.muted);

    /* 波次横幅：暂停面板与结算面板同高，同时出现会叠字 */
    if (g.banner && !g.paused && !g.outcome) {
      var bk = g.banner.t / g.banner.life;
      var alpha = bk < 0.12 ? bk / 0.12 : (bk > 0.75 ? (1 - bk) / 0.25 : 1);
      if (g.banner.boss) {
        drawBossBanner(g, g.banner, alpha);
      } else {
        text(g.banner.text, r.W / 2, r.H * 0.34, 24, PAL.ink, 'center', {
          alpha: alpha, stroke: 'rgba(0,0,0,0.7)', strokeWidth: 5, shadow: 'rgba(255,180,90,0.45)'
        });
        if (g.banner.sub) toast(g.banner.sub, r.H * 0.34 + 36, { lines: wrapLines(g.banner.sub, Math.max(11, Math.floor((r.W - 60) / 12))), size: 11 });
      }
    }

    /* 低血红晕：不用看数字也知道该躲了 */
    if (low && !g.outcome) {
      ctx.save();
      var pulse = 0.15 + 0.09 * Math.sin(r.t * 3.4);
      var vg = ctx.createRadialGradient(r.W / 2, r.H / 2, r.H * 0.3, r.W / 2, r.H / 2, r.H * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(178,26,20,' + pulse.toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, r.W, r.H);
      ctx.restore();
    }
  }

  /* 主将现身：头像卡从左推入，名字与副标落在右侧空位，压住场面的同时又读得清 */
  /* 主将登场：立绘从右推入 + 左下巨型毛笔名 + 底部黑带「名 字」，对标原版过场构图 */
  function drawBossBanner(g, banner, alpha) {
    var size = Math.min(r.W * 0.66, 268);
    /* 立绘不能压住右上角的静音/暂停，它们还在横幅下面就能点 */
    var ui = g.ui || {};
    var underHud = Math.max(ui.sound ? ui.sound.y + ui.sound.h : 0, ui.pause ? ui.pause.y + ui.pause.h : 0) + 10;
    var top = Math.max(r.H * 0.15, underHud);
    var slide = 1 - Math.pow(1 - M.clamp(banner.t / 0.42, 0, 1), 3);
    var x = r.W + (r.W - size - r.W) * slide;
    var title = banner.title || banner.text;
    var face = tex(banner.boss === 'bossLu' ? 'bossLu' : 'bossZhang');
    ctx.save();
    ctx.globalAlpha = alpha;
    if (face && face.width > 1) {
      ctx.drawImage(face, x, top, size, size);
      /* 左缘与底缘羽化：立绘是矩形贴图，不羽化就是一条硬边贴在战场上 */
      var left = ctx.createLinearGradient(x, 0, x + size, 0);
      left.addColorStop(0, 'rgba(4,6,12,1)');
      left.addColorStop(0.22, 'rgba(4,6,12,0.62)');
      left.addColorStop(0.46, 'rgba(4,6,12,0)');
      left.addColorStop(1, 'rgba(4,6,12,0)');
      ctx.fillStyle = left;
      ctx.fillRect(x, top, size, size);
      var cap = ctx.createLinearGradient(0, top, 0, top + size * 0.2);
      cap.addColorStop(0, 'rgba(4,6,12,0.85)');
      cap.addColorStop(1, 'rgba(4,6,12,0)');
      ctx.fillStyle = cap;
      ctx.fillRect(x, top, size, size * 0.2);
      var bot = ctx.createLinearGradient(0, top + size * 0.42, 0, top + size);
      bot.addColorStop(0, 'rgba(4,6,12,0)');
      bot.addColorStop(1, 'rgba(4,6,12,0.84)');
      ctx.fillStyle = bot;
      ctx.fillRect(x, top, size, size);
      /* 描一圈金边：矩形贴图的硬边顺势当成军令牌，而不是没处理干净的接缝 */
      ctx.strokeStyle = 'rgba(217,164,65,0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.75, top + 0.75, size - 1.5, size - 1.5);
      ctx.strokeStyle = 'rgba(8,6,4,0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 1.5, top - 1.5, size + 3, size + 3);
    } else {
      var pg = ctx.createLinearGradient(x, top, x + size, top + size);
      pg.addColorStop(0, 'rgba(66,16,14,0.88)');
      pg.addColorStop(1, 'rgba(10,8,12,0.92)');
      ctx.fillStyle = pg;
      ctx.fillRect(x, top, size, size);
      text(title.charAt(0), x + size / 2, top + size * 0.44, size * 0.52, 'rgba(255,176,156,0.42)', 'center');
    }
    /* 黑带：原版所有主将名都写在一条横贯屏幕的黑带上 */
    var bandH = 50;
    var bandY = Math.min(top + size * 0.8, r.H * 0.68);
    ctx.fillStyle = 'rgba(3,4,8,0.92)';
    ctx.fillRect(0, bandY, r.W, bandH);
    ctx.strokeStyle = 'rgba(217,164,65,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, bandY + 0.5);
    ctx.lineTo(r.W, bandY + 0.5);
    ctx.stroke();
    var bs = Math.min(r.W * 0.19, 74);
    brushText(title, r.W * 0.3, bandY - bs * 0.42, bs, '#141019',
      { fill2: '#3b3242', halo: 'rgba(246,242,232,0.95)', ink: 0.22 });
    text(banner.alias ? (title + '  ' + banner.alias) : title, 16, bandY + bandH / 2, 13.5,
      'rgba(240,244,252,0.94)', 'left');
    if (banner.sub) {
      text(banner.sub, r.W - 14, bandY + bandH / 2, 11, 'rgba(255,198,150,0.86)', 'right');
    }
    ctx.restore();
  }

  /* 主将换阶段的特写：上下黑条收口，墨 plate 托住毛笔「狂化」。
   * 纯表现层，时长和位置只跟着 bossPhase 那一帧，不进模拟也不碰判定。
   * 黑条只压住屏幕上下各一成多，而且排在 HUD 之前：血条和战场中央的预警
   * 必须全程看得见，为一段演出挡住圈，等于把刚修好的"会躲预警"又还回去。 */
  function drawPhaseCut(dt) {
    var cut = hudState.cut;
    if (!cut) return;
    cut.t += dt;
    if (cut.t > cut.life) { hudState.cut = null; return; }
    var s = 1 - Math.pow(1 - M.clamp(cut.t / 0.22, 0, 1), 3);
    var out = M.clamp((cut.life - cut.t) / 0.3, 0, 1);
    var bh = Math.round(r.H * 0.115);
    ctx.save();
    ctx.globalAlpha = out;
    ctx.fillStyle = 'rgba(6,5,10,0.95)';
    ctx.fillRect(0, -bh + bh * s, r.W, bh);
    ctx.fillRect(0, r.H - bh * s, r.W, bh);
    ctx.fillStyle = 'rgba(217,164,65,0.5)';
    ctx.fillRect(0, bh * s - 1.5, r.W, 1.5);
    ctx.fillRect(0, r.H - bh * s, r.W, 1.5);
    var k = M.clamp((cut.t - 0.14) / 0.2, 0, 1);
    if (k > 0) {
      /* 字压在玩家脚下而不是屏幕正中：相机永远跟着主角，正中的横带等于把
       * 主角和他脚边那一圈预警糊掉一秒。墨条只托住字，宽度跟着字走。 */
      var mid = r.H * 0.665;
      var bw = Math.min(r.W * 0.9, 258), bandH = 52 * k;
      ctx.globalAlpha = out * k;
      ctx.fillStyle = 'rgba(6,5,11,0.66)';
      roundRect(r.W / 2 - bw / 2, mid - bandH / 2, bw, bandH, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,74,60,0.75)';
      ctx.lineWidth = 1.4;
      roundRect(r.W / 2 - bw / 2, mid - bandH / 2, bw, bandH, 4);
      ctx.stroke();
      ctx.globalAlpha = out;
      brushText(cut.phase >= 2 ? '三阶段 · 狂化' : '二阶段 · 狂化', r.W / 2, mid - 6,
        Math.min(30, r.W * 0.078), '#a8271d', {
          fill2: '#f0d9a8', halo: 'rgba(10,8,12,0.85)', ink: 0.1, alpha: k
        });
      text(cut.name + ' 的尸气更沉了', r.W / 2, mid + 18, 11, 'rgba(255,196,150,0.92)', 'center', { alpha: k });
    }
    ctx.restore();
  }

  function rect(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }
  /* 屏幕外威胁指示：等距视野有限，必须提醒玩家边缘的亡灵和预警。
   * 原版用贴在屏边的箭头，这里也走箭头而不是圆点 —— 圆点和 HUD 上的药丸、宝石太像，
   * 一堆挤在边沿时会被读成 UI 控件而不是"那边有敌人"。 */
  /* 每只亡灵头顶一条迷你血条。原版就是靠这一排橙色小格告诉你哪只快死了、
   * 哪只是精英；换成亮色场景后一堆同色小人更容易混成一片，没这条只能扑到脸上才认得出。
   * 满血的小怪不画：一屏二十条满格刻度比没有刻度更吵，精英和主将例外。 */
  function drawEnemyHealth(g) {
    var es = g.enemies;
    for (var i = 0; i < es.length; i++) {
      var e = es[i];
      if (e.state === 'spawn' || e.hp <= 0) continue;
      var frac = M.clamp(e.hp / (e.maxHp || 1), 0, 1);
      if (frac >= 0.999 && !e.elite && !e.boss && !e.mark) continue;
      var b = enemyBody(e);
      if (b.cx < -40 || b.cx > r.W + 40 || b.cy < -20 || b.cy > r.H + 60) continue;
      var w = b.U * (e.boss ? 2.1 : ((e.mark || e.elite) ? 1.5 : 1.1));
      var bh = e.boss ? 7 : (e.mark ? 5.8 : (e.elite ? 5 : 4.2));
      var x = b.cx - w / 2, y = b.cy - b.h - b.U * (e.flying ? 0.34 : 0.16);
      ctx.save();
      /* 底槽 + 墨框：只画半透明黑条的话，在亮砖地上看着像一道脏影子而不是血条。 */
      ctx.fillStyle = 'rgba(26,17,10,0.8)';
      roundRect(x - 1.4, y - 1.4, w + 2.8, bh + 2.8, 2.6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(46,30,16,0.85)';
      ctx.lineWidth = 1.4;
      roundRect(x - 1.4, y - 1.4, w + 2.8, bh + 2.8, 2.6);
      ctx.stroke();
      ctx.fillStyle = e.boss ? '#ff7a3c' : (e.mark ? '#ff4a3c' : (e.elite ? '#ffbe46' : '#f2863c'));
      roundRect(x, y, Math.max(bh, w * frac), bh, 1.8);
      ctx.fill();
      /* 顶缘一条浅色硬边，赛璐璐的体积靠这条而不是渐变 */
      ctx.fillStyle = 'rgba(255,238,196,0.5)';
      ctx.fillRect(x, y, Math.max(bh, w * frac), Math.max(1.2, bh * 0.32));
      if (e.boss) {
        ctx.strokeStyle = 'rgba(255,214,120,0.6)';
        ctx.lineWidth = 1.4;
        roundRect(x - 3, y - 3, w + 6, bh + 6, 3.4);
        ctx.stroke();
      }
      /* 点杀目标：血条挂一枚红令旗 + 规格名。战场上一屏二十几只亡灵，
       * 玩家必须一眼挑出那一只要杀的——旗形和血条都不属于其他任何单位。 */
      if (e.mark) {
        var fy = y - b.U * 0.5 - 3;
        var fs = b.U * 0.24;
        var bob = Math.sin(g.time * 2.6 + e.x) * 1.6;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(24,9,8,0.9)';
        ctx.beginPath();
        ctx.moveTo(b.cx, fy - fs * 1.15 + bob);
        ctx.lineTo(b.cx + fs, fy + bob);
        ctx.lineTo(b.cx, fy + fs * 1.15 + bob);
        ctx.lineTo(b.cx - fs, fy + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ff5a44';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
        brushText('杀', b.cx, fy + fs * 0.72 + bob, fs * 1.25, '#ffe4cf', { ink: 0, alpha: 1 });
        text(e.name, b.cx, y + bh + 11, 10.5, '#ffd2c4', 'center', {
          stroke: 'rgba(18,6,5,0.9)', strokeWidth: 3
        });
      }
      ctx.restore();
    }
  }

  function drawOffscreenMarkers(g) {
    var m = 24, gap = 26;
    var buckets = { l: [], r: [], t: [], b: [] };
    function push(wxv, wyv, color, label) {
      var sx = iso.wx(wxv, wyv), sy = iso.wy(wxv, wyv);
      if (sx > m && sx < r.W - m && sy > m && sy < r.H - m) return;
      /* 上边界必须让开右上角的静音/暂停：箭头压在按钮上，
       * 既看不清"那边有怪"，也容易被当成按钮的一部分误点。 */
      var hud = g.ui || {};
      var btnBot = Math.max(hud.sound ? hud.sound.y + hud.sound.h : 0,
        hud.pause ? hud.pause.y + hud.pause.h : 0);
      var top = Math.max(m + (g.ui.padTop || 0) + 62, btnBot + 9);
      var edge = sx <= m ? 'l' : (sx >= r.W - m ? 'r' : (sy < top ? 't' : 'b'));
      buckets[edge].push({
        x: M.clamp(sx, m, r.W - m), y: M.clamp(sy, top, r.H - m),
        ang: Math.atan2(sy - r.H / 2, sx - r.W / 2), color: color, label: label
      });
    }
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!e.alive) continue;
      push(e.x, e.y, e.boss ? '#ff6a5a' : (e.mark ? '#ff4a3c' : (e.elite ? PAL.gold : 'rgba(160,200,170,0.9)')),
        (e.boss || e.mark) ? e.name : null);
    }
    for (i = 0; i < g.aoes.length; i++) {
      var a = g.aoes[i];
      if (a.t < a.warn) push(a.x, a.y, 'rgba(255,150,90,0.95)');
    }
    for (i = 0; i < g.pickups.length; i++) {
      var it = g.pickups[i];
      push(it.x, it.y, it.kind === 'heal' ? PAL.jade : PAL.cyan);
    }
    ['l', 'r', 't', 'b'].forEach(function (key) {
      var arr = buckets[key];
      if (!arr.length) return;
      var horiz = key === 't' || key === 'b';
      arr.sort(function (p, q) { return (horiz ? p.x - q.x : p.y - q.y); });
      /* 同方向的来敌合成一个箭头 + 数量：一排一模一样的三角只会让人以为
       * 边缘有一队兵，实际是同一个方向的三四个。 */
      var clusters = [];
      for (var k = 0; k < arr.length; k++) {
        var mk = arr[k], at = horiz ? mk.x : mk.y;
        var last = clusters[clusters.length - 1];
        if (last && at - last.posAt <= 58) {
          last.n++;
          last.bo = last.bo || mk.label;
          continue;
        }
        clusters.push({ x: mk.x, y: mk.y, ang: mk.ang, color: mk.color, n: 1,
          label: mk.label, bo: null, posAt: at });
      }
      var prev = -1e9;
      for (k = 0; k < clusters.length; k++) {
        var c = clusters[k];
        at = horiz ? c.x : c.y;
        if (at < prev + gap) { if (horiz) c.x = prev + gap; else c.y = prev + gap; at = prev + gap; }
        prev = at;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.ang);
        /* 底板：单箭头在深色地面上会读成场景里的杂色，垫一层暗角才像 UI */
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-8, -10);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fillStyle = 'rgba(6,9,16,0.62)';
        ctx.fill();
        for (var ch = 0; ch < 2; ch++) {
          var ox = -3 + ch * 6;
          ctx.beginPath();
          ctx.moveTo(ox + 7, 0);
          ctx.lineTo(ox - 3, -6.2);
          ctx.lineTo(ox - 0.6, 0);
          ctx.lineTo(ox - 3, 6.2);
          ctx.closePath();
          ctx.fillStyle = c.color;
          ctx.globalAlpha = ch ? 0.5 : 0.95;
          ctx.fill();
        }
        ctx.restore();
        if (c.n > 1) {
          text('×' + c.n, c.x, c.y + (horiz ? 15 : 1), 10.5, 'rgba(232,242,255,0.92)', 'center',
            { stroke: 'rgba(4,6,12,0.85)', strokeWidth: 3 });
        }
        if (c.label) text(c.label, c.x, c.y - 16, 10, c.color, 'center', { alpha: 0.9 });
      }
    });
  }

  /* ---------- 场景面板 ---------- */
  function dim(alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,' + alpha + ')';
    ctx.fillRect(0, 0, r.W, r.H);
    ctx.restore();
  }

  /* ---------- 原版 UI 母题：菱形端头横条 / 书法大字 / 提示条 ---------- */

  /* 菱形端饰：鎏金双层菱形 + 内嵌箭头。原版从 CTA 到标题牌到角落导航，
   * 所有横条两头都是这个构件，所以它是整套 UI 的签名，不能省。 */
  function diamondCap(cx, cy, s, dir) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s, cy);
    ctx.closePath();
    var gg = ctx.createLinearGradient(cx, cy - s, cx, cy + s);
    gg.addColorStop(0, '#f6dd95');
    gg.addColorStop(0.46, '#c99a3a');
    gg.addColorStop(1, '#6f4f16');
    ctx.fillStyle = gg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,12,4,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.54); ctx.lineTo(cx + s * 0.54, cy);
    ctx.lineTo(cx, cy + s * 0.54); ctx.lineTo(cx - s * 0.54, cy);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,242,206,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (dir) {
      var ax = cx - dir * s * 0.18;
      ctx.beginPath();
      ctx.moveTo(ax - dir * s * 0.3, cy - s * 0.4);
      ctx.lineTo(ax + dir * s * 0.3, cy);
      ctx.lineTo(ax - dir * s * 0.3, cy + s * 0.4);
      ctx.strokeStyle = 'rgba(28,18,4,0.85)';
      ctx.lineWidth = Math.max(1.3, s * 0.26);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 菱形端头横条。kind: 'iron' 铁青底白字（默认）、'gold' 鎏金底黑字（主 CTA）、'night' 纯黑半透底 */
  function plaque(rc, label, opt) {
    opt = opt || {};
    var k = opt.alpha === undefined ? 1 : opt.alpha;
    var gold = opt.kind === 'gold', night = opt.kind === 'night';
    var ds = Math.max(5, Math.min(rc.h * 0.44, 12.5));
    var inset = ds + 2;
    var ix = rc.x + inset, iw = Math.max(4, rc.w - inset * 2), iy = rc.y + 1, ih = rc.h - 2;
    ctx.save();
    ctx.globalAlpha = k;
    var gg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    if (gold) { gg.addColorStop(0, '#ffe3a2'); gg.addColorStop(0.5, '#f0ac46'); gg.addColorStop(1, '#c8721c'); }
    else if (night) { gg.addColorStop(0, 'rgba(10,13,22,0.86)'); gg.addColorStop(1, 'rgba(3,5,10,0.9)'); }
    else { gg.addColorStop(0, 'rgba(38,46,66,0.94)'); gg.addColorStop(1, 'rgba(12,16,26,0.95)'); }
    ctx.fillStyle = gg;
    roundRect(ix, iy, iw, ih, 4);
    ctx.fill();
    if (!night) skin(rect(ix, iy, iw, ih), gold ? 0.16 : 0.42, gold ? 0 : 0.5, 4);
    ctx.strokeStyle = gold ? 'rgba(74,38,6,0.9)' : (night ? 'rgba(233,237,247,0.22)' : 'rgba(10,12,20,0.85)');
    ctx.lineWidth = 1.2;
    roundRect(ix, iy, iw, ih, 4);
    ctx.stroke();
    ctx.strokeStyle = gold ? 'rgba(255,246,214,0.55)' : 'rgba(233,237,247,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ix + 5, iy + 1.5);
    ctx.lineTo(ix + iw - 5, iy + 1.5);
    ctx.stroke();
    diamondCap(rc.x + ds, rc.y + rc.h / 2, ds, -1);
    diamondCap(rc.x + rc.w - ds, rc.y + rc.h / 2, ds, 1);
    var lcol = gold ? '#2a1606' : PAL.ink;
    var sc = gold ? 'rgba(96,52,10,0.5)' : 'rgba(0,0,0,0.72)';
    text(label, rc.x + rc.w / 2, rc.y + (opt.sub ? rc.h / 2 - 7 : rc.h / 2),
      opt.size || (gold ? 17 : 14), lcol, 'center', { stroke: sc, strokeWidth: 3 });
    if (opt.sub) {
      text(opt.sub, rc.x + rc.w / 2, rc.y + rc.h / 2 + 12, 10.5,
        gold ? 'rgba(42,22,6,0.78)' : PAL.dim, 'center');
    }
    ctx.restore();
  }

  /* 角部回纹：羊皮纸四个角的标准装饰，靠两段直角线堆出"回"字 */
  function keyCorner(x, y, u, sx, sy) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * u * 2.6);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * u * 2.6, y);
    ctx.moveTo(x + sx * u, y + sy * u * 1.9);
    ctx.lineTo(x + sx * u, y + sy * u);
    ctx.lineTo(x + sx * u * 1.9, y + sy * u);
    ctx.stroke();
  }

  /* 羊皮纸框：原版引子/对白都是这张米黄纸 + 深褐双线 + 四角回纹，
   * 和战斗内的铁青面板是两套语汇，不要混用。 */
  function parchment(rc) {
    ctx.save();
    var gr = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
    gr.addColorStop(0, '#efe4c8');
    gr.addColorStop(0.55, '#e3d4b0');
    gr.addColorStop(1, '#c6b189');
    ctx.fillStyle = gr;
    roundRect(rc.x, rc.y, rc.w, rc.h, 6);
    ctx.fill();
    var vg = ctx.createRadialGradient(rc.x + rc.w * 0.5, rc.y + rc.h * 0.42, rc.w * 0.16,
      rc.x + rc.w * 0.5, rc.y + rc.h * 0.5, rc.w * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(88,62,30,0.32)');
    ctx.fillStyle = vg;
    roundRect(rc.x, rc.y, rc.w, rc.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,36,18,0.9)';
    ctx.lineWidth = 2;
    roundRect(rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2, 6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(64,44,20,0.34)';
    ctx.lineWidth = 1;
    roundRect(rc.x + 6, rc.y + 6, rc.w - 12, rc.h - 12, 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(46,30,14,0.8)';
    ctx.lineWidth = 2;
    var u = 4.5;
    keyCorner(rc.x + 13, rc.y + 13, u, 1, 1);
    keyCorner(rc.x + rc.w - 13, rc.y + 13, u, -1, 1);
    keyCorner(rc.x + 13, rc.y + rc.h - 13, u, 1, -1);
    keyCorner(rc.x + rc.w - 13, rc.y + rc.h - 13, u, -1, -1);
    ctx.restore();
  }

  /* 书法大字：逐字微旋 + 白晕/深墨双层描边 + 墨色渐变填充。
   * 没有书法字体可用，笔锋只能靠外轮廓厚度和歪斜的量堆出来。 */
  function brushText(str, x, y, size, fill, opt) {
    opt = opt || {};
    var chars = String(str).split('');
    var adv = size * (opt.track === undefined ? 1.04 : opt.track);
    var total = adv * chars.length;
    var k = opt.alpha === undefined ? 1 : opt.alpha;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + Math.round(size) + 'px "STKaiti", "KaiTi", "Kaiti SC", -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.lineJoin = 'round';
    for (var i = 0; i < chars.length; i++) {
      var cx = x - total / 2 + adv * (i + 0.5);
      var tilt = ((i % 2) ? 1 : -1) * 0.032;
      var dy = ((i % 3) === 0 ? -1 : 1) * size * 0.016;
      ctx.save();
      ctx.translate(cx, y + dy);
      ctx.rotate(tilt + (opt.rot || 0));
      ctx.lineWidth = size * 0.3;
      ctx.strokeStyle = opt.halo === null ? 'rgba(0,0,0,0)' : (opt.halo || 'rgba(246,242,232,0.92)');
      ctx.strokeText(chars[i], 0, 0);
      ctx.lineWidth = size * (opt.ink === undefined ? 0.15 : opt.ink);
      ctx.strokeStyle = opt.stroke || 'rgba(10,9,12,0.96)';
      ctx.strokeText(chars[i], 0, 0);
      var fg = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
      fg.addColorStop(0, fill);
      fg.addColorStop(1, opt.fill2 || fill);
      ctx.fillStyle = fg;
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* 提示条：原版所有系统消息都是这条半透明深底 + 细亮边 + 琥珀字 */
  function toast(str, cy, opt) {
    opt = opt || {};
    var lines = opt.lines || [str];
    var h = opt.h || (lines.length > 1 ? 15 + lines.length * 15 : 30);
    var w = opt.w || Math.min(r.W - 24, 360);
    var x = (r.W - w) / 2, y = cy - h / 2;
    ctx.save();
    ctx.globalAlpha = opt.alpha === undefined ? 1 : opt.alpha;
    ctx.fillStyle = 'rgba(5,7,13,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(233,237,247,0.26)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = 'rgba(217,164,65,0.6)';
    var c = 7;
    ctx.beginPath();
    ctx.moveTo(x + 1, y + c); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + c, y + 1);
    ctx.moveTo(x + w - c, y + h - 1); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + w - 1, y + h - c);
    ctx.stroke();
    for (var i = 0; i < lines.length; i++) {
      text(lines[i], r.W / 2, cy + (i - (lines.length - 1) / 2) * 15 + (lines.length > 1 ? 0 : 0.5),
        opt.size || 11.5, opt.color || PAL.amber, 'center');
    }
    ctx.restore();
  }

  function button(rc, label, sub, kind) {
    plaque(rc, label, { sub: sub, kind: kind === 'primary' ? 'gold' : 'iron' });
  }

  /* 按字数折行，但标点不能出现在行首，否则中文读起来像断了气 */
  function wrapLines(str, maxChars) {
    var out = [], line = '';
    var glue = '。，、！？：；）』」’”';
    for (var i = 0; i < str.length; i++) {
      line += str.charAt(i);
      if (line.length >= maxChars) {
        var nx = str.charAt(i + 1);
        if (nx && glue.indexOf(nx) >= 0) { line += nx; i++; }
        out.push(line);
        line = '';
      }
    }
    if (line) out.push(line);
    return out;
  }

  function drawTitle(g) {
    dim(0.30);
    /* 横屏：按钮列压右侧（game.js 布局），logo 挪左半区居中；竖屏仍居中 */
    var land = g.ui && g.ui.land;
    var cx = land ? r.W * 0.30 : r.W / 2;
    var ty = r.H * 0.24;

    /* 书法双色 logo：「亡灵」压墨、「杀手」见血，一杆镏金镗从字上斜挑过去。
     * 早先是一条近白 2px 细线，在深色背景上看着像屏幕划了一道——
     * 改成墨边 + 金杆 + 月牙镗头，才有分量，也才对得上主角的兵器。 */
    var ls = Math.min(46, r.W * 0.118);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - ls * 2.55, ty + ls * 0.6);
    ctx.lineTo(cx + ls * 2.4, ty - ls * 0.74);
    ctx.strokeStyle = 'rgba(46,30,16,0.8)';
    ctx.lineWidth = Math.max(4, ls * 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = Math.max(2.4, ls * 0.095);
    ctx.stroke();
    /* 镗头：月牙贴杆一侧开刃，另一侧出短刺 */
    ctx.translate(cx + ls * 2.4, ty - ls * 0.74);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-ls * 0.1, -ls * 0.62, -ls * 0.72, -ls * 0.5);
    ctx.quadraticCurveTo(-ls * 0.26, -ls * 0.2, -ls * 0.24, ls * 0.06);
    ctx.closePath();
    ctx.fillStyle = '#f2c14e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,30,16,0.85)';
    ctx.lineWidth = Math.max(1.4, ls * 0.04);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-ls * 0.06, ls * 0.02);
    ctx.lineTo(-ls * 0.4, ls * 0.3);
    ctx.lineTo(-ls * 0.02, ls * 0.16);
    ctx.closePath();
    ctx.fillStyle = '#d9a441';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    brushText('亡灵', cx - ls * 1.05, ty, ls, '#17121c', { fill2: '#332838' });
    brushText('杀手', cx + ls * 1.05, ty, ls, '#8f1d16', { fill2: '#d8442f' });
    text('李 存 孝', cx, ty + ls * 0.9, Math.min(23, r.W * 0.06), '#f2ece2', 'center', {
      stroke: 'rgba(8,6,10,0.95)', strokeWidth: 5
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(217,164,65,0.5)';
    ctx.lineWidth = 1;
    var rw = Math.min(150, r.W * 0.4);
    var gy = ty + ls * 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - rw, gy);
    ctx.lineTo(cx + rw, gy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(217,164,65,0.8)';
    ctx.beginPath();
    ctx.moveTo(cx, gy - 5);
    ctx.lineTo(cx + 5, gy);
    ctx.lineTo(cx, gy + 5);
    ctx.lineTo(cx - 5, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text('点按即战 · 一镗破阵', cx, gy + 21, 12.5, PAL.dim, 'center');

    /* 按钮列收进一块半透底牌，和原版的模式面板一样有落点；
     * 底牌要压得住字但不能把背景画的牌坊和将军整个埋掉 */
    var colCx = (g.ui.start.x + g.ui.start.w) / 2;
    panel(rect(g.ui.start.x - 12, g.ui.start.y - 40, g.ui.start.w + 24,
      g.ui.upgrade.y + g.ui.upgrade.h - g.ui.start.y + 52), 0.42);
    text('剧情模式', colCx, g.ui.start.y - 26, 11.5, PAL.amber, 'center');

    button(g.ui.start, g.state.unlocked > 1 ? ('继续 · 第 ' + g.state.unlocked + ' 章') : '开始征战', null, 'primary');
    button(g.ui.endless, '极限模式', '最高分 ' + g.endless.state.best);
    button(g.ui.levels, '章节选关', g.state.unlocked + '/' + levelsMod.LEVEL_COUNT);
    button(g.ui.rules, '操作说明', null);
    button(g.ui.upgrade, '金币强化', '现有 ' + g.state.gold + ' 文');

    toast('累计金币 ' + g.state.gold + ' · 累计斩亡灵 ' + g.state.totalKills,
      r.H - g.safeBottom - 32, { h: 26 });
  }

  /* 行军地图：羊皮底 + 地貌色团 + 蛇形行军线。原版选关就是一张行军图，
   * 不是卡片网格 —— 节点位置由 game.js 的 march 表给出，这里只负责画。 */
  function drawMarchMap(g) {
    var mp = g.ui.map, cells = g.ui.cells;
    if (!mp || !cells) return;
    var bx = mp.x - 12, by = mp.y - 30, bw = mp.w + 24, bh = mp.h + 56;
    ctx.save();
    var bg = ctx.createRadialGradient(r.W / 2, mp.y + mp.h * 0.45, r.W * 0.16, r.W / 2, mp.y + mp.h * 0.45, r.W * 0.95);
    bg.addColorStop(0, 'rgba(62,47,32,0.94)');
    bg.addColorStop(1, 'rgba(15,13,11,0.95)');
    ctx.fillStyle = bg;
    roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.save();
    roundRect(bx, by, bw, bh, 14);
    ctx.clip();
    skin(rect(bx, by, bw, bh), 0.5, 0.62, 14);
    /* 地貌色团：每章一团主题雾，地图才不像纯色纸。必须径向渐隐，
     * 平涂椭圆在羊皮底上会读成一块块色斑。 */
    for (var i = 0; i < cells.length; i++) {
      var th = themeOf(levelsMod.levelAt(cells[i].index).arena.theme);
      var frx = bw * 0.24, fry = bh * 0.11;
      var fcy = cells[i].cy + 8;
      ctx.save();
      ctx.translate(cells[i].cx, fcy);
      ctx.scale(1, fry / frx);
      var fg2 = ctx.createRadialGradient(0, 0, frx * 0.1, 0, 0, frx);
      fg2.addColorStop(0, rgbaOf(th.glow, 0.3));
      fg2.addColorStop(1, rgbaOf(th.glow, 0));
      ctx.fillStyle = fg2;
      ctx.beginPath();
      ctx.arc(0, 0, frx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    /* 行军线：深色路基 + 浅色路面 + 虚线中线，和原版的白色小径一个路子 */
    ctx.beginPath();
    for (i = 0; i < cells.length; i++) {
      if (i === 0) ctx.moveTo(cells[i].cx, cells[i].cy); else ctx.lineTo(cells[i].cx, cells[i].cy);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(9,8,7,0.55)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224,232,232,0.5)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.setLineDash([3, 9]);
    ctx.strokeStyle = 'rgba(255,244,214,0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.strokeStyle = 'rgba(217,164,65,0.34)';
    ctx.lineWidth = 1.5;
    roundRect(bx + 0.5, by + 0.5, bw - 1, bh - 1, 14);
    ctx.stroke();
    ctx.restore();
  }

  /* 军旗标记：石座 + 旗杆 + 三角旗 + 头顶三星，原版每个关卡点都是这套构件 */
  function drawFlag(cx, cy, s, num, opt) {
    var poleX = cx - s * 0.52;
    var top = cy - s * 0.86;
    var bw = s * 1.16, bh = s * 0.66;
    ctx.save();
    ctx.globalAlpha = opt.unlocked ? 1 : 0.5;
    /* 石座：两层台基正对旗杆，读起来是"扎营"而不是一块悬空灰板 */
    ctx.fillStyle = 'rgba(14,16,22,0.92)';
    slantPath(poleX - s * 0.42, cy + s * 0.3, s * 0.84, s * 0.22, s * 0.14);
    ctx.fill();
    ctx.fillStyle = opt.cleared ? 'rgba(64,90,72,0.95)' : 'rgba(56,62,78,0.95)';
    slantPath(poleX - s * 0.32, cy + s * 0.14, s * 0.64, s * 0.2, s * 0.11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,237,247,0.2)';
    ctx.lineWidth = 1;
    slantPath(poleX - s * 0.32, cy + s * 0.14, s * 0.64, s * 0.2, s * 0.11);
    ctx.stroke();
    /* 旗杆 */
    ctx.strokeStyle = 'rgba(38,28,20,0.98)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(poleX, cy + s * 0.22);
    ctx.lineTo(poleX, top - 2);
    ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.arc(poleX, top - 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    /* 旗面：右缘挖一个 V 缺口，飘动就靠这个相位 */
    var wave = opt.unlocked ? Math.sin(r.t * 2.2 + num) * s * 0.045 : 0;
    ctx.beginPath();
    ctx.moveTo(poleX, top);
    ctx.lineTo(poleX + bw, top + wave);
    ctx.lineTo(poleX + bw - s * 0.2, top + bh * 0.5 + wave * 0.5);
    ctx.lineTo(poleX + bw, top + bh + wave);
    ctx.lineTo(poleX, top + bh);
    ctx.closePath();
    var fg = ctx.createLinearGradient(poleX, top, poleX + bw, top + bh);
    fg.addColorStop(0, opt.color);
    fg.addColorStop(1, opt.color2);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,6,4,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    if (opt.unlocked) {
      text(String(num), poleX + bw * 0.42, top + bh * 0.52 + wave * 0.5, s * 0.46,
        '#f7f2e6', 'center', { stroke: 'rgba(12,8,4,0.72)', strokeWidth: 3 });
    } else {
      drawLock(poleX + bw * 0.42, top + bh * 0.55, s * 0.26);
    }
    /* 头顶三星 */
    for (var st = 0; st < 3; st++) {
      drawStar(cx + (st - 1) * s * 0.42, top - s * 0.3, s * 0.17, opt.unlocked && st < opt.stars);
    }
    if (opt.boss) {
      /* 主将关：旗下面压一对交叉刀，一眼看出这是硬仗 */
      ctx.save();
      ctx.globalAlpha = opt.unlocked ? 0.95 : 0.5;
      ctx.strokeStyle = '#d94a3a';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      var ox = poleX + s * 0.92, oy = cy + s * 0.26, l = s * 0.28;
      ctx.beginPath();
      ctx.moveTo(ox - l, oy - l); ctx.lineTo(ox + l, oy + l);
      ctx.moveTo(ox + l, oy - l); ctx.lineTo(ox - l, oy + l);
      ctx.stroke();
      ctx.restore();
    }
    if (opt.current) {
      var pulse = 0.5 + 0.5 * Math.sin(r.t * 4.2);
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.45 * pulse;
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(poleX, cy + s * 0.4, s * (0.58 + 0.1 * pulse), s * (0.24 + 0.04 * pulse), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (opt.name) {
        text(opt.name, poleX + bw * 0.5, cy + s * 0.92, 10.5, PAL.gold, 'center',
          { stroke: 'rgba(0,0,0,0.7)', strokeWidth: 3 });
      }
    }
  }

  function drawSelect(g) {
    dim(0.46);
    if (!g.ui.cells) return;
    brushText('行军地图', r.W * 0.5, g.safeTop + 44, Math.min(26, r.W * 0.068), '#efe6d2',
      { fill2: '#c8b58c', track: 1.12 });
    text('点按军旗进军 · 锁定章节需先通关前一章', r.W / 2, g.safeTop + 68, 10.5, PAL.dim, 'center');
    /* 顶部资源：与原版地图页一样挂在最上方 */
    var done = 0, starsTotal = 0;
    for (var k = 1; k <= levelsMod.LEVEL_COUNT; k++) {
      var cl = g.state.cleared['lv' + k];
      if (cl) { done++; starsTotal += cl.stars || 1; }
    }
    var pillW = Math.min(112, (r.W - 40) / 2 - 6);
    pill(rect(r.W / 2 - pillW - 4, g.safeTop + 82, pillW, 22), '章', done + '/' + levelsMod.LEVEL_COUNT,
      '#3f7f5c', PAL.ink);
    pill(rect(r.W / 2 + 4, g.safeTop + 82, pillW, 22), '星', starsTotal + '/' + levelsMod.LEVEL_COUNT * 3,
      '#d9a441', PAL.gold);
    drawMarchMap(g);
    for (var i = 0; i < g.ui.cells.length; i++) {
      var cell = g.ui.cells[i];
      var lv = levelsMod.levelAt(cell.index);
      var th = themeOf(lv.arena.theme);
      var cleared = g.state.cleared['lv' + cell.index];
      var unlocked = cell.index <= g.state.unlocked;
      drawFlag(cell.cx, cell.cy, cell.r.w * 0.42, cell.index, {
        unlocked: unlocked,
        cleared: !!cleared,
        stars: cleared ? (cleared.stars || 1) : 0,
        color: unlocked ? th.glow : 'rgba(58,64,80,0.95)',
        color2: unlocked ? shadeHex(th.glow, -52) : 'rgba(24,28,40,0.95)',
        boss: !!lv.boss,
        name: lv.name,
        current: unlocked && cell.index === g.state.unlocked
      });
    }
    button(g.ui.back, '返回', null);
    button(g.ui.endless, '极限模式', '最高 ' + g.endless.state.best, 'primary');
  }

  /* 五角星与锁：矢量画，不靠字体里的符号 */
  function drawStar(cx, cy, rad, on) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rr = (i % 2 === 0) ? rad : rad * 0.45;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = on ? PAL.gold : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.restore();
  }

  function drawLock(cx, cy, u) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200,208,224,0.8)';
    ctx.lineWidth = Math.max(1.4, u * 0.16);
    ctx.beginPath();
    ctx.arc(cx, cy - u * 0.18, u * 0.38, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,208,224,0.8)';
    roundRect(cx - u * 0.55, cy + u * 0.02, u * 1.1, u * 0.8, u * 0.16);
    ctx.fill();
    ctx.restore();
  }

  function drawBrief(g) {
    dim(0.5);
    var lv = levelsMod.levelAt(g.levelIndex);
    var lines = wrapLines(lv.brief, 17);
    var hl = lv.hint ? wrapLines('要领｜' + lv.hint, 17) : [];
    /* 横屏矮屏：羊皮纸行距压缩，给底部 [开始 | 点将卡 | 返回] 横排带让位 */
    var land = g.ui && g.ui.land;
    var lineH = land ? 17 : 20, hlH = land ? 15 : 17;
    var headPad = land ? 96 : 112;
    var pw = Math.min(r.W - 32, 336), px = (r.W - pw) / 2, py = r.H * 0.14;
    var ph = headPad + lines.length * lineH + (hl.length ? hl.length * hlH + 26 : 0);
    parchment(rect(px, py, pw, ph));
    /* 章号条压在纸上沿：黑底菱形端头，和纸面形成原版那种"牌压纸"的层次 */
    plaque(rect(px + pw / 2 - 62, py - 15, 124, 30), '第 ' + lv.id + ' 章', { kind: 'night', size: 13 });
    brushText(lv.name, px + pw / 2, py + 60, Math.min(28, pw * 0.1), '#241a10',
      { fill2: '#4a3520', halo: 'rgba(250,244,228,0.9)', ink: 0.08 });
    ctx.save();
    ctx.strokeStyle = 'rgba(74,50,22,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 80);
    ctx.lineTo(px + pw - 34, py + 80);
    ctx.stroke();
    diamondCap(px + pw / 2, py + 80, 4.5, 1);
    ctx.restore();
    /* 选关行上先写出军令：三章的目标各不相同，进关之前就该知道这关不是"清怪"。 */
    var gm = lv.goal ? (lv.goal.type === 'survive' ? ' · 撑 ' + lv.goal.time + ' 息'
      : (lv.goal.type === 'hold' ? ' · 守 ' + lv.goal.time + ' 息' : ' · 点杀一人')) : '';
    var meta = Math.round(lv.arena.w) + '×' + Math.round(lv.arena.h) + ' 战场 · ' + lv.waves.length + ' 波' +
      (lv.boss ? ' · 主将坐镇' : '') + gm;
    text(meta, px + pw / 2, py + 96, 11, 'rgba(104,80,46,0.95)', 'center');
    var linesY = py + (land ? 108 : 120);
    for (var i = 0; i < lines.length; i++) {
      text(lines[i], px + pw / 2, linesY + i * lineH, land ? 12 : 13, '#312414', 'center');
    }
    if (hl.length) {
      var hy = linesY + lines.length * lineH + 4;
      ctx.save();
      ctx.fillStyle = 'rgba(126,92,40,0.14)';
      roundRect(px + 16, hy - 13, pw - 32, hl.length * hlH + 14, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(138,90,18,0.85)';
      ctx.fillRect(px + 16, hy - 13, 3, hl.length * hlH + 14);
      ctx.restore();
      for (var j = 0; j < hl.length; j++) {
        text(hl[j], px + pw / 2, hy + j * hlH, 12, '#6b4413', 'center');
      }
    }
    /* 副将点将卡：战前选一位上阵，选中金框、副将色名牌 */
    var ab = g.ui.allyBtns;
    if (ab && ab.length) {
      var sel = allyMod.allyIndex(g.state.allyId);
      var rowMid = (ab[0].rect.x + ab[ab.length - 1].rect.x + ab[ab.length - 1].rect.w) / 2;
      text('副将 · 援护', rowMid, ab[0].rect.y - 11, 12, 'rgba(233,237,247,0.85)', 'center',
        { stroke: 'rgba(0,0,0,0.6)', strokeWidth: 3 });
      for (var ai = 0; ai < ab.length; ai++) {
        var allyC = allyMod.ALLIES[ai];
        var rc2 = ab[ai].rect;
        var isSel = ai === sel;
        panel(rc2, isSel ? 0.94 : 0.7);
        if (isSel) {
          ctx.save();
          ctx.strokeStyle = PAL.gold;
          ctx.lineWidth = 2;
          ctx.strokeRect(rc2.x + 1, rc2.y + 1, rc2.w - 2, rc2.h - 2);
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = allyC.color;
        ctx.fillRect(rc2.x + 4, rc2.y + 4, rc2.w - 8, 2.5);
        ctx.restore();
        text(allyC.name, rc2.x + rc2.w / 2, rc2.y + 21, 14, isSel ? PAL.gold : PAL.ink, 'center');
        text(allyC.title, rc2.x + rc2.w / 2, rc2.y + 39, 10.5, isSel ? PAL.amber : PAL.dim, 'center');
        text(allyC.desc, rc2.x + rc2.w / 2, rc2.y + 54, 9, 'rgba(233,237,247,0.72)', 'center');
      }
    }
    button(g.ui.go, lv.boss ? '挑战主将' : '进入战场', null, 'primary');
    button(g.ui.back, '返回选关', null);
  }

  var RULES = [
    ['点按地面', '移动到该点，沿途亡灵自动出镗（三段连击）'],
    ['长按 → 松手', '蓄力满 0.62s 施放旋镗连斩，可破骨卫护甲'],
    ['双击', '翻滚闪避，期间无敌'],
    ['滑动', '瞬移：路径上小怪当场湮灭，精英重创'],
    ['能量满 + 滑动', '释放大招「飞虎裂车」，或点按左下能量球'],
    ['连击', '2.6s 内连续命中提升倍率，受击清零'],
    ['掉落', '绿色恢复生命，蓝色补充灵气']
  ];

  function drawRules(g) {
    dim(0.62);
    text('操作说明', r.W / 2, g.safeTop + 50, 24, PAL.ink, 'center', { stroke: 'rgba(0,0,0,0.6)', strokeWidth: 4 });
    text('点按落点选在亡灵身后，比追着砍省力', r.W / 2, g.safeTop + 74, 11, PAL.dim, 'center');
    var land = g.ui && g.ui.land;
    /* 横屏：双列分栏（7 条 ≈ 4+3），面板矮一半；竖屏维持单列长条 */
    var cols = land ? 2 : 1;
    var half = Math.ceil(RULES.length / cols);
    var pw = land ? Math.min(r.W - 32, 720) : Math.min(r.W - 32, 340);
    var px = (r.W - pw) / 2;
    var py = g.safeTop + 92;
    var colW = (pw - 36 - (cols - 1) * 22) / cols;
    var heights = [];
    var total = 14;
    for (var q = 0; q < RULES.length; q++) {
      var ln = wrapLines(RULES[q][1], 17).length;
      heights.push(18 + ln * 16);
    }
    var colHeights = [0, 0];
    for (var cI = 0; cI < cols; cI++) {
      for (var rI = 0; rI < half; rI++) {
        var idx = cI * half + rI;
        if (idx < RULES.length) colHeights[cI] += heights[idx] + 12;
      }
    }
    total = 14 + Math.max(colHeights[0], colHeights[1]) - 12 + 6;
    panel(rect(px, py, pw, total), 0.94);
    for (var cJ = 0; cJ < cols; cJ++) {
      var cx0 = px + 18 + cJ * (colW + 22);
      var y = py + 12;
      for (var i2 = 0; i2 < half; i2++) {
        var idx2 = cJ * half + i2;
        if (idx2 >= RULES.length) break;
        if (i2) {
          ctx.save();
          ctx.strokeStyle = 'rgba(233,237,247,0.09)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx0, y);
          ctx.lineTo(cx0 + colW - 14, y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = PAL.trim;
        ctx.fillRect(cx0, y + 6, 3, heights[idx2] - 14);
        ctx.restore();
        text(RULES[idx2][0], cx0 + 10, y + 13, 13, PAL.gold, 'left');
        var lines2 = wrapLines(RULES[idx2][1], 17);
        for (var j2 = 0; j2 < lines2.length; j2++) {
          text(lines2[j2], cx0 + 10, y + 32 + j2 * 16, 11.5, 'rgba(233,237,247,0.86)', 'left');
        }
        y += heights[idx2] + 12;
      }
    }
    button(g.ui.close, '知道了', null, 'primary');
  }

  /* 金币强化商店：羊皮长板列 6 条升级线。整行可点：买得起亮金色、
   * 买不起压灰、满级写「大成」。金币牌贴在板头，进出都看得清家底。 */
  function drawShop(g) {
    dim(0.58);
    /* 横屏：标题/副题压左侧一列（布局里页签居中、军资牌+返回在右），竖屏仍居中 */
    var land = g.ui && g.ui.land;
    text('军备库', land ? 16 : r.W / 2, g.safeTop + (land ? 34 : 34), land ? 20 : 24,
      PAL.ink, land ? 'left' : 'center', { stroke: 'rgba(0,0,0,0.6)', strokeWidth: 4 });
    text('强化的花钱，勾玉的拼脸——两条都算真本事', land ? 16 : r.W / 2,
      g.safeTop + (land ? 58 : 56), 10.5, PAL.dim, land ? 'left' : 'center');

    var gd = g.ui.shopGold;
    if (gd) {
      panel(gd, 0.80);
      text('军资 ' + g.state.gold + ' 文', gd.x + gd.w / 2, gd.y + gd.h / 2 - 2, 17, PAL.gold, 'center');
      text(g.shopTab === 'magatama'
        ? ('背包 ' + g.state.magatama.bag.length + '/' + magatamaMod.BAG_CAP + ' · 上阵 ' + g.state.magatama.worn.length + '/' + magatamaMod.WORN_CAP)
        : ('已修 ' + g.upgrades.totalLevels() + ' 级 · 生效于下一场战斗'),
        gd.x + gd.w / 2, gd.y + gd.h / 2 + 14, 10, PAL.dim, 'center');
    }

    /* 页签：金币强化 / 勾玉 */
    var tabs = g.ui.shopTabs || [];
    var tabNames = ['金币强化', '勾玉'];
    for (var ti = 0; ti < tabs.length; ti++) {
      var tr = tabs[ti];
      var on = (g.shopTab === 'magatama' ? 1 : 0) === ti;
      panel(tr, on ? 0.95 : 0.66);
      text(tabNames[ti], tr.x + tr.w / 2, tr.y + tr.h / 2 + 1, 14,
        on ? PAL.gold : 'rgba(233,237,247,0.6)', 'center');
      if (on) {
        ctx.save();
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tr.x + 0.5, tr.y + 0.5, tr.w - 1, tr.h - 1);
        ctx.restore();
      }
    }

    if (g.shopTab === 'magatama') drawGemPage(g);
    else drawUpgradePage(g);
    button(g.ui.back, '返回', null);
  }

  function drawUpgradePage(g) {
    var items = g.ui.shopItems || [];
    for (var i = 0; i < items.length; i++) {
      var up = UPGRADES[i];
      if (!up || up.id !== items[i].id) continue;
      var rc = items[i].rect;
      var lv = g.upgrades.levelOf(up.id);
      var maxed = lv >= up.max;
      var cost = g.upgrades.costOf(up.id);
      var afford = !maxed && g.state.gold >= cost;
      panel(rc, maxed ? 0.62 : (afford ? 0.92 : 0.74));
      /* 左侧等级竖条：修满金条，未满铁条 */
      ctx.save();
      ctx.fillStyle = maxed ? PAL.gold : 'rgba(233,237,247,0.35)';
      ctx.fillRect(rc.x + 4, rc.y + 8, 3, rc.h - 16);
      ctx.restore();
      text(up.name, rc.x + 16, rc.y + 16, 14, maxed ? PAL.gold : PAL.ink, 'left');
      text(up.desc, rc.x + 16, rc.y + 38, 10.5, 'rgba(233,237,247,0.80)', 'left');
      text('Lv.' + lv + '/' + up.max, rc.x + rc.w - 76, rc.y + 16, 11,
        lv > 0 ? PAL.gold : PAL.dim, 'right');
      if (maxed) {
        text('大成', rc.x + rc.w - 16, rc.y + 36, 13, PAL.gold, 'right');
      } else {
        text(cost + ' 文', rc.x + rc.w - 16, rc.y + 36, 13,
          afford ? PAL.amber : 'rgba(233,237,247,0.45)', 'right');
      }
    }
  }

  /* 勾玉页：上阵 3 槽（金字描边）+ 背包 12 格 + 分解未上阵。
   * 点背包格 = 上阵/卸下；上阵满员时点新格换下最早上阵的那枚。 */
  function drawGemPage(g) {
    var col = g.state.magatama;
    function gemByUid(uid) {
      for (var i = 0; i < col.bag.length; i++) {
        if (col.bag[i].uid === uid) return col.bag[i];
      }
      return null;
    }
    function drawGemCell(rc, gem, worn, slotLabel) {
      if (!gem) {
        panel(rc, 0.5);
        text(slotLabel || '空', rc.x + rc.w / 2, rc.y + rc.h / 2, 10, PAL.dim, 'center');
        return;
      }
      panel(rc, worn ? 0.94 : 0.72);
      ctx.save();
      ctx.fillStyle = magatamaMod.RAR_COLORS[gem.rar];
      ctx.fillRect(rc.x + 3, rc.y + 3, rc.w - 6, 2.5);
      if (worn) {
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1);
      }
      ctx.restore();
      text('勾玉 ' + magatamaMod.RAR_NAMES[gem.rar], rc.x + rc.w / 2, rc.y + 14,
        rc.w > 60 ? 11.5 : 9.5, magatamaMod.RAR_COLORS[gem.rar], 'center');
      if (rc.w > 60) {
        /* 上阵槽：词条全列；背包格小，只画条数 */
        for (var a = 0; a < gem.affixes.length; a++) {
          text(magatamaMod.affixText(gem.affixes[a]), rc.x + 8, rc.y + 30 + a * 13, 10,
            'rgba(233,237,247,0.85)', 'left');
        }
      } else {
        text(gem.affixes.length + '词条', rc.x + rc.w / 2, rc.y + rc.h / 2 + 8, 8.5,
          worn ? PAL.gold : 'rgba(233,237,247,0.6)', 'center');
      }
    }

    var wornRects = g.ui.gemWorn || [];
    var wornUids = col.worn;
    for (var w = 0; w < wornRects.length; w++) {
      var gem = wornUids.length > w ? gemByUid(wornUids[w]) : null;
      drawGemCell(wornRects[w], gem, !!gem, '上阵 ' + (w + 1));
    }
    var bagRects = g.ui.gemBag || [];
    for (var b = 0; b < bagRects.length; b++) {
      var bg = col.bag[b] || null;
      var isWorn = bg && col.worn.indexOf(bg.uid) >= 0;
      drawGemCell(bagRects[b], bg, isWorn);
    }
    text('点背包格上阵 / 卸下 · 上阵满时换下最早上阵的一枚', r.W / 2,
      bagRects.length ? bagRects[bagRects.length - 1].y + bagRects[bagRects.length - 1].h + 14 : r.H * 0.7,
      10, PAL.dim, 'center');
    var sv = g.ui.gemSalvage;
    if (sv) {
      var unworn = 0;
      for (var s = 0; s < col.bag.length; s++) {
        if (col.worn.indexOf(col.bag[s].uid) < 0) unworn++;
      }
      panel(sv, unworn > 0 ? 0.9 : 0.6);
      text(unworn > 0 ? ('分解未上阵 ×' + unworn + '（换成军资）') : '没有可分解的勾玉',
        sv.x + sv.w / 2, sv.y + sv.h / 2 + 1, 12.5,
        unworn > 0 ? PAL.amber : PAL.dim, 'center');
    }
  }

  function drawPause(g) {
    dim(0.66);
    var pw = Math.min(r.W - 72, 300), px = (r.W - pw) / 2, py = r.H * 0.28;
    panel(rect(px, py, pw, 96), 0.95);
    text('暂停', px + pw / 2, py + 38, 30, PAL.ink, 'center', { stroke: 'rgba(0,0,0,0.7)', strokeWidth: 5 });
    text('亡灵仍在等待', px + pw / 2, py + 68, 12, PAL.dim, 'center');
    button(g.ui.resume || rect(r.W / 2 - 110, r.H * 0.48, 220, 54), '继续战斗', null, 'primary');
    button(g.ui.quit || rect(r.W / 2 - 110, r.H * 0.48 + 64, 220, 46), '退出到选关', null);
  }

  /* 局内祝福三选一：清一波换一张。牌按稀有度着色（普通铁/稀有蓝/史诗金），
   * 叠过层的描述后面带 ×n——构筑叠了多少层一眼可读。 */
  function drawBless(g) {
    dim(0.62);
    text('战功·请择一', r.W / 2, g.safeTop + 40, 21, PAL.ink, 'center', { stroke: 'rgba(0,0,0,0.6)', strokeWidth: 4 });
    text('第 ' + (g.waveIndex + 1) + ' 波已清 · 此福仅当局生效', r.W / 2, g.safeTop + 62, 11, PAL.dim, 'center');
    var cards = g.blessPick && g.blessPick.cards;
    if (!cards) return;
    var rects = g.ui.blessCards;
    for (var i = 0; i < cards.length; i++) {
      var b = cards[i];
      var rc = rects && rects[i];
      if (!rc) continue;
      var rarColor = blessingsMod.RAR_COLORS[b.rar] || blessingsMod.RAR_COLORS[0];
      var stacks = (g.blessStacks && g.blessStacks[b.id]) || 0;
      /* 牌面：暗色板 + 稀有度顶条 + 名称/描述/稀有度 */
      ctx.save();
      ctx.globalAlpha = 0.94;
      panel(rc, 0.92);
      ctx.fillStyle = rarColor;
      ctx.fillRect(rc.x + 6, rc.y + 6, rc.w - 12, 3);
      ctx.restore();
      text(blessingsMod.RAR_NAMES[b.rar], rc.x + rc.w / 2, rc.y + 22, 10.5, rarColor, 'center');
      text(b.name, rc.x + rc.w / 2, rc.y + 48, 15.5, PAL.ink, 'center', { stroke: 'rgba(0,0,0,0.5)', strokeWidth: 3 });
      /* 描述逐行折：牌宽不够长句，两行折完史诗描述也不出框 */
      var words = b.desc.split('，');
      for (var wi = 0; wi < words.length && wi < 3; wi++) {
        text(words[wi], rc.x + rc.w / 2, rc.y + 76 + wi * 16, 10.5, 'rgba(233,237,247,0.85)', 'center');
      }
      if (stacks > 0) {
        text('已叠 ' + stacks + ' 层', rc.x + rc.w / 2, rc.y + rc.h - 10, 10, PAL.gold, 'center');
      } else {
        text('点此择定', rc.x + rc.w / 2, rc.y + rc.h - 10, 10, PAL.dim, 'center');
      }
    }
  }

  function drawResult(g) {
    var res = g.result;
    if (!res) return;
    dim(0.68);
    var isWin = res.win;
    /* 结算标题跟着关卡目标走：守点章打完地上还站着亡灵，写「战场已清」是在撒谎。 */
    var goal = g.goal;
    var gk = goal ? goal.type : 'kill';
    var head = isWin
      ? (gk === 'survive' ? '撑到天明' : (gk === 'hold' ? '阵地未失' : (gk === 'assassin' ? '首级已悬' : '战场已清')))
      : (gk === 'survive' ? '未能撑住' : (gk === 'hold' ? '阵地失守' : (gk === 'assassin' ? '目标未诛' : '壮烈未竟')));
    brushText(head, r.W / 2, r.H * 0.3, Math.min(34, r.W * 0.088),
      isWin ? '#7a3a10' : '#6d1610', { fill2: isWin ? '#e8a53a' : '#c8402e', ink: 0.18 });
    text(res.mode === 'endless' ? ('极限模式 · 撑到第 ' + res.wave + ' 波')
      : ('第 ' + res.level + ' 章 · ' + res.name + (goal ? ' · ' + (goal.label || '军令') : '')),
      r.W / 2, r.H * 0.3 + 32, 12.5, 'rgba(226,214,188,0.85)', 'center');

    var rows = [
      ['得分', res.score],
      ['最高连击', res.combo],
      ['斩亡灵', res.kills],
      ['金币', res.gold],
      ['用时', res.time + 's' + (res.win && g.mode === 'story' ? ' / 线 ' + res.par + 's' : '')],
      ['评价', res.rank + (res.points !== undefined ? '（' + res.points + '）' : '')]
    ];
    var pw = Math.min(r.W - 60, 300);
    var panel2 = g.ui.resultPanel || { x: (r.W - pw) / 2, y: r.H * 0.38, w: pw, h: rows.length * 26 + 18 };
    parchment(panel2);
    for (var i = 0; i < rows.length; i++) {
      var ry = panel2.y + 28 + i * 26;
      if (i) {
        ctx.save();
        ctx.strokeStyle = 'rgba(74,50,22,0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(panel2.x + 18, ry - 13);
        ctx.lineTo(panel2.x + panel2.w - 18, ry - 13);
        ctx.stroke();
        ctx.restore();
      }
      text(String(rows[i][0]), panel2.x + 20, ry, 12, 'rgba(96,72,38,0.95)', 'left');
      text(String(rows[i][1]), panel2.x + panel2.w - 20, ry, i === rows.length - 1 ? 14.5 : 13,
        i === rows.length - 1 ? '#8a5a12' : '#2b1f12', 'right');
    }
    if (res.win && g.mode === 'story') {
      /* 三星的两条硬条件写在面板上：星级一改成就条件，光给三颗星没人知道差在哪。
       * 第三颗给"快"或"狠"两条路——后期章节残血通关是常态，
       * 只卡血量的话第七章第八章的三星根本不存在。 */
      var cy2 = panel2.y + rows.length * 26 + 22;
      /* 第三颗星的文案跟着目标走：守点章没有"快"可言，写「用时在线内」是在骗人 */
      var gk = g.goal ? g.goal.type : 'kill';
      var fastLabel = gk === 'hold' ? '圈中过半' : (gk === 'survive' ? '斩首够数' : '用时在线内');
      var chips = [['余血过半', res.condHp], [fastLabel, res.condFast], ['连击三十五', res.condCombo]];
      for (var ci = 0; ci < chips.length; ci++) {
        text((chips[ci][1] ? '✓ ' : '· ') + chips[ci][0], panel2.x + 18 + ci * 88, cy2, 10.5,
          chips[ci][1] ? '#2f6b46' : 'rgba(96,72,38,0.55)', 'left');
      }
      var ey = cy2 + 24;
      text(g.levelIndex < levelsMod.LEVEL_COUNT ? ('第 ' + (g.levelIndex + 1) + ' 章已解锁') : '全章已定',
        panel2.x + 20, ey, 12, '#2f6b46', 'left');
      for (var si = 0; si < 3; si++) {
        drawStar(panel2.x + panel2.w - 20 - (2 - si) * 17, ey - 4, 7, si < (res.stars || 1));
      }
    }
    if (g.mode === 'endless' && g.endlessResult && g.endlessResult.newBest) {
      text('新纪录！', r.W / 2, panel2.y + rows.length * 26 + 26, 14, '#8a5a12', 'center');
    }

    var primaryLabel = res.win
      ? (g.mode === 'endless' ? '再来一局' : (g.levelIndex < levelsMod.LEVEL_COUNT ? '下一章节' : '返回选关'))
      : '重整再战';
    if (g.ui.primary) button(g.ui.primary, primaryLabel, null, 'primary');
    if (g.ui.secondary) button(g.ui.secondary, '章节选关', null);
    if (g.ui.tertiary) button(g.ui.tertiary, res.win ? '重新挑战' : '极限模式', null);
  }

  /* ---------- 主入口 ---------- */
  r.draw = function (dt, g) {
    viewG = g;
    r.t += dt;
    ambientFx(g, dt);
    /* 补间和弹簧都按秒积分，卡顿帧要把 dt 夹住，否则一帧跳过头整个姿态会甩飞 */
    poseDt = M.clamp(dt || 1 / 60, 1 / 240, 1 / 20);
    samplePlayer(g.player);
    r.W = g.viewW;
    r.H = g.viewH;
    ctx.clearRect(0, 0, r.W, r.H);
    r.horizon = horizonFor(g.arena);
    drawBackdrop(g);

    var active = g.scene === 'battle' && !!g.arena && !!g.player;
    /* 标题、选关、说明交给背景画撑场面，战场模型只留给引子和战斗——
     * 再叠一块石板就把整张画埋了，按钮也显得没有落点。 */
    var diorama = active || g.scene === 'brief';
    /* 场景切走时替身也得把寿命走完，不然回战场会看见半截倒地动画 */
    if (deathBodies.length && !diorama) stageDeathBodies(dt, null);
    var viewArena = diorama ? ((active || g.scene === 'brief') ? g.arena : (g.showcase || g.arena)) : null;
    var vctx = viewArena ? { arena: viewArena, battle: active } : null;
    var cp = camPunch(g);
    if (vctx) {
      pushPunch(cp);
      drawScenery(vctx, themeOf(viewArena.theme));
      drawGround(vctx);
      drawNearScenery(vctx, themeOf(viewArena.theme));
      popPunch(cp);
    }

    if (g.scene === 'title') {
      drawTitle(g);
      return;
    }
    if (g.scene === 'rules') {
      drawRules(g);
      return;
    }

    /* 战斗/选关/引子都把战场作为背景，视觉更连贯 */
    if ((g.scene === 'brief' || active) && g.arena && g.player) {
      pushPunch(cp);
      drawPortals(g);
      drawGoalZone(g);
      drawAoes(g);
      drawDecals(g);
      drawRings(g, true);
      drawMarks(g, dt);

      var list = [];
      drawObstacles(g, list);
      if (active || g.scene === 'brief') {
        drawPickups(g, list);
        drawProjectiles(g, list);
        for (var i = 0; i < g.enemies.length; i++) {
          (function (e) {
            sampleMotion(e, dt);
            var fn = DRAWERS[e.type] || corpseDraw;
            list.push({ depth: iso.depth(e.x, e.y) + (e.flying ? 0.9 : 0.2), draw: function () {
              if (!drawEnemyBillboard(e)) fn(e);
            } });
          })(g.enemies[i]);
        }
        stageDeathBodies(dt, list);
        list.push({ depth: iso.depth(g.player.x, g.player.y) + 0.3, draw: function () { drawPlayer(g); } });
        /* 副将演出：只是渲染侧的影子，站位在主角旁半步，深度略压主角 */
        if (g.allyState && g.allyState.active) {
          var as = g.allyState;
          list.push({ depth: iso.depth(as.x, as.y) + 0.35, draw: function () { drawAllyActor(g, as); } });
        }
      }
      list.sort(function (a, b) { return a.depth - b.depth; });
      for (var k = 0; k < list.length; k++) {
        if (list[k].draw) list[k].draw();
      }
      if (active) drawEnemyHealth(g);
      popPunch(cp);
      if (active) {
        pushPunch(cp);
        drawArcs(g);
        drawRings(g, false);
        drawParticles(g);
        drawTexts(g);
        drawOffscreenMarkers(g);
        popPunch(cp);
        /* 主将换阶段的特写：先落黑条，再画 HUD——血条和招式提示不能被演出盖住；
         * 低血红晕排在最后，残血这件事永远压过一段动画。 */
        if (!g.paused && !g.outcome) drawPhaseCut(dt);
        drawHud(g, dt);
      }
    }

    /* 受击红晕 */
    if (active && g.player && g.player.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = M.clamp(g.player.hitFlash / 0.28, 0, 1) * 0.45;
      var vg = ctx.createRadialGradient(r.W / 2, r.H / 2, r.H * 0.25, r.W / 2, r.H / 2, r.H * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, '#c02a22');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, r.W, r.H);
      ctx.restore();
    }
    if (active && g.flash > 0) {
      ctx.save();
      ctx.globalAlpha = M.clamp(g.flash / 0.5, 0, 1) * 0.7;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, r.W, r.H);
      ctx.restore();
    }

    if (g.scene === 'shop') drawShop(g);
    if (g.scene === 'select') drawSelect(g);
    if (g.scene === 'brief') drawBrief(g);
    if (g.scene === 'battle' && g.paused && !g.outcome) drawPause(g);
    if (g.scene === 'battle' && g.blessPick && !g.paused && !g.outcome) drawBless(g);
    if (g.scene === 'battle' && g.outcome && g.outcomeAt > 0.7) drawResult(g);
  };

  r.rect = rect;
  return r;
}

module.exports = { createRenderer: createRenderer, PAL: PAL, THEMES: THEMES };
