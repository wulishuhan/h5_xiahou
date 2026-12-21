'use strict';
/* 微信小游戏平台层：只负责画布、输入、生命周期、存档与音画接线。
 * 所有玩法在 js/game.js，所有画面在 js/render.js，本文件不含游戏规则。 */

var GameMod = require('../game.js');
var IsoMod = require('../iso.js');
var RenderMod = require('../render.js');
var AudioMod = require('../audio.js');
var AssetsMod = require('../assets.js');

function getWindowInfo() {
  try {
    if (typeof wx.getWindowInfo === 'function') return wx.getWindowInfo();
  } catch (e) {}
  try {
    if (typeof wx.getSystemInfoSync === 'function') return wx.getSystemInfoSync();
  } catch (e) {}
  return { windowWidth: 375, windowHeight: 667, pixelRatio: 2, safeArea: null };
}

function log(level, msg, err) {
  try {
    if (level === 'error' && console.error) console.error('[UndeadSlayer] ' + msg, err || '');
    else if (console.info) console.info('[UndeadSlayer] ' + msg);
  } catch (e) {}
}

var info = getWindowInfo();
var CW = info.windowWidth || info.screenWidth || 375;
var CH = info.windowHeight || info.screenHeight || 667;
var dpr = Math.min(info.pixelRatio || 1, 2);   /* 微信上 3x 屏收益很小，2 足够 */

function safeInsets() {
  var sa = info.safeArea || null;
  var top = sa ? Math.max(0, sa.top || 0) : 0;
  var bottom = sa ? Math.max(0, CH - (sa.bottom || CH)) : 0;
  if (!top) top = Math.max(0, (info.statusBarHeight || 0));
  if (!bottom) bottom = 12;
  return { top: top, bottom: bottom };
}

/* 右上角胶囊：HUD 必须整体下压，否则点击会被系统按钮吞掉 */
function capsuleBottom() {
  try {
    if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
      var r = wx.getMenuButtonBoundingClientRect();
      if (r && r.bottom) return r.bottom;
    }
  } catch (e) {}
  return 0;
}

var canvas = wx.createCanvas();
function resizeCanvas() {
  canvas.width = Math.floor(CW * dpr);
  canvas.height = Math.floor(CH * dpr);
  if (canvas.style) {
    canvas.style.width = CW + 'px';
    canvas.style.height = CH + 'px';
  }
}
resizeCanvas();
var ctx = canvas.getContext('2d');
ctx.scale(dpr, dpr);

var storage = {
  get: function (k) {
    try { return wx.getStorageSync(k); } catch (e) { return null; }
  },
  set: function (k, v) {
    try { wx.setStorageSync(k, v); } catch (e) { log('error', 'storage set failed', e); }
  },
  remove: function (k) {
    try { wx.removeStorageSync(k); } catch (e) {}
  }
};

var iso = IsoMod.createIso({ viewW: CW, viewH: CH });
var game = GameMod.createGame(storage, {
  viewW: CW, viewH: CH,
  safeTop: safeInsets().top, safeBottom: safeInsets().bottom,
  capsuleBottom: capsuleBottom()
});
var assets = AssetsMod.createAssets({
  createImage: function () {
    return typeof wx.createImage === 'function' ? wx.createImage() : null;
  }
});
assets.preload();
/* 序列帧图集在分包里，分包没下完就读只会拿到 onerror。
 * 下完再 preloadSub('anim')；在此之前渲染层按"素材缺失"退回骨骼画法，不影响开局。 */
if (typeof wx.loadSubpackage === 'function') {
  wx.loadSubpackage({
    name: 'anim',
    success: function () { assets.preload('anim'); },
    fail: function (e) { console.log('[anim 分包加载失败]', e && e.errMsg); }
  });
} else {
  assets.preload('anim');
}
var renderer = RenderMod.createRenderer({ ctx: ctx, iso: iso, W: CW, H: CH, assets: assets });
var audio = AudioMod.createAudio({ muted: !!game.state.muted });

function applyView() {
  var si = safeInsets();
  game.setView(iso, {
    viewW: CW, viewH: CH,
    safeTop: si.top, safeBottom: si.bottom,
    capsuleBottom: capsuleBottom()
  });
  renderer.W = CW;
  renderer.H = CH;
}
applyView();

/* ---------------- 输入 ---------------- */
function pt(t) {
  return { x: t.clientX !== undefined ? t.clientX : (t.pageX || 0), y: t.clientY !== undefined ? t.clientY : (t.pageY || 0) };
}
function now() {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

wx.onTouchStart(function (e) {
  try {
    audio.ensure();
    audio.resume();
    var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return;
    var p = pt(t);
    game.onTouchStart(p.x, p.y, now());
  } catch (err) { log('error', 'touchstart failed', err); }
});

wx.onTouchMove(function (e) {
  try {
    var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return;
    var p = pt(t);
    game.onTouchMove(p.x, p.y, now());
  } catch (err) { log('error', 'touchmove failed', err); }
});

wx.onTouchEnd(function (e) {
  try {
    var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
    var p = t ? pt(t) : { x: 0, y: 0 };
    game.onTouchEnd(p.x, p.y, now());
  } catch (err) { log('error', 'touchend failed', err); }
});

wx.onTouchCancel(function () {
  try { game.onTouchCancel(); } catch (err) { log('error', 'touchcancel failed', err); }
});

/* ---------------- 反馈 ---------------- */
function vibrate(short) {
  if (game.state.muted) return;
  try {
    if (short && typeof wx.vibrateShort === 'function') wx.vibrateShort({ type: 'light' });
    else if (!short && typeof wx.vibrateLong === 'function') wx.vibrateLong();
  } catch (e) {}
}

function haptics(events) {
  for (var i = 0; i < events.length; i++) {
    var t = events[i].type, d = events[i].data || {};
    if (t === 'playerHurt') { vibrate(true); return; }
    if (t === 'ultBoom' || t === 'playerDead') { vibrate(false); return; }
    if (t === 'kill' && d.boss) { vibrate(false); return; }
  }
}

/* 场景决定 BGM：菜单类走氛围，战斗走行军，场上有主将则加密度 */
function bgmScene() {
  if (game.scene !== 'battle') return 'menu';
  if (game.outcome) return 'menu';
  for (var i = 0; i < game.enemies.length; i++) {
    if (game.enemies[i].boss) return 'boss';
  }
  return 'battle';
}

/* ---------------- 主循环 ---------------- */
var lastT = now();

function step() {
  var t = now();
  var dt = (t - lastT) / 1000;
  lastT = t;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;

  game.tick(dt);
  var events = game.consumeFx();
  if (events.length) {
    renderer.applyEvents(events, game);
    audio.onEvents(events);
    haptics(events);
  }
  audio.setScene(bgmScene());
  if (audio.state().muted !== !!game.state.muted) audio.setMuted(!!game.state.muted);

  renderer.draw(dt, game);
  requestAnimationFrame(step);
}

/* ---------------- 生命周期 / 分享 ---------------- */
if (typeof wx.onShow === 'function') {
  wx.onShow(function () {
    lastT = now();
    audio.resume();
  });
}
if (typeof wx.onHide === 'function') {
  wx.onHide(function () {
    if (game.scene === 'battle' && !game.outcome) game.setPaused(true);
    audio.stop();
  });
}
if (typeof wx.onError === 'function') {
  wx.onError(function (err) { log('error', 'runtime error', err && err.message); });
}
if (typeof wx.onWindowResize === 'function') {
  wx.onWindowResize(function () {
    var n = getWindowInfo();
    CW = n.windowWidth || CW;
    CH = n.windowHeight || CH;
    dpr = Math.min(n.pixelRatio || dpr, 2);
    info = n;
    resizeCanvas();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    iso.resize(CW, CH);
    applyView();
  });
}
try {
  if (typeof wx.showShareMenu === 'function') wx.showShareMenu({ withShareTicket: false });
  if (typeof wx.onShareAppMessage === 'function') {
    wx.onShareAppMessage(function () {
      return {
        title: '亡灵杀手·李存孝：一镗破阵，飞虎裂车',
        query: 'from=share'
      };
    });
  }
  if (typeof wx.onShareTimeline === 'function') {
    wx.onShareTimeline(function () { return { title: '亡灵杀手·李存孝' }; });
  }
} catch (e) {}

/* 调试/自动化入口：真机 vConsole 或测试脚本可以直接摸到运行时 */
try {
  globalThis.__xiahou = {
    game: game, renderer: renderer, iso: iso, audio: audio, assets: assets,
    info: function () { return { CW: CW, CH: CH, dpr: dpr, capsuleBottom: capsuleBottom() }; }
  };
} catch (e) {}

requestAnimationFrame(step);
log('info', 'mini game ready ' + CW + 'x' + CH + ' dpr ' + dpr);
