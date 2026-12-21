'use strict';
/* 斜45°等距投影。
 * 世界坐标以"格"为单位（连续浮点），x 向右后、y 向左后；屏幕坐标是逻辑像素（已除以 dpr）。
 * 约定：tileH = tileW * ISO_K。ISO_K=0.5 是常见 2:1 假等距（俯角约30°），
 * 在竖屏里菱形只能铺到半屏高；0.707 才是真正的 45° 俯角，菱形更高、角色更有分量。 */

var BASE_TILE_W = 92;
var MIN_TILE_W = 50, MAX_TILE_W = 150;
var ISO_K = 0.7;        /* 纵向压缩比：tileH / tileW */
var FILL_H = 0.84;      /* 场地菱形纵向占据视口的比例 */
var OVERFLOW_H = 1.75;  /* 菱形纵向至少要是视口的这么多倍，保证四条边都在画面外。
                         * 场地扩到 20 格之后这条不再是主控：它只负责"别露出台边"，
                         * 真正的取景下限是 HERO_FILL——角色大小由视口高度定，
                         * 战场再大也只是镜头多走几步。 */
var MIN_VISIBLE = 0.22; /* 横向至少能看到的场地跨度比例。原版是清版动作，
                         * 一屏看得见 8 格对角、来敌靠边缘箭头预告，比"整张图都在画面里"重要。 */
var UNIT_REF = 92;      /* 角色按这个瓦片尺度设计；镜头拉远时用它换算回视觉大小 */
var HERO_FILL = 0.205;  /* 主角身高占视口高度的比例（原版清版动作的读数）。
                         * 取景必须由"角色该有多大"倒推，不能让场地大小说了算：
                         * 只按场地溢出算，战场每扩一圈镜头就退一档，扩到 20 格时
                         * 李存孝缩成屏幕中间一个 60 像素的点，骨架、朝向、三段镗
                         * 全在白费劲——玩家根本看不见动作。 */
var KEEP_TOP = 170;     /* 玩家脚底距视口顶的最小距离：上面那一条是 HUD */
var KEEP_BOTTOM = 150;  /* 同理，底部让给首领血条 */
var KEEP_SIDE = 56;     /* 左右让给边缘来敌箭头，别把玩家压在屏幕缝里 */

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

function createIso(opts) {
  opts = opts || {};
  var iso = {
    viewW: opts.viewW || 375,
    viewH: opts.viewH || 520,
    tileW: opts.tileW || BASE_TILE_W,
    tileH: 0,
    usk: 1,
    camX: 0,
    camY: 0,
    shakeX: 0,
    shakeY: 0,
    hasSubject: false,
    subjectSum: 0,
    subjectDiff: 0,
    arena: null
  };
  iso.tileH = iso.tileW * ISO_K;

  /* 取景：让场地菱形纵向铺满视口，角色才有分量；场地越大镜头越松，看到的跨度基本恒定。
   * 只改屏幕比例，不动世界坐标，玩法数值与命中判定不受影响。 */
  iso.fit = function () {
    var tw = BASE_TILE_W * clamp(iso.viewW / 375, 0.85, 1.6);
    /* 角色分量：按视口高度倒推"人必须有这么大"， usk 在这里恒为 1（tileW 已 ≥92），
     * 所以身高 = tileW * ISO_K * 1.66，反解即可。 */
    var byHero = iso.viewH * HERO_FILL / (ISO_K * 1.66);
    var a = iso.arena;
    if (a) {
      var span = a.w + a.h;
      var byHeight = 2 * iso.viewH * FILL_H / (span * ISO_K);
      var byWidth = 2 * iso.viewW / (span * MIN_VISIBLE);
      /* 小场地如果整块菱形都塞进屏幕，就会露出四条边，看着像浮在空屏上的一块板。
       * 这里保底让菱形纵向溢出，场地读起来是"延伸出画面"而不是"就这么大"。 */
      var byOverflow = 2 * iso.viewH * OVERFLOW_H / (span * ISO_K);
      tw = Math.max(Math.min(byHeight, byWidth), byOverflow, byHero);
    } else tw = Math.max(tw, byHero);
    iso.tileW = clamp(tw, MIN_TILE_W, MAX_TILE_W);
    iso.tileH = iso.tileW * ISO_K;
    /* 镜头拉远时角色不能跟着缩：渲染层按这个系数补回视觉尺寸，碰撞与命中仍用世界值 */
    iso.usk = clamp(UNIT_REF / iso.tileW, 1, 1.5);
    return iso;
  };

  /* 视口变化时重算瓦片尺寸：小屏不至于太小，大屏不要浪费细节 */
  iso.resize = function (viewW, viewH) {
    iso.viewW = viewW;
    iso.viewH = viewH;
    iso.fit();
    iso.clampCam();
    return iso;
  };

  iso.setTileWidth = function (tw) {
    iso.tileW = tw;
    iso.tileH = tw * ISO_K;
    iso.usk = clamp(UNIT_REF / iso.tileW, 1, 1.5);
  };

  iso.bind = function (arena) {
    iso.arena = arena;
    iso.fit();
    if (arena) {
      iso.camX = arena.w / 2;
      iso.camY = arena.h / 2;
    }
    iso.clampCam();
    return iso;
  };

  /* 世界 → 屏幕 */
  iso.wx = function (x, y) {
    return iso.viewW / 2 + ((x - iso.camX) - (y - iso.camY)) * iso.tileW * 0.5 + iso.shakeX;
  };
  iso.wy = function (x, y) {
    return iso.viewH * 0.5 + ((x + y) - (iso.camX + iso.camY)) * iso.tileH * 0.5 + iso.shakeY;
  };
  iso.w2s = function (x, y) {
    return { x: iso.wx(x, y), y: iso.wy(x, y) };
  };

  /* 屏幕 → 世界 */
  iso.s2w = function (sx, sy) {
    var du = (sx - iso.viewW / 2 - iso.shakeX) / (iso.tileW * 0.5);
    var dv = (sy - iso.viewH * 0.5 - iso.shakeY) / (iso.tileH * 0.5);
    var rx = (du + dv) * 0.5;
    var ry = (dv - du) * 0.5;
    return { x: iso.camX + rx, y: iso.camY + ry };
  };

  /* 世界半径 → 屏幕椭圆半轴（地面上的圆在等距下是椭圆） */
  iso.rxOf = function (r) { return r * 0.7071 * iso.tileW; };
  iso.ryOf = function (r) { return r * 0.7071 * iso.tileH; };
  /* 世界"高度"单位 → 像素：与瓦片短轴一致，保证站立比例自然 */
  iso.hpx = function (h) { return h * iso.tileH * 1.05; };

  iso.depth = function (x, y) { return x + y; };

  /* 相机跟随：带平滑与朝移动目标的预判 */
  iso.follow = function (x, y, leadX, leadY, dt) {
    var tx = x + (leadX || 0) * 0.22;
    var ty = y + (leadY || 0) * 0.22;
    var k = clamp(dt * 5.5, 0, 1);
    /* 让位约束按玩家本体算，不是按预判点——预判只是把画面往前挪一点 */
    iso.hasSubject = true;
    iso.subjectSum = x + y;
    iso.subjectDiff = x - y;
    iso.camX += (tx - iso.camX) * k;
    iso.camY += (ty - iso.camY) * k;
    iso.clampCam();
  };

  /* 相机钳位要按对角坐标做：屏幕纵向由 camX+camY 决定，横向由 camX-camY 决定。
   * 逐轴钳位在等距下是错的——场地纵向本来就只够一屏，camY 被钉在中线上，
   * 玩家走到下缘时横向跟着被推出画面（人不见了，只剩怪在屏幕里）。
   * 换成对角坐标后同一组约束既让玩家留在画面内，又把菱形四个顶点推出画面，
   * 场地读起来是"延伸出画面的大地"而不是"浮在空屏上的一块板"。 */
  iso.clampCam = function () {
    var a = iso.arena;
    if (!a) return;
    var needY = iso.viewH / iso.tileH;   /* 顶/底角推出画面所需的最小 x+y */
    var needX = iso.viewW / iso.tileW;   /* 左/右角推出画面所需的最小 x-y 余量 */
    var v = iso.camX + iso.camY, u = iso.camX - iso.camY;
    var vLo = needY, vHi = a.w + a.h - needY;
    if (vHi < vLo) vLo = vHi = (a.w + a.h) * 0.5;
    var uLo = needX - a.h, uHi = a.w - needX;
    if (uHi < uLo) uLo = uHi = (a.w - a.h) * 0.5;
    v = clamp(v, vLo, vHi);
    u = clamp(u, uLo, uHi);

    /* 台角约束让位给玩家：走到场地顶角时宁可露出一小块台边，
     * 也不能把李存孝推进 HUD 后面。露出来的那条边由远景荒原接着，不显空。 */
    if (iso.hasSubject) {
      var ky = (iso.viewH * 0.5 - KEEP_TOP) / iso.tileH * 2;
      var kb = (iso.viewH * 0.5 - KEEP_BOTTOM) / iso.tileH * 2;
      var kx = (iso.viewW * 0.5 - KEEP_SIDE) / iso.tileW * 2;
      v = clamp(v, iso.subjectSum - kb, iso.subjectSum + ky);
      u = clamp(u, iso.subjectDiff - kx, iso.subjectDiff + kx);
    }
    iso.camX = (v + u) * 0.5;
    iso.camY = (v - u) * 0.5;
  };

  /* 屏幕上的瓦片菱形（中心点为瓦片中心） */
  iso.diamond = function (cx, cy, halfW, halfH, ctx) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - halfH);
    ctx.lineTo(cx + halfW, cy);
    ctx.lineTo(cx, cy + halfH);
    ctx.lineTo(cx - halfW, cy);
    ctx.closePath();
  };

  /* 视口内可见的世界包围盒，渲染层用来剔除 */
  iso.visibleBox = function (margin) {
    margin = margin || 2;
    var c0 = iso.s2w(0, 0), c1 = iso.s2w(iso.viewW, 0);
    var c2 = iso.s2w(0, iso.viewH), c3 = iso.s2w(iso.viewW, iso.viewH);
    return {
      x0: Math.min(c0.x, c1.x, c2.x, c3.x) - margin,
      x1: Math.max(c0.x, c1.x, c2.x, c3.x) + margin,
      y0: Math.min(c0.y, c1.y, c2.y, c3.y) - margin,
      y1: Math.max(c0.y, c1.y, c2.y, c3.y) + margin
    };
  };

  return iso;
}

module.exports = { createIso: createIso, clamp: clamp, BASE_TILE_W: BASE_TILE_W };
