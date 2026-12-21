'use strict';
/* 渲染层回归测试：用假的 2D 上下文跑遍所有场景，
 * 抓三类只在真机上才会静默出错的问题 —— 非有限坐标、undefined 颜色、缺失的绘图 API。 */

var path = require('path');
var gameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var isoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));
var renderMod = require(path.join(__dirname, '..', 'js', 'render.js'));
var combatMod = require(path.join(__dirname, '..', 'js', 'combat.js'));
var enemiesMod = require(path.join(__dirname, '..', 'js', 'enemies.js'));
var arenaMod = require(path.join(__dirname, '..', 'js', 'arena.js'));
var rigMod = require(path.join(__dirname, '..', 'js', 'rig.js'));
var M = arenaMod.M;

var problems = [];
var stats = { ops: 0, texts: 0 };

function fail(msg) {
  problems.push(msg);
  if (process.env.STRICT) throw new Error(msg);
}

var METHODS = ['clearRect', 'fillRect', 'strokeRect', 'save', 'restore', 'beginPath', 'closePath',
  'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'arcTo', 'ellipse', 'rect',
  'fill', 'stroke', 'clip', 'setLineDash', 'translate', 'rotate', 'scale',
  /* transform/setTransform 之前没登记：地面贴图那条路径要纹理已加载才会走到，
   * 节点环境里贴图恒空，于是这个缺口一直没人踩到。真机 canvas2d 是有的。 */
  'transform', 'setTransform', 'resetTransform', 'drawImage',
  'fillText', 'strokeText', 'createLinearGradient', 'createRadialGradient', 'measureText'];

function gradient() {
  return { addColorStop: function (stop, color) { checkNum('gradient.stop', stop); checkColor('gradient.color', color); } };
}

function checkNum(name, v) {
  if (typeof v !== 'number' || !isFinite(v)) fail('非有限数值 ' + name + ' = ' + v);
}

function checkColor(name, v) {
  if (v === undefined || v === null) fail(name + ' 为 undefined');
  else if (typeof v !== 'string' && typeof v !== 'object') fail(name + ' 类型异常: ' + typeof v);
  else if (typeof v === 'string' && /undefined|NaN/.test(v)) fail(name + ' 含脏值: ' + v);
}

function createMockCtx() {
  var ctx = {};
  METHODS.forEach(function (name) {
    ctx[name] = function () {
      stats.ops++;
      var args = Array.prototype.slice.call(arguments);
      for (var i = 0; i < args.length; i++) {
        if (typeof args[i] === 'number') checkNum(name + '[' + i + ']', args[i]);
      }
      if (/Text$/.test(name)) {
        stats.texts++;
        if (typeof args[0] !== 'string' || /undefined|NaN/.test(args[0])) fail('文本脏值: ' + args[0]);
      }
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return gradient();
      if (name === 'measureText') return { width: 10 };
      return undefined;
    };
  });

  var styles = {};
  ['fillStyle', 'strokeStyle'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { checkColor(k, v); styles[k] = v; }
    });
  });
  ['lineWidth', 'globalAlpha', 'shadowBlur'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { checkNum(k, v); styles[k] = v; }
    });
  });
  ['font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin', 'shadowColor', 'globalCompositeOperation'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { if (k === 'shadowColor') checkColor(k, v); styles[k] = v; }
    });
  });
  ctx.canvas = { width: 375, height: 667 };
  /* save/restore 配平：镜头脉冲这类"中途 return 也要还原"的变换，漏一次 restore
   * 在真机上不会报错，只会让后面每一层越叠越歪，截图上表现为整体越打越偏。 */
  ctx.depth = 0;
  ctx.save = function () { stats.ops++; ctx.depth++; };
  ctx.restore = function () {
    stats.ops++;
    ctx.depth--;
    if (ctx.depth < 0) fail('ctx.restore 多于 ctx.save（深度 ' + ctx.depth + '）');
  };
  return ctx;
}

/* ---------------- 测试台 ---------------- */
function boot(seed) {
  var raw = {};
  var storage = {
    get: function (k) { return raw[k]; },
    set: function (k, v) { raw[k] = v; },
    remove: function (k) { delete raw[k]; }
  };
  global.wx = {
    createCanvas: function () { return { width: 375, height: 667, getContext: function () { return createMockCtx(); } }; },
    getSystemInfoSync: function () { return { windowWidth: 375, windowHeight: 667, pixelRatio: 2, safeArea: { top: 26, bottom: 641 } }; },
    getStorageSync: function (k) { return raw[k]; },
    setStorageSync: function (k, v) { raw[k] = v; },
    onShow: function () {}, onHide: function () {}, onError: function () {},
    vibrateShort: function () {}, showShareMenu: function () {}, onShareAppMessage: function () {}
  };
  var g = gameMod.createGame(storage, { seed: seed || 7, viewW: 375, viewH: 667 });
  var iso = isoMod.createIso({ viewW: 375, viewH: 667 });
  var ctx = createMockCtx();
  var r = renderMod.createRenderer({ ctx: ctx, iso: iso, W: 375, H: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 26, safeBottom: 26, capsuleBottom: 80 });
  return { g: g, iso: iso, r: r, ctx: ctx, store: raw };
}

/* 把渲染流水跑一帧：tick → 事件转特效 → 绘制 */
function frame(app, dt) {
  var g = app.g;
  g.tick(dt === undefined ? 1 / 60 : dt);
  var evs = g.consumeFx();
  app.r.applyEvents(evs, g);
  app.r.draw(dt === undefined ? 1 / 60 : dt, g);
  if (app.ctx.depth !== 0) {
    fail('一帧结束仍有未还原的 ctx.save（深度 ' + app.ctx.depth + '，场景 ' + g.scene + '）');
    app.ctx.depth = 0;
  }
}

function step(app, seconds, dt) {
  var n = Math.ceil(seconds / (dt || 1 / 60));
  for (var i = 0; i < n; i++) frame(app, dt || 1 / 60);
}

function check(label, cond) {
  if (cond) console.log('  ✓ ' + label);
  else { console.log('  ✗ ' + label); problems.push('断言失败: ' + label); }
}

console.log('== render 场景回归 ==');

/* 1. 菜单场景 */
var app = boot(11);
step(app, 0.5);
check('标题界面可绘制', app.g.scene === 'title');
app.g.toSelect();
step(app, 0.3);
check('选关界面可绘制', app.g.scene === 'select' && !!app.g.ui.cells);
app.g.openBrief(1);
step(app, 0.3);
check('章节引子可绘制', app.g.scene === 'brief');
app.g.startStory(1);
step(app, 1.0);
check('战斗界面可绘制', app.g.scene === 'battle');

/* 2. 每种亡灵 + 每种特效都画一遍 */
app.g.openRules && app.g.openRules();
app.g.scene = 'rules';
app.g.layout();
step(app, 0.3);
app.g.toTitle();

var app2 = boot(23);
app2.g.startStory(4);
step(app2, 1.2);
var types = Object.keys(enemiesMod.TYPES);
for (var ti = 0; ti < types.length; ti++) {
  var t = types[ti];
  app2.g.debugSpawn(t, 6 + (ti % 4), 5 + Math.floor(ti / 4), { hp: 2, dmg: 1, speed: 1 });
}
step(app2, 1.5);
check('全类型亡灵可绘制', app2.g.enemies.length >= types.length);

/* 手工灌入所有事件类型，确保 applyEvents 不遗漏分支 */
var eventNames = ['pointMark', 'swing', 'chargedStart', 'spin', 'chargeReady', 'chargeStart', 'chargeCancel',
  'roll', 'blink', 'reap', 'ultStart', 'ultBoom', 'hit', 'kill', 'spawn', 'materialize', 'summonerBlink',
  'shoot', 'enemyShoot', 'bossBolt', 'bossTelegraph', 'enemyWindup', 'bruteAim', 'projHit', 'projExpire',
  'aoeLand', 'bruteSlam', 'bossSlam', 'bossRing', 'bossFan', 'bossStorm', 'bossPhase', 'bossChargeStart',
  'bossChargeEnd', 'bossCoffin', 'bossInterrupt', 'aoeCancel', 'bossSweep', 'bossJavelin', 'bossSummon',
  'wraithBurst', 'summon', 'runnerLunge', 'enemyHitLand', 'enemyDead', 'playerHurt',
  'playerDead', 'comboBreak', 'energyFull', 'pickup', 'waveStart', 'waveCleared', 'scene', 'ui', 'win', 'lose'];
var payload = {
  x: 7, y: 6, z: 1, r: 2.4, r0: 0.4, r1: 5, radius: 6.6, range: 2.4, arc: 1.8, angle: 0.6,
  face: { x: 1, y: 0 }, step: 2, index: 1, hit: true, killed: 3, dmg: 44, raw: 50, combo: 12,
  kind: 'charged', crit: true, armorClipped: true, type: 'brute', elite: true, boss: true,
  gold: 12, score: 60, warn: 0.6, name: '剥骨真人', phase: 2, count: 5, dirX: 1, dirY: 0,
  x0: 5, y0: 5, x1: 9, y1: 8, wave: 2, label: '测试', newBest: true, selfDestruct: true,
  text: 'x', dir: { x: 1, y: 0 }, e: app2.g.enemies[0]
};
for (var ei = 0; ei < eventNames.length; ei++) {
  app2.g.emit(eventNames[ei], payload);
}
app2.r.applyEvents(app2.g.consumeFx(), app2.g);
step(app2, 0.6);
check('全部事件分支不抛异常', app2.g.particles.length > 0);

/* 主将读条的两条新分支走真实状态机：手改 state 的话，pose 名写错只会让 enemyPhase
 * 静默退回待机，画面少一段动作而测试全绿——这轮改的就是这段动作。 */
var app2b = boot(29);
app2b.g.startStory(8);
step(app2b, 0.6);
app2b.g.enemies.length = 0;
app2b.g.pending.length = 0;
app2b.g.aoes.length = 0;
var rigBoss = app2b.g.debugSpawn('bossLu', 11, 6, { hp: 1, dmg: 1, speed: 1 });
rigBoss.spawnWarn = 0;
rigBoss.state = 'idle';
rigBoss.atkCd = 0;
rigBoss.attackQueue = ['coffin'];
step(app2b, 3 / 60);
check('棺椁读条能画出来', rigBoss.state === 'windup' && app2b.g.aoes.length === 3,
  '状态 ' + rigBoss.state + ' 预警 ' + app2b.g.aoes.length);
app2b.g.damageEnemy(rigBoss, 999, { kind: 'ult' });
app2b.g.hitStop = 0;
step(app2b, 0.2);
check('硬直状态有对应姿态可画', rigBoss.state === 'stagger' && app2b.g.aoes.length === 0,
  '状态 ' + rigBoss.state + ' 预警 ' + app2b.g.aoes.length);
step(app2b, 1.4);
check('硬直结束后主将重新起手', rigBoss.state !== 'stagger' && rigBoss.alive, rigBoss.state);

/* enemyPhase 交出去的姿态名必须命中 rig 的派发表：名字写错不会抛异常，
 * 只会静默退回站桩——"主将读条"和"主将发呆"在截图上是同一张图，只能这样钉住。 */
var rigProbe = rigMod.createRig();
function poseDiff(a, b) {
  var pa = rigProbe.pose(a, 0.45, { t: 1.3 }), pb = rigProbe.pose(b, 0.45, { t: 1.3 }), d = 0;
  for (var k in pa) if (typeof pa[k] === 'number') d += Math.abs(pa[k] - pb[k]);
  return d;
}
check('硬真有专门的趔趄姿态', poseDiff('bossStagger', 'idle') > 0.6, poseDiff('bossStagger', 'idle').toFixed(3));
check('棺椁读条不是原地发呆', poseDiff('bossRaise', 'idle') > 0.6, poseDiff('bossRaise', 'idle').toFixed(3));
check('未知姿态名退回站桩', poseDiff('bossNoSuchMove', 'idle') === 0);

/* 3. 大招 / 蓄力 / 瞬移的表现层 */
app2.g.player.energy = combatMod.ULT.cost;
combatMod.startCharged(app2.g.player, app2.g, 1);
step(app2, 0.9);
combatMod.doBlink(app2.g.player, app2.g, 4, 4);
step(app2, 0.4);
combatMod.doUlt(app2.g.player, app2.g);
frame(app2, 1 / 60);
var ultFx = app2.g.particles.length + app2.g.rings.length;
step(app2, 0.55);
/* 0.55s 而不是 1.2s：大招那圈碎片本身活不到一秒，拖到 1.2s 采到的是场上零散
 * 的普攻火星（有没有全看这一帧刚好有没有砍到人），测的并不是大招的表现层。 */
check('大招后仍有特效在跑', app2.g.particles.length > 0 || app2.g.rings.length > 0);
check('大招爆心当场就喷出特效', ultFx > 0);

/* 4. 胜利 / 失败结算面板 */
var app3 = boot(31);
app3.g.startStory(1);
step(app3, 1.2);
/* 直接把进度推到最后一波并清空战场，让 maybeAdvance 走正常胜利流程 */
app3.g.waveIndex = app3.g.waves.length - 1;
app3.g.enemies.length = 0;
app3.g.pending.length = 0;
app3.g.player.hp = app3.g.player.maxHp;
step(app3, 1.2);
app3.g.outcomeAt = 1.2;
step(app3, 0.4);
check('胜利结算面板可绘制', app3.g.outcome === 'win' && !!app3.g.ui.primary);
app3.g.activate('secondary');
check('结算面板可返回选关', app3.g.scene === 'select');

var app3b = boot(37);
app3b.g.startStory(3);
step(app3b, 1.0);
app3b.g.setPaused(true);
step(app3b, 0.4);
check('暂停面板按钮就位', !!app3b.g.ui.resume && !!app3b.g.ui.quit);
var tPaused = app3b.g.time;
step(app3b, 1.0);
check('暂停时战斗时钟停走', app3b.g.time === tPaused);
app3b.g.activate('resume');
check('可恢复战斗', app3b.g.paused === false && !app3b.g.ui.resume);
app3b.g.setPaused(true);
app3b.g.layout();
app3b.g.activate('quitRun');
check('暂停中可退出到选关', app3b.g.scene === 'select' && !app3b.g.paused);

var app4 = boot(41);
app4.g.startStory(8);
step(app4, 1.0);
app4.g.player.invulnT = 0;
app4.g.hurtPlayer(9999, 5, 5);
step(app4, 1.2);
check('失败结算面板可绘制', app4.g.outcome === 'lose' && !!app4.g.result);

/* 5. 极限模式（含祝福三选一：AI 不会点牌，这里模拟"清波就选一张"的节奏） */
var app5 = boot(53);
app5.g.startEndless();
var blessOffers = 0;
var blessPicks = 0;
for (var s5 = 0; s5 < Math.ceil(26 / (1 / 60)); s5++) {
  if (app5.g.blessPick && app5.g.blessPick.cards.length === 3) {
    blessOffers++;
    app5.g.activate('bless:0');
    if (!app5.g.blessPick) blessPicks++;
  }
  frame(app5, 1 / 60);
}
check('极限模式可持续绘制', app5.g.enemies.length > 0 || app5.g.pending.length > 0);
check('清波会弹祝福三选一', blessOffers > 0, 'offers=' + blessOffers);
check('选牌后模拟恢复推进', blessPicks === blessOffers && blessPicks > 0);
check('祝福只当局生效不入存档', !app5.g.state.upgrades || !('bless' in (app5.g.state.upgrades || {})));

/* 6. 小屏 / 大屏安全区 */
[320, 414].forEach(function (w) {
  var a = boot(97);
  var iso = isoMod.createIso({ viewW: w, viewH: Math.round(w * 1.9) });
  var ctx = createMockCtx();
  a.r = renderMod.createRenderer({ ctx: ctx, iso: iso, W: w, H: Math.round(w * 1.9) });
  a.iso = iso;
  a.g.setView(iso, { viewW: w, viewH: Math.round(w * 1.9), safeTop: 44, safeBottom: 34, capsuleBottom: 96 });
  a.g.startStory(2);
  a.r.applyEvents(a.g.consumeFx(), a.g);
  for (var i = 0; i < 90; i++) {
    a.g.tick(1 / 60);
    var evs = a.g.consumeFx();
    a.r.applyEvents(evs, a.g);
    a.r.draw(1 / 60, a.g);
  }
  var hudBottom = a.g.ui.plate ? a.g.ui.plate.y + a.g.ui.plate.h : a.g.ui.energy.y + a.g.ui.energy.h;
  check('宽度 ' + w + ' HUD 不与胶囊重叠', hudBottom > 96 || a.g.ui.hp.y > 96);

  /* HUD 各块互不压字：面板、按钮、大招键 */
  function overlaps(p, q) {
    return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  }
  var u = a.g.ui;
  check('宽度 ' + w + ' 英雄面板不与战况面板重叠', !overlaps(u.plate, u.waveLabel));
  check('宽度 ' + w + ' 按钮不压面板', !overlaps(u.pause, u.waveLabel) && !overlaps(u.sound, u.waveLabel));
  check('宽度 ' + w + ' 按钮不压大招键', !overlaps(u.pause, u.ultBtn) && !overlaps(u.sound, u.ultBtn));
  check('宽度 ' + w + ' HUD 在屏内', u.plate.x >= 0 && u.pause.x + u.pause.w <= w && u.ultBtn.x + u.ultBtn.w <= w);
});

console.log('\n绘制调用 ' + stats.ops + ' 次，文本 ' + stats.texts + ' 次');
if (problems.length) {
  console.log('\n✗ 发现 ' + problems.length + ' 个问题:');
  var seen = {};
  for (var pi = 0; pi < problems.length; pi++) {
    if (seen[problems[pi]]) continue;
    seen[problems[pi]] = 1;
    console.log('  - ' + problems[pi]);
  }
  process.exit(1);
} else {
  console.log('\n✓ render 回归全部通过');
}
