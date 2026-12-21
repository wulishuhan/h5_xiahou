'use strict';
/* 浏览器调试入口：与微信端共用 game/render/audio，只是把 wx API 换成 DOM。
 * 额外提供键盘快捷键，方便在桌面验证连招、大招与结算流程。 */

var GameMod = require('../game.js');
var IsoMod = require('../iso.js');
var RenderMod = require('../render.js');
var AudioMod = require('../audio.js');
var AssetsMod = require('../assets.js');
var CombatMod = require('../combat.js');

var canvas = document.getElementById('game');
if (!canvas) {
  canvas = document.createElement('canvas');
  canvas.id = 'game';
  document.body.appendChild(canvas);
}
var tipsEl = document.getElementById('tips');
var ctx = canvas.getContext('2d');

/* 横屏游戏：视口铺满窗口，宽高比跟随浏览器实际窗口（不再模拟竖屏手机）。
 * 上限只是给超宽桌面窗口兜个底，避免 HUD 元素横跨太远；竖屏窗口也能跑（留黑边交给了
 * index.html 的旋转提示，桌面竖窗口直接游戏）。 */
var MAX_W = 1440, MAX_H = 1000;
var MIN_W = 300, MIN_H = 300;   /* 隐藏面板 / 初始化时序里窗口会报 0，兜一个下限 */

function qpNum(name) {
  var loc = (typeof window !== 'undefined' && window.location) || {};
  var m = new RegExp('[?&]' + name + '=([0-9]+)').exec(loc.search || '');
  return m ? Number(m[1]) : 0;
}

function clampNum(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function viewport() {
  /* ?vw=390&vh=844 可强制指定视口：隐藏面板 / 截图自检仍按旧竖屏口径验证 */
  var win = (typeof window !== 'undefined' && window) || {};
  var ww = qpNum('vw') || win.innerWidth || 0;
  var wh = qpNum('vh') || win.innerHeight || 0;
  if (!ww || !wh) { ww = ww || MAX_W; wh = wh || Math.round(MAX_W * 0.56); }  /* 报 0 时兜个横屏比例 */
  var cw = Math.round(clampNum(ww, MIN_W, MAX_W));
  var ch = Math.round(clampNum(wh, MIN_H, MAX_H));
  return { cw: cw, ch: ch, dpr: Math.min(win.devicePixelRatio || 1, 2), scale: 1 };
}

var vp = viewport();
var storage = {
  get: function (k) {
    try {
      var raw = window.localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  set: function (k, v) {
    try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  },
  remove: function (k) {
    try { window.localStorage.removeItem(k); } catch (e) {}
  }
};

function setSize() {
  vp = viewport();
  canvas.width = Math.floor(vp.cw * vp.dpr);
  canvas.height = Math.floor(vp.ch * vp.dpr);
  canvas.style.width = vp.cw + 'px';
  canvas.style.height = vp.ch + 'px';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(vp.dpr, vp.dpr);
}
setSize();

var iso = IsoMod.createIso({ viewW: vp.cw, viewH: vp.ch });
var game = GameMod.createGame(storage, { viewW: vp.cw, viewH: vp.ch, safeTop: 12, safeBottom: 16 });
var assets = AssetsMod.createAssets({
  createImage: function () {
    /* node 假 DOM 冒烟测试里没有 Image：返回 null，素材层整体标记 failed，渲染退回矢量 */
    return typeof Image === 'function' ? new Image() : null;
  }
});
assets.preload();
assets.preload('anim');   /* 浏览器端没有分包这层，路径同源，直接预载 */
var renderer = RenderMod.createRenderer({ ctx: ctx, iso: iso, W: vp.cw, H: vp.ch, assets: assets });
var audio = AudioMod.createAudio({ muted: !!game.state.muted });
game.setView(iso, { viewW: vp.cw, viewH: vp.ch, safeTop: 12, safeBottom: 16 });

function localPt(e) {
  var box = canvas.getBoundingClientRect();
  return { x: e.clientX - box.left, y: e.clientY - box.top };
}
function nowT() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

function bindDown(e) {
  audio.ensure(); audio.resume();
  var p = localPt(e);
  game.onTouchStart(p.x, p.y, nowT());
  if (e.preventDefault) e.preventDefault();
}
function bindMove(e) {
  var p = localPt(e);
  game.onTouchMove(p.x, p.y, nowT());
}
function bindUp(e) {
  var p = localPt(e);
  game.onTouchEnd(p.x, p.y, nowT());
}

canvas.addEventListener('mousedown', bindDown);
window.addEventListener('mousemove', bindMove);
window.addEventListener('mouseup', bindUp);
canvas.addEventListener('touchstart', function (e) { bindDown(e.touches[0]); }, { passive: false });
canvas.addEventListener('touchmove', function (e) { bindMove(e.touches[0]); }, { passive: false });
canvas.addEventListener('touchend', function (e) {
  var t = (e.changedTouches && e.changedTouches[0]) || { clientX: 0, clientY: 0 };
  bindUp(t);
});
canvas.addEventListener('contextmenu', function (e) { if (e.preventDefault) e.preventDefault(); });

/* 桌面快捷键：空格放大招，R 重开，M 静音，Esc 暂停，方向键/WASD 直接给移动目标 */
var KEY_DIR = {
  arrowup: { x: -1, y: -1 }, w: { x: -1, y: -1 },
  arrowdown: { x: 1, y: 1 }, s: { x: 1, y: 1 },
  arrowleft: { x: -1, y: 1 }, a: { x: -1, y: 1 },
  arrowright: { x: 1, y: -1 }, d: { x: 1, y: -1 }
};
window.addEventListener('keydown', function (e) {
  var k = String(e.key || '').toLowerCase();
  if (k === ' ') {
    if (game.player && game.player.energy >= CombatMod.ULT.cost) CombatMod.doUlt(game.player, game);
    return;
  }
  if (k === 'r') { game.retry(); return; }
  if (k === 'm') { game.toggleMute(); audio.setMuted(!!game.state.muted); return; }
  if (k === 'escape' || k === 'p') { game.togglePause(); return; }
  if (KEY_DIR[k] && game.player && game.scene === 'battle' && !game.paused) {
    var d = KEY_DIR[k];
    var land = game.arena.nearestWalkable(game.player.x + d.x * 2.4, game.player.y + d.y * 2.4, game.player.r);
    game.player.moveTarget = { x: land.x, y: land.y };
    game.emit('pointMark', { x: land.x, y: land.y });
  }
});

window.addEventListener('resize', function () {
  setSize();
  iso.resize(vp.cw, vp.ch);
  game.setView(iso, { viewW: vp.cw, viewH: vp.ch, safeTop: 12, safeBottom: 16 });
  renderer.W = vp.cw;
  renderer.H = vp.ch;
});

var last = nowT();
function loop() {
  var t = nowT();
  var dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
  last = t;
  game.tick(dt);
  var events = game.consumeFx();
  renderer.applyEvents(events, game);
  audio.onEvents(events);
  audio.setScene(game.scene === 'battle' && !game.outcome ? 'battle' : 'menu');
  audio.setMuted(!!game.state.muted);
  renderer.draw(dt, game);
  /* 操作提示条只留在标题页：进了商店/战斗它那条小字会压住底部内容 */
  if (tipsEl) tipsEl.classList.toggle('hide', game.scene !== 'title');
  requestAnimationFrame(loop);
}

/* 控制台调试句柄：window.__xiahou.game / .renderer / .audio / .assets */
window.__xiahou = { game: game, renderer: renderer, iso: iso, audio: audio, assets: assets, storage: storage };
requestAnimationFrame(loop);
