'use strict';
/* 位图素材：清单 + 异步加载 + 就绪查询。
 * 渲染层每次都走 assets.get()，拿不到就退回矢量绘制，
 * 所以素材缺失只会让画面变朴素，不会白屏，也不会影响模拟与判定。 */

var IMG_ROOT = 'assets/img/';

/* 序列帧图集走微信分包：一张 12 格图集 470-520 KB，主包 4 MB 装不下几张。
 * 分包里的文件在 wx.loadSubpackage 成功之前读不到，所以 preload 分两趟，
 * 平台层拿到回调后再喊 preloadSub('anim')。浏览器端路径同源，直接预载即可。 */
var SUB_ROOTS = { anim: 'subpkg/anim/' };

/* 浏览器端素材缓存戳：素材文件被替换后浏览器可能仍用旧缓存（启发式缓存不回源），
 * 表现就是"明明换了图还是老样子"。改动素材后 bump 这个版本号即可强制刷新。
 * 微信端 window 不存在，路径保持原样（分包路径带 query 会加载失败）。 */
var ASSET_VERSION = '20261211a';

var MANIFEST = {
  ground: { file: 'ground_stone.jpg' },
  panel: { file: 'panel.jpg' },
  backdrop: { file: 'backdrop.jpg' },
  portrait: { file: 'portrait.jpg' },
  bossZhang: { file: 'boss_zhang.jpg' },
  bossLu: { file: 'boss_lu.jpg' },
  /* 战场 billboard 立绘：绿幕生成后由 .tmp_shots/pack.html 抠成带 alpha 的 PNG。
   * 渲染层拿不到就自动退回矢量画法，所以这套缺哪个都不会崩。 */
  unit_xiahou: { file: 'unit_xiahou.png' },
  unit_corpse: { file: 'unit_corpse.png' },
  unit_runner: { file: 'unit_runner.png' },
  unit_thrower: { file: 'unit_thrower.png' },
  unit_wraith: { file: 'unit_wraith.png' },
  unit_brute: { file: 'unit_brute.png' },
  unit_summoner: { file: 'unit_summoner.png' },
  unit_bossZhang: { file: 'unit_boss_zhang.png' },
  unit_bossLu: { file: 'unit_boss_lu.png' },
  /* 骨架零件图集：384x576，4x2 槽位（头/躯干/双臂/双腿/武器/披风）。
   * 由 .tmp_shots/pack.html 的 packRig() 从 AI 拆解图切出来，槽位与 js/rig.js 对齐。
   * 缺哪张就退回上面的单张立绘，再缺就退回矢量画法。 */
  rig_xiahou: { file: 'rig_xiahou.png' },
  rig_corpse: { file: 'rig_corpse.png' },
  rig_runner: { file: 'rig_runner.png' },
  rig_thrower: { file: 'rig_thrower.png' },
  rig_wraith: { file: 'rig_wraith.png' },
  rig_brute: { file: 'rig_brute.png' },
  rig_summoner: { file: 'rig_summoner.png' },
  rig_bossZhang: { file: 'rig_boss_zhang.png' },
  rig_bossLu: { file: 'rig_boss_lu.png' },
  /* 三头身主角的 8 方向头板块：和零件图集同构的 384x576 4x2 格，
   * 每格一个朝向的头（0 正 / 1 右前 / 2 右侧 / 3 右后 / 4 背 / 5 左后 / 6 左侧 / 7 左前）。
   * 缺它就用零件图集里那个固定朝向的头，正背面会被横向压扁得难看。 */
  head_xiahou: { file: 'head_xiahou.png' },
  /* 特效图集：32 格 128px，来自 Kenney Particle Pack（CC0，可商用）。
   * 由 .tmp_shots/pack_fx.py 重着色后拼成一张 1024x512，槽位顺序见 js/render.js 的 FX_SLOTS。
   * 拿不到就是纯矢量特效，判定与数值一位都不动。 */
  fxParticle: { file: 'fx_particle.png' },
  /* 主角横扫序列帧：可灵图生视频 5s/24fps 抽 12 帧，魔色键抠像 + 脚底锚定，
   * 由 .tmp_shots/pack_anim.py 拼成 1280x624（4x3 格，格 320x208）。
   * 拿不到就整条退回骨骼画法，判定与数值一位都不动。 */
  animSweep: { file: 'anim_xiahou_sweep.png', sub: 'anim' },
  /* 主角大招序列帧：同一条管线，但整段用同一个比例（.tmp_shots/pack_clip.py）——
   * 大招把戟举过头顶，按每帧包围盒归一化就成了"兵器一举人就缩水"。
   * 1472x720（4x3 格，格 368x240），拿不到照样退回骨骼。 */
  animUlt: { file: 'anim_xiahou_ult.png', sub: 'anim' },
  /* 主角走路序列帧：即梦图生视频 5s 抽 12 帧的原地行走循环。
   * 背景被模型从品红漂成了大红，所以抠像走的是"与画面边框连通的近色区"而不是固定色值
   * （按色值键会把同族的大红披风啃掉），见 .tmp_shots/vidcheck.py 的 key_auto()。
   * 768x624（4x3 格，格 192x208），拿不到照样退回骨骼。 */
  animWalk: { file: 'anim_xiahou_walk.png', sub: 'anim' },
  /* 主角待机序列帧：同一条即梦管线，原地呼吸+披风摆动 12 帧循环，
   * 戟的扛法和走路那套一致，走停切换才不会再跨画法。768x624（4x3 格，格 192x208）。 */
  animIdle: { file: 'anim_xiahou_idle.png', sub: 'anim' },
  /* 主角翻滚序列帧：Vidu 图生视频 5s 抽 12 帧（团身→整圈→落地低架）。
   * 全段一个比例、按质心锚定，见 .tmp_shots/pack_clip.py 的 centroid/max 两个开关。
   * 1088x672（4x3 格，格 272x224），拿不到照样退回骨骼。 */
  animRoll: { file: 'anim_xiahou_roll.png', sub: 'anim' },
  /* 主角旋斩序列帧：海螺（MiniMax H3）首帧驱动，16:9 横幅种子——竖幅装不下水平挥砍，
   * 上一版 768 宽的竖帧有 10/24 帧兵器被画面边裁掉。
   * 1408x672（4x3 格，格 352x224），拿不到照样退回骨骼。 */
  animSpin: { file: 'anim_xiahou_spin.png', sub: 'anim' },
  /* 主角死亡序列帧：即梦 1.0 Fast，低头→跪→半身→扑倒，长戟脱手落地，12 格。
   * 1024x672（4x3 格，格 256x224），拿不到照样退回骨骼的三段式倒下。 */
  animDead: { file: 'anim_xiahou_dead.png', sub: 'anim' },
  /* 主角蓄力序列帧：即梦 1.0 Fast，双脚钉地、戟举到位后紧绷撑住的微颤循环。
   * 896x720（4x3 格，格 224x240），拿不到照样退回骨骼的前倾架势。 */
  animCharge: { file: 'anim_xiahou_charge.png', sub: 'anim' },
  /* 主角正面/背面四张：视频站额度见底后改走"散图关键帧"这条路 ——
   * 每个状态出 6 张 ImageGen 关键帧（一律以已定稿的种子做图到图，只改姿势），
   * 站立用 ping-pong、走路用 2 倍停留展开成 12 格，见 .tmp_shots/pack_poses.py。
   * 面向镜头时不再退回骨骼，转身那一下的缩放跳变就是从这里开始消失的。 */
  animFIdle: { file: 'anim_xiahou_fidle2.png', sub: 'anim' },
  animFWalk: { file: 'anim_xiahou_fwalk2.png', sub: 'anim' },
  animBIdle: { file: 'anim_xiahou_bidle2.png', sub: 'anim' },
  animBWalk: { file: 'anim_xiahou_bwalk2.png', sub: 'anim' },
  /* 主角正面/背面战斗十二张：同一条散图关键帧路（每态 5 张，唯一父本 = 已定稿种子）。
   * 出镗/大招/翻滚/死亡是一次性动作，用单调展开（once）铺 12 格，末格 = 收势/扑倒定格；
   * 蓄力/旋斩在游戏里绕圈播，用周期 2n-2 的往复环（cycle）拼成首尾无缝的循环。
   * 九个状态在正/背面全都吃图集，不再有退回骨骼的那一带（见 render.js animClipOf）。 */
  animFSweep: { file: 'anim_xiahou_fsweep.png', sub: 'anim' },
  animFUlt: { file: 'anim_xiahou_fult.png', sub: 'anim' },
  animFRoll: { file: 'anim_xiahou_froll.png', sub: 'anim' },
  animFSpin: { file: 'anim_xiahou_fspin.png', sub: 'anim' },
  animFCharge: { file: 'anim_xiahou_fcharge.png', sub: 'anim' },
  animFDead: { file: 'anim_xiahou_fdead.png', sub: 'anim' },
  animBSweep: { file: 'anim_xiahou_bsweep.png', sub: 'anim' },
  animBUlt: { file: 'anim_xiahou_bult.png', sub: 'anim' },
  animBCharge: { file: 'anim_xiahou_bcharge.png', sub: 'anim' },
  animBDead: { file: 'anim_xiahou_bdead.png', sub: 'anim' },
  animBRoll: { file: 'anim_xiahou_broll.png', sub: 'anim' },
  animBSpin: { file: 'anim_xiahou_bspin.png', sub: 'anim' }
};

function createAssets(host) {
  host = host || {};
  var a = { host: host, items: {}, state: {} };

  function loadOne(key) {
    if (a.state[key]) return;
    if (typeof host.createImage !== 'function') { a.state[key] = 'failed'; return; }
    var im = null;
    try { im = host.createImage(); } catch (e) { im = null; }
    if (!im) { a.state[key] = 'failed'; return; }
    a.state[key] = 'loading';
    im.onload = function () { a.items[key] = im; a.state[key] = 'ready'; };
    im.onerror = function () { a.state[key] = 'failed'; };
    var url = (MANIFEST[key].sub ? SUB_ROOTS[MANIFEST[key].sub] : IMG_ROOT) + MANIFEST[key].file;
    if (typeof window !== 'undefined' && window.location) {
      url += (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + ASSET_VERSION;
    }
    im.src = url;
  }

  /* 平台层在启动时调用一次；缺哪个就只加载剩下的，不阻塞首帧。
   * sub 传名字则只加载该分包里的条目（分包没下完之前调用是白调，图会 onerror）。 */
  a.preload = function (sub) {
    for (var k in MANIFEST) {
      if (!Object.prototype.hasOwnProperty.call(MANIFEST, k)) continue;
      if ((MANIFEST[k].sub || null) !== (sub || null)) continue;
      loadOne(k);
    }
    return a;
  };

  a.get = function (key) {
    return a.state[key] === 'ready' ? a.items[key] : null;
  };

  a.count = function () {
    var ready = 0, total = 0;
    for (var k in MANIFEST) {
      if (!Object.prototype.hasOwnProperty.call(MANIFEST, k)) continue;
      total++;
      if (a.state[k] === 'ready') ready++;
    }
    return { ready: ready, total: total };
  };

  return a;
}

module.exports = { createAssets: createAssets, MANIFEST: MANIFEST, IMG_ROOT: IMG_ROOT, SUB_ROOTS: SUB_ROOTS };
