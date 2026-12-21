'use strict';
/* 主循环与关卡编排：既是战斗世界（world）的实现，也管场景机与存档。
 * combat.js / enemies.js 通过这里暴露的接口与游戏世界交互。 */

var arenaMod = require('./arena.js');
var combatMod = require('./combat.js');
var enemiesMod = require('./enemies.js');
var levelsMod = require('./levels.js');
var endlessMod = require('./endless.js');
var gestureMod = require('./gesture.js');
var upgradeMod = require('./upgrade.js');
var blessingsMod = require('./blessings.js');
var allyMod = require('./ally.js');
var magatamaMod = require('./magatama.js');

var M = arenaMod.M;
var STORE_KEY = 'xiahou_progress_v1';
var MAX_PARTICLES = 460;
/* 能打断主将读条的出手：旋斩、瞬移、大招，加上第三段撩挑（combat.js 里标 heavy）。
 * 普攻一二段不算——连段是可以无限按的，放开就等于主将永远读不出招。 */
var INTERRUPT_KINDS = { charged: 1, blink: 1, ult: 1 };

function createGame(storage, opts) {
  opts = opts || {};
  var g = {
    now: 0,
    viewW: opts.viewW || 375,
    viewH: opts.viewH || 667,
    safeTop: opts.safeTop || 0,
    safeBottom: opts.safeBottom || 0,
    capsuleBottom: opts.capsuleBottom || 0,
    iso: null,
    gesture: gestureMod.createGesture({}),
    scene: 'title',
    paused: false,
    state: {
      unlocked: 1,
      cleared: {},
      gold: 0,
      bestScore: 0,
      muted: false,
      seenHints: {},
      totalKills: 0,
      allyId: 'lvbu',
      magatama: { seq: 0, bag: [], worn: [] }
    },
    /* 战斗运行时 */
    mode: 'story',
    level: null,
    levelIndex: 0,
    arena: null,
    player: null,
    /* 菜单背景用的展示场地：只当地景，不进任何模拟 */
    showcase: arenaMod.createArena({
      w: 22, h: 17, pad: 0.5, theme: 'road',
      obstacles: [
        { kind: 'stone', x: 7.5, y: 6.4, w: 2, h: 2, tall: 1.15 },
        { kind: 'coffin', x: 15.1, y: 9.6, w: 2.4, h: 1.1, tall: 0.6 },
        { kind: 'wall', x: 11.6, y: 13.9, w: 3.4, h: 0.9, tall: 0.85 }
      ],
      gates: [{ x: 2, y: 1.7 }, { x: 19.7, y: 1.7 }]
    }),
    enemies: [],
    projectiles: [],
    aoes: [],
    pickups: [],
    particles: [],
    texts: [],
    arcs: [],
    rings: [],
    pending: [],
    waves: [],
    waveIndex: -1,
    intermission: 0,
    banner: null,
    combo: 0,
    comboT: 0,
    bestCombo: 0,
    score: 0,
    goldRun: 0,
    kills: 0,
    time: 0,
    outcome: null,
    outcomeAt: 0,
    shake: { mag: 0, t: 0, dur: 0 },
    flash: 0,
    /* 顿帧与慢动作：hitStop 用真实秒计（不跟着 timeScale 变慢，
     * 否则 0.16s 的顿帧在 0.35 倍速下会拖成 0.46s），
     * slowT 是慢动作剩余时长、slowScale 是这段时间的模拟步长倍率。 */
    hitStop: 0,
    slowT: 0,
    slowScale: 1,
    /* 局内祝福（肉鸽构筑）：blessPick 非空时模拟冻结、显示三选一；
     * stacks 记每条祝福叠了几层（描述里显示），mods 是战斗结算用的乘区。 */
    blessPick: null,
    blessStacks: {},
    blessMods: blessingsMod.freshMods(),
    fx: [],
    ui: {},
    rand: M.rng(opts.seed || (Date.now() % 100000))
  };

  g.endless = endlessMod.createEndless(storage);

  /* ---------------- 存档 ---------------- */
  g.loadProgress = function () {
    try {
      var raw = storage.get(STORE_KEY);
      if (raw && typeof raw === 'object') {
        g.state.unlocked = Math.max(1, Math.min(levelsMod.LEVEL_COUNT, raw.unlocked || 1));
        g.state.cleared = raw.cleared || {};
        g.state.gold = raw.gold || 0;
        g.state.bestScore = raw.bestScore || 0;
        g.state.muted = !!raw.muted;
        g.state.seenHints = raw.seenHints || {};
        g.state.totalKills = raw.totalKills || 0;
        g.state.upgrades = (raw.upgrades && typeof raw.upgrades === 'object') ? raw.upgrades : {};
        g.state.allyId = allyMod.allyAt(raw.allyId).id;
        if (raw.magatama && typeof raw.magatama === 'object') {
          g.state.magatama = {
            seq: raw.magatama.seq || 0,
            bag: Array.isArray(raw.magatama.bag) ? raw.magatama.bag : [],
            worn: Array.isArray(raw.magatama.worn) ? raw.magatama.worn : []
          };
        }
      }
    } catch (err) {
      console.error('[UndeadSlayer] progress load error', err);
    }
    return g.state;
  };

  g.saveProgress = function () {
    try { storage.set(STORE_KEY, g.state); } catch (err) { console.error('[UndeadSlayer] progress save error', err); }
  };

  g.loadProgress();
  g.upgrades = upgradeMod.createUpgrades(g.state);
  g.magatama = magatamaMod.createCollection(g.state);
  /* 战斗开局快照一次乘区（商店只在标题页可进，局内不会变） */
  g.mods = g.upgrades.mods();

  g.resetAll = function () {
    g.state.unlocked = 1;
    g.state.cleared = {};
    g.state.gold = 0;
    g.state.bestScore = 0;
    g.state.seenHints = {};
    g.state.totalKills = 0;
    g.upgrades.reset();
    g.state.magatama = { seq: 0, bag: [], worn: [] };
    g.magatama = magatamaMod.createCollection(g.state);
    g.mods = g.upgrades.mods();
    g.saveProgress();
    g.endless.reset();
  };

  /* ---------------- 场景 ---------------- */
  function bindShowcase() {
    if (g.iso) {
      g.iso.bind(g.showcase);
      g.iso.camX = g.showcase.w / 2;
      g.iso.camY = g.showcase.h / 2;
      g.iso.clampCam();
    }
  }

  g.toTitle = function () {
    g.scene = 'title';
    g.clearBattle();
    bindShowcase();
    g.emit('scene', { scene: 'title' });
  };

  g.toSelect = function () {
    g.scene = 'select';
    g.clearBattle();
    bindShowcase();
    g.emit('scene', { scene: 'select' });
  };

  g.openBrief = function (levelIndex) {
    var lv = levelsMod.levelAt(levelIndex);
    g.levelIndex = lv.id;
    g.scene = 'brief';
    /* 把真实战场摆进引子页：玩家先看清地形，再决定进不进去 */
    prepareArena(lv.arena, lv.start || { x: lv.arena.w / 2, y: lv.arena.h * 0.72 });
    g.emit('ui', { name: 'open' });
  };

  g.clearBattle = function () {
    g.enemies.length = 0;
    g.projectiles.length = 0;
    g.aoes.length = 0;
    g.pickups.length = 0;
    g.particles.length = 0;
    g.texts.length = 0;
    g.arcs.length = 0;
    g.rings.length = 0;
    g.pending.length = 0;
    g.banner = null;
    g.combo = 0;
    g.comboT = 0;
    g.bestCombo = 0;
    g.score = 0;
    g.goldRun = 0;
    g.kills = 0;
    g.time = 0;
    g.hitStop = 0;
    g.slowT = 0;
    g.slowScale = 1;
    g.outcome = null;
    g.outcomeAt = 0;
    g.result = null;
    g.endlessResult = null;
    g.intermissionTimer = null;
    g.intermission = 0;
    g.waveStarted = false;
    g.waveScale = null;
    g.endlessWave = 0;
    g.damageTakenScale = 1;
    g.waveIndex = -1;
    /* 关卡目标：null 即默认的"歼灭全部波次"。goalT 是已累计秒数（守点/限时都用它） */
    g.goal = null;
    g.goalT = 0;
    g.goalDone = false;
    g.goalInside = false;
    g.goalInT = 0;
    g.markSeen = false;
    g.markAlive = false;
    g.markName = '';
    g.shake.mag = 0;
    g.shake.t = 0;
    /* 祝福是当局构筑：开新局一律清空，商店强化（存档）不受影响 */
    g.blessPick = null;
    g.blessStacks = {};
    g.blessMods = blessingsMod.freshMods();
    /* 副将援护：能量每局重攒，选中哪位跟存档走 */
    g.allyState = allyMod.createAllyRun(g.state.allyId);
    g.gesture.reset();
  };

  function prepareArena(spec, start) {
    g.arena = arenaMod.createArena(spec);
    g.mods = g.upgrades.mods();
    /* 勾玉上阵词条：与商店强化叠进同一组乘区，战斗内不再区分来源 */
    var wm = g.magatama.wornMods();
    g.mods.dmgScale *= (1 + wm.dmg / 100);
    g.mods.bonusHp += wm.hp;
    g.mods.speedMul *= (1 + wm.speed / 100);
    g.mods.potionMul *= (1 + wm.potion / 100);
    g.mods.goldMul *= (1 + wm.gold / 100);
    g.mods.rollCdMul = Math.max(0.5, g.mods.rollCdMul * (1 - wm.rollCd / 100));
    g.mods.blinkDmg = 1 + wm.blinkDmg / 100;
    var maxHp = combatMod.TUNE.maxHp + g.mods.bonusHp;
    g.player = combatMod.createPlayer({
      x: start.x, y: start.y,
      maxHp: maxHp, hp: maxHp,
      speedMul: g.mods.speedMul,
      rollCdMul: g.mods.rollCdMul
    });
    if (g.iso) {
      g.iso.bind(g.arena);
      g.iso.camX = g.player.x;
      g.iso.camY = g.player.y;
      g.iso.clampCam();
    }
  }

  g.startStory = function (levelIndex) {
    var lv = levelsMod.levelAt(levelIndex);
    g.mode = 'story';
    g.level = lv;
    g.levelIndex = lv.id;
    g.waves = lv.waves;
    g.tier = lv.tier || 1;
    g.scale = levelsMod.scaleOf(lv.id, lv.tier);
    prepareArena(lv.arena, lv.start || { x: lv.arena.w / 2, y: lv.arena.h * 0.72 });
    g.clearBattle();
    g.goal = lv.goal || null;
    g.markName = (lv.goal && lv.goal.markName) || '';
    g.scene = 'battle';
    g.paused = false;
    g.banner = { text: '第 ' + lv.id + ' 章 · ' + lv.name, sub: lv.hint || '', t: 0, life: 2.8 };
    g.state.seenHints['lv' + lv.id] = true;
    g.saveProgress();
    g.layout();
    g.emit('waveStart', { wave: 0, label: lv.name, boss: !!lv.boss });
  };

  g.startEndless = function () {
    g.mode = 'endless';
    g.level = { id: 0, name: '极限模式', arena: endlessMod.ARENA, waves: [] };
    g.levelIndex = 0;
    g.waves = [];
    g.tier = 0;
    prepareArena(endlessMod.ARENA, { x: endlessMod.ARENA.w / 2, y: endlessMod.ARENA.h * 0.72 });
    g.clearBattle();
    g.scene = 'battle';
    g.paused = false;
    g.banner = { text: '极限模式', sub: '亡灵无穷无尽，撑得越久分数越高', t: 0, life: 2.8 };
    g.layout();
    g.emit('waveStart', { wave: 0, label: '极限模式', boss: false });
  };

  g.retry = function () {
    if (g.mode === 'endless') g.startEndless();
    else g.startStory(g.levelIndex);
  };

  g.nextLevel = function () {
    var next = g.levelIndex + 1;
    if (next > levelsMod.LEVEL_COUNT) { g.toSelect(); return false; }
    g.startStory(next);
    return true;
  };

  g.setPaused = function (v) {
    g.paused = !!v;
    g.layout();
    g.emit('ui', { name: v ? 'pause' : 'resume' });
  };
  g.togglePause = function () { g.setPaused(!g.paused); };

  g.toggleMute = function () {
    g.state.muted = !g.state.muted;
    g.saveProgress();
    g.emit('ui', { name: g.state.muted ? 'unmute' : 'mute' });
  };

  /* ---------------- 视图与输入 ---------------- */
  g.setView = function (iso, info) {
    g.iso = iso;
    if (info) {
      g.viewW = info.viewW || g.viewW;
      g.viewH = info.viewH || g.viewH;
      g.safeTop = info.safeTop === undefined ? g.safeTop : info.safeTop;
      g.safeBottom = info.safeBottom === undefined ? g.safeBottom : info.safeBottom;
      if (info.capsuleBottom !== undefined) g.capsuleBottom = info.capsuleBottom || 0;
    }
    if (g.arena && (g.scene === 'battle' || g.scene === 'brief')) iso.bind(g.arena);
    else iso.bind(g.showcase);
    g.layout();
  };

  g.screenToWorld = function (sx, sy) {
    if (!g.iso) return { x: sx, y: sy };
    return g.iso.s2w(sx, sy);
  };

  /* 屏幕方向向量 → 世界方向向量 */
  g.dirToWorld = function (dx, dy) {
    if (!g.iso) return { x: dx, y: dy };
    var du = dx / (g.iso.tileW * 0.5);
    var dv = dy / (g.iso.tileH * 0.5);
    return M.norm((du + dv) * 0.5, (dv - du) * 0.5);
  };

  g.onTouchStart = function (x, y, t) { g.gesture.begin(x, y, t); };
  g.onTouchMove = function (x, y, t) { g.gesture.move(x, y, t); };

  g.onTouchEnd = function (x, y, t) {
    g.gesture.end(x, y, t);
    var q = g.gesture.drain(t);
    for (var i = 0; i < q.length; i++) g.handleGesture(q[i]);
  };

  g.onTouchCancel = function () { g.gesture.cancel(); };

  /* 立即可用的点击入口（菜单/结算用），返回命中的控件名 */
  g.tapAt = function (x, y) {
    var hit = g.hitTest(x, y);
    if (hit) {
      g.activate(hit);
      return hit;
    }
    return null;
  };

  g.handleGesture = function (evt) {
    /* 非战斗场景：手势只用于 UI */
    if (g.scene !== 'battle') {
      if (evt.type === 'tap' || evt.type === 'doubleTap') {
        var hit = g.hitTest(evt.x, evt.y);
        if (hit) g.activate(hit);
        else g.emit('ui', { name: 'miss' });
      } else if (evt.type === 'swipe' && g.scene === 'title') {
        g.activate('toSelect');
      }
      return;
    }
    if (g.paused || g.outcome) {
      if ((evt.type === 'tap' || evt.type === 'doubleTap') && g.outcome) {
        var r = g.hitTest(evt.x, evt.y);
        if (r) g.activate(r);
      } else if ((evt.type === 'tap' || evt.type === 'doubleTap') && g.paused) {
        var r2 = g.hitTest(evt.x, evt.y);
        if (r2) g.activate(r2);
      }
      return;
    }
    /* 祝福三选一：只收选牌的点击，其余手势全部丢弃 */
    if (g.blessPick) {
      if (evt.type === 'tap' || evt.type === 'doubleTap') {
        var bh = g.hitTest(evt.x, evt.y);
        if (bh) g.activate(bh);
      }
      return;
    }

    var p = g.player;
    if (!p) return;

    if (evt.type === 'tap') {
      /* 控件命中优先；能量未满时大招按钮不吞掉走位点击 */
      var uiHit = g.hitTest(evt.x, evt.y);
      if (uiHit === 'pause' || uiHit === 'sound') { g.activate(uiHit); return; }
      if (uiHit === 'ult' && p.energy >= combatMod.ULT.cost) { g.activate('ult'); return; }
      if (uiHit === 'ally' && g.allyState && allyMod.ready(g.allyState)) { g.activate('ally'); return; }
      var w = g.screenToWorld(evt.x, evt.y);
      var land = g.arena.nearestWalkable(w.x, w.y, p.r);
      p.moveTarget = { x: land.x, y: land.y };
      g.emit('pointMark', { x: land.x, y: land.y });
      g.emit('ui', { name: 'tap' });
      return;
    }
    if (evt.type === 'hold') {
      p.charging = true;
      p.chargeT = 0;
      p.chargeAnnounced = false;
      p.chargeRatio = 0;
      g.emit('chargeStart', { x: p.x, y: p.y });
      return;
    }
    if (evt.type === 'holdCancel') {
      p.charging = false;
      p.chargeT = 0;
      g.emit('chargeCancel', { x: p.x, y: p.y });
      return;
    }
    if (evt.type === 'release') {
      var ratio = M.clamp(p.chargeT / combatMod.TUNE.chargeMs, 0, 1);
      p.charging = false;
      if (ratio > 0.12) combatMod.startCharged(p, g, ratio);
      else g.emit('chargeCancel', { x: p.x, y: p.y });
      p.chargeT = 0;
      return;
    }
    if (evt.type === 'doubleTap') {
      /* 双击翻滚：方向取两次点击连线，缺失时用"玩家→落点" */
      var dir = g.dirToWorld(evt.dirX, evt.dirY);
      if (Math.abs(evt.dirX) + Math.abs(evt.dirY) < 0.2) {
        var wp = g.screenToWorld(evt.x, evt.y);
        dir = M.norm(wp.x - p.x, wp.y - p.y);
      }
      combatMod.doRoll(p, g, dir.x, dir.y);
      return;
    }
    if (evt.type === 'swipe') {
      if (p.energy >= combatMod.ULT.cost) {
        combatMod.doUlt(p, g);
      } else {
        var from = g.screenToWorld(evt.x0, evt.y0);
        var to = g.screenToWorld(evt.x, evt.y);
        combatMod.doBlink(p, g, to.x, to.y);
        void from;
      }
      return;
    }
  };

  /* ---------------- 界面命中 ---------------- */
  function rect(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }

  function inside(r, x, y) {
    return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  /* 布局一次，渲染与命中测试共用同一份数据 */
  g.layout = function () {
    var W = g.viewW, H = g.viewH;
    var ui = g.ui;
    /* 横屏判定：宽明显大于高才走横屏分支（手机竖屏/桌面窄窗口仍走竖屏排版）。
     * 微信端始终竖屏，不受影响；改横屏排版权重时先确认竖屏回归没破。 */
    var land = W > H + 40 && W >= 560;
    ui.land = land;
    /* 微信右上角有系统胶囊按钮，HUD 整体下压到胶囊之下，避免点击被系统吞掉 */
    var padTop = Math.max(g.safeTop + 14, (g.capsuleBottom || 0) + 10);
    ui.padTop = padTop;
    /* 左上：征战徽记 + 头像 + 斜切血条 + 灵气 + 灵魂宝石；右上：STAGE 箭头 + 分数药丸。
     * 两块底板共享同一份宽度预算：窄屏先保证左边不溢出，右边再吃掉剩余宽度。
     * 渲染按这些矩形画，改数值要同步 render.js 的 drawHud。 */
    var barW = Math.min(150, W * 0.36);
    var plateW = 66 + barW;
    var rightW = M.clamp(W - plateW - 44, 110, 158);
    ui.lv = rect(10, padTop - 2, 42, 40);
    ui.portrait = rect(10, padTop + 42, 42, 42);
    ui.hp = rect(58, padTop, barW, 15);
    ui.energy = rect(58, padTop + 19, barW, 7);
    ui.gems = rect(58, padTop + 29, barW, 12);
    ui.blink = rect(10, padTop + 88, 42, 7);
    ui.plate = rect(6, padTop - 6, plateW, 54);
    ui.waveLabel = rect(W - rightW - 10, padTop - 6, rightW, 54);
    ui.status = rect((W - 136) / 2, padTop + 70, 136, 24);
    ui.pause = rect(W - 48, padTop + 66, 38, 38);
    ui.sound = rect(W - 92, padTop + 66, 38, 38);
    ui.ultBtn = rect(12, land ? H - g.safeBottom - 70 : padTop + 99, 56, 56);
    /* 副将援护钮：竖屏跟在右上按钮列下一格；横屏移到右下角（够得着、不挡视野） */
    ui.allyBtn = rect(W - 52, land ? H - g.safeBottom - 82 : padTop + 112, 46, 46);
    ui.bottom = rect(0, H - g.safeBottom, W, g.safeBottom);

    if (g.scene === 'title') {
      if (land) {
        /* 横屏：左半区留给书法 logo（渲染层画在 W*0.30），按钮列压右侧竖排居中。
         * 高度不够（如手机横过来的 390）也放得下：五钮总高 268 + 底牌上下留白。 */
        var bw = 240, bx = Math.round(W * 0.58);
        var bh = 54 + 58 + 58 + 44 + 54;
        var cy = Math.max((g.safeTop || 0) + 20, Math.round((H - bh) / 2) + 30);
        ui.start = rect(bx, cy, bw, 54);
        ui.endless = rect(bx, cy + 58, bw, 54);
        ui.levels = rect(bx, cy + 116, bw, 54);
        ui.rules = rect(bx, cy + 174, bw, 44);
        ui.upgrade = rect(bx, cy + 222, bw, 54);
      } else {
        /* 压缩间距给金币强化腾行：底部还要让给"累计金币"横幅，整列不能压到它 */
        var bw = Math.min(240, W - 80), bx = (W - bw) / 2;
        var cy = H * 0.52;
        ui.start = rect(bx, cy, bw, 54);
        ui.endless = rect(bx, cy + 62, bw, 54);
        ui.levels = rect(bx, cy + 124, bw, 54);
        ui.rules = rect(bx, cy + 186, bw, 46);
        ui.upgrade = rect(bx, cy + 240, bw, 46);
      }
    } else if (g.scene === 'shop') {
      /* 商店双页：金币强化 / 勾玉背包。tab 常驻页头，内容按页布局。
       * 头部从上到下：标题 → 页签 → 军资牌 → 内容，互相不让位就会压字。
       * 横屏压成单行头：标题居左、页签居中、军资牌+返回挤右侧，内容区从 safeTop+66 起。 */
      var tabW = Math.min(120, (W - 40) / 2);
      var headY = land ? (g.safeTop || 0) + 14 : (g.safeTop || 0) + 74;
      ui.shopTabs = [
        rect((W - 2 * tabW - 10) / 2, headY, tabW, 32),
        rect((W - 2 * tabW - 10) / 2 + tabW + 10, headY, tabW, 32)
      ];
      if (land) {
        ui.back = rect(W - 96, headY - 6, 84, 44);
        ui.shopGold = rect(W - 228, headY - 2, 120, 40);
      }
      if (g.shopTab === 'magatama') {
        /* 勾玉页：上阵 3 槽横排 + 背包 12 格（6×2）+ 分解钮 */
        var gw = Math.min(88, Math.floor((W - 40) / 3 - 8));
        var gx0 = (W - (3 * gw + 2 * 8)) / 2;
        var by0 = land ? (g.safeTop || 0) + 152 : (g.safeTop || 0) + 228;
        ui.gemWorn = [];
        for (var gwI = 0; gwI < magatamaMod.WORN_CAP; gwI++) {
          ui.gemWorn.push(rect(gx0 + gwI * (gw + 8), by0 - 70, gw, 62));
        }
        ui.gemBag = [];
        var cols = 6;
        var bw = Math.min(50, Math.floor((W - 44) / 6 - 6));
        var bx0 = (W - (cols * bw + (cols - 1) * 6)) / 2;
        var by0b = land ? (g.safeTop || 0) + 152 : (g.safeTop || 0) + 228;
        for (var bI = 0; bI < magatamaMod.BAG_CAP; bI++) {
          ui.gemBag.push(rect(bx0 + (bI % cols) * (bw + 6), by0b + Math.floor(bI / cols) * (bw + 8), bw, bw));
        }
        if (land) {
          /* 横屏：分解钮右移到背包右侧竖排，不再往下顶（矮横屏底部没地方） */
          ui.gemSalvage = rect(bx0 + cols * (bw + 6) + 12, by0b + bw + 8, 150, 44);
        } else {
          /* 分解钮再下移一档：背包底下的那行小字压着它的上边框 */
          ui.gemSalvage = rect((W - 200) / 2, by0b + 2 * (bw + 8) + 36, 200, 44);
        }
        if (!land) {
          ui.back = rect((W - 160) / 2, H - (g.safeBottom || 0) - 58, 160, 46);
        }
      } else {
        /* 强化商店：羊皮长板列出 6 条升级，整行可点购买，底部返回标题。
         * 行高按剩余高度自适应，矮屏（520）也放得下 6 行 + 返回。
         * 横屏：头部单行后内容直接起排，返回钮在页头右上（见 land 分支），底部全留给行。 */
        var sw = Math.min(320, W - 28);
        var sx = (W - sw) / 2;
        var gap = 6;
        var y0 = land ? (g.safeTop || 0) + 66 : (g.safeTop || 0) + 158;
        var avail = land
          ? H - (g.safeTop || 0) - 66 - 8
          : H - (g.safeTop || 0) - 158 - (g.safeBottom || 0) - 64;
        var rowH = Math.max(42, Math.min(56, Math.floor((avail - 5 * gap) / 6)));
        ui.shopItems = [];
        for (var s = 0; s < upgradeMod.UPGRADES.length; s++) {
          ui.shopItems.push({
            id: upgradeMod.UPGRADES[s].id,
            rect: rect(sx + 10, y0 + s * (rowH + gap), sw - 20, rowH)
          });
        }
        if (!land) {
          ui.back = rect((W - 160) / 2, y0 + upgradeMod.UPGRADES.length * (rowH + gap) + 10, 160, 48);
        }
      }
      if (!land) {
        var gsw = Math.min(320, W - 28);
        ui.shopGold = rect((W - gsw) / 2, (g.safeTop || 0) + 112, gsw, 40);
      }
    } else if (g.scene === 'select') {
      /* 行军地图：8 章沿蛇形行军线从下往上铺开，命中的仍是同一份 cells.r */
      var pad = 14;
      var march = [[0.20, 0.90], [0.50, 0.80], [0.79, 0.68], [0.60, 0.53],
        [0.26, 0.46], [0.15, 0.29], [0.45, 0.19], [0.76, 0.07]];
      var mx = W * 0.08, mw = W * 0.84;
      /* 地图板要留出顶部的标题+资源牌（渲染层画到 safeTop+104），
       * 底部再让给返回/极限按钮；矮屏上不能再按 0.235 比例硬铺。
       * 横屏高度吃紧：标题行压缩、地图板上下各让 84/56。 */
      var my = land
        ? Math.max(H * 0.16, (g.safeTop || 0) + 116)
        : Math.max(H * 0.235, (g.safeTop || 0) + 142);
      var mh = land
        ? Math.max(H * 0.34, H - g.safeBottom - 56 - my)
        : Math.max(H * 0.30, H - g.safeBottom - 108 - my);
      var ns = land
        ? Math.min(64, Math.max(46, W * 0.13))
        : Math.min(76, Math.max(54, W * 0.185));
      ui.cells = [];
      for (var i = 0; i < levelsMod.LEVEL_COUNT; i++) {
        var node = march[i % march.length];
        var ncx = mx + node[0] * mw, ncy = my + node[1] * mh;
        ui.cells.push({
          index: i + 1,
          cx: ncx, cy: ncy,
          r: rect(ncx - ns * 0.55, ncy - ns * 0.72, ns * 1.1, ns * 1.44)
        });
      }
      ui.map = rect(mx, my, mw, mh);
      if (land) {
        /* 横屏：返回/极限按钮压底边一行，高度减半都不破 */
        ui.back = rect(pad, H - g.safeBottom - 52, 110, 44);
        ui.endless = rect(W - pad - 130, H - g.safeBottom - 52, 130, 44);
      } else {
        ui.back = rect(pad, H - g.safeBottom - 66, 110, 48);
        ui.endless = rect(W - pad - 130, H - g.safeBottom - 66, 130, 48);
      }
    } else if (g.scene === 'brief') {
      var w2 = Math.min(260, W - 70);
      if (land) {
        /* 横屏：简报羊皮纸占上部，底部一行横排 [开始] [三张点将卡] [返回]，
         * 竖排两行按钮（168px）在 390 高的横屏里根本放不下。 */
        var bh2 = H - g.safeBottom - 74;
        ui.go = rect(20, bh2, 132, 56);
        ui.back = rect(W - 112, bh2, 92, 56);
        ui.allyBtns = [];
        var aw = Math.min(96, Math.floor((W - 132 - 92 - 80) / 3 - 8));
        var ax0 = Math.round((W - (3 * aw + 2 * 8)) / 2);
        var ay = H - g.safeBottom - 78;
        for (var ab = 0; ab < allyMod.ALLIES.length; ab++) {
          ui.allyBtns.push({ id: allyMod.ALLIES[ab].id, rect: rect(ax0 + ab * (aw + 8), ay, aw, 64) });
        }
      } else {
        var x2 = (W - w2) / 2;
        ui.go = rect(x2, H - g.safeBottom - 118, w2, 56);
        ui.back = rect(x2, H - g.safeBottom - 52, w2, 42);
        /* 副将点将：战前选一位上阵，选择跟存档走。
         * 卡高 64：名字/招式/一句话效果三行都要留在框里，56 高时最后一行压到边框上。 */
        ui.allyBtns = [];
        var aw = Math.min(96, Math.floor((W - 60) / 3 - 8));
        var ax0 = (W - (3 * aw + 2 * 8)) / 2;
        var ay = H - g.safeBottom - 196;
        for (var ab = 0; ab < allyMod.ALLIES.length; ab++) {
          ui.allyBtns.push({ id: allyMod.ALLIES[ab].id, rect: rect(ax0 + ab * (aw + 8), ay, aw, 64) });
        }
      }
    } else if (g.scene === 'rules') {
      if (land) {
        /* 横屏：规则双列（渲染层配合分栏），关闭钮压底边 */
        ui.close = rect((W - 160) / 2, H - g.safeBottom - 50, 160, 42);
      } else {
        var w4 = Math.min(260, W - 60);
        ui.close = rect((W - w4) / 2, H - g.safeBottom - 78, w4, 52);
      }
    }
    /* 暂停面板：只在真正暂停时给出可点区域，避免误触走位 */
    if (g.scene === 'battle' && g.paused && !g.outcome) {
      var wp = Math.min(240, W - 80), xp = (W - wp) / 2;
      ui.resume = rect(xp, H * 0.48, wp, 54);
      ui.quit = rect(xp, H * 0.48 + 64, wp, 46);
    } else {
      ui.resume = null;
      ui.quit = null;
    }
    /* 祝福三选一：三张竖排牌居中悬浮在战场之上 */
    if (g.scene === 'battle' && g.blessPick) {
      var cw = Math.min(98, Math.floor((W - 44) / 3 - 8));
      var total = 3 * cw + 2 * 10;
      var cx0 = (W - total) / 2;
      ui.blessCards = [rect(cx0, H * 0.36, cw, 132), rect(cx0 + cw + 10, H * 0.36, cw, 132), rect(cx0 + 2 * (cw + 10), H * 0.36, cw, 132)];
    } else {
      ui.blessCards = null;
    }
    /* 战斗中的结算面板（scene 仍是 battle，用 outcome 区分） */
    if (g.outcome) {
      var w3 = Math.min(252, W - 64), x3 = (W - w3) / 2;
      /* 面板几何由布局给出，按钮才不会压住最后一行「评价」；行数与 render.js 的 rows 一致。
       * 底部再多留 16px：羊皮四角有回纹，最后一行不能贴着角画。 */
      var extraLine = (g.outcome === 'win' && g.mode === 'story') ? 2 :
        ((g.mode === 'endless' && g.endlessResult && g.endlessResult.newBest) ? 1 : 0);
      var panelH = (6 + extraLine) * 26 + 34;
      /* 横屏矮屏：面板上移（H*0.38 会把按钮列顶出屏），保证面板+按钮整组都在屏内 */
      var panelY = land
        ? Math.max((g.safeTop || 0) + 34, Math.min(H * 0.30, H - (54 + 8 + 46 + panelH + 40)))
        : H * 0.38;
      ui.resultPanel = rect((W - Math.min(W - 60, 300)) / 2, panelY, Math.min(W - 60, 300), panelH);
      /* 按钮列整体从底部安全区往上顶：矮屏（320×568）带解锁行时原本只剩 4px 余量 */
      var stackH = 54 + 8 + 46;
      var yy = Math.max(H * 0.58, panelY + panelH + 16);
      var yLimit = H - g.safeBottom - 10;
      if (yy + stackH > yLimit) yy = Math.max(panelY + panelH + 10, yLimit - stackH);
      ui.primary = rect(x3, yy, w3, 54);
      ui.secondary = rect(x3, yy + 62, (w3 - 10) / 2, 46);
      ui.tertiary = rect(x3 + (w3 + 10) / 2, yy + 62, (w3 - 10) / 2, 46);
    } else {
      ui.resultPanel = null;
      ui.primary = null;
      ui.secondary = null;
      ui.tertiary = null;
    }
    ui.viewW = W;
    ui.viewH = H;
    ui.scene = g.scene;
    return ui;
  };

  g.hitTest = function (x, y) {
    var ui = g.ui;
    if (g.scene === 'battle') {
      if (g.outcome) {
        if (inside(ui.primary, x, y)) return 'primary';
        if (inside(ui.secondary, x, y)) return 'secondary';
        if (inside(ui.tertiary, x, y)) return 'tertiary';
        return null;
      }
      if (g.paused) {
        if (inside(ui.resume, x, y)) return 'resume';
        if (inside(ui.quit, x, y)) return 'quitRun';
        return null;
      }
      /* 祝福三选一挂场上时吞掉所有点击：只能点牌，不许误触走位 */
      if (g.blessPick && ui.blessCards) {
        for (var bc = 0; bc < ui.blessCards.length; bc++) {
          if (inside(ui.blessCards[bc], x, y)) return 'bless:' + bc;
        }
        return null;
      }
      if (inside(ui.pause, x, y)) return 'pause';
      if (inside(ui.sound, x, y)) return 'sound';
      if (inside(ui.ultBtn, x, y)) return 'ult';
      if (g.allyState && inside(ui.allyBtn, x, y)) return 'ally';
      return null;
    }
    if (g.scene === 'title') {
      if (inside(ui.start, x, y)) return 'start';
      if (inside(ui.endless, x, y)) return 'toEndless';
      if (inside(ui.levels, x, y)) return 'toSelect';
      if (inside(ui.rules, x, y)) return 'toRules';
      if (inside(ui.upgrade, x, y)) return 'toShop';
      return null;
    }
    if (g.scene === 'shop') {
      if (ui.shopTabs) {
        for (var st = 0; st < ui.shopTabs.length; st++) {
          if (inside(ui.shopTabs[st], x, y)) return 'shopTab:' + st;
        }
      }
      if (g.shopTab === 'magatama') {
        if (ui.gemBag) {
          for (var gb = 0; gb < ui.gemBag.length; gb++) {
            if (inside(ui.gemBag[gb], x, y)) return 'gemToggle:' + gb;
          }
        }
        if (inside(ui.gemSalvage, x, y)) return 'gemSalvage';
        if (inside(ui.back, x, y)) return 'toTitle';
        return null;
      }
      if (ui.shopItems) {
        for (var s2 = 0; s2 < ui.shopItems.length; s2++) {
          if (inside(ui.shopItems[s2].rect, x, y)) return 'shopBuy:' + s2;
        }
      }
      if (inside(ui.back, x, y)) return 'toTitle';
      return null;
    }
    if (g.scene === 'select') {
      if (ui.cells) {
        for (var i = 0; i < ui.cells.length; i++) {
          if (inside(ui.cells[i].r, x, y)) return 'level:' + ui.cells[i].index;
        }
      }
      if (inside(ui.back, x, y)) return 'toTitle';
      if (inside(ui.endless, x, y)) return 'toEndless';
      return null;
    }
    if (g.scene === 'brief') {
      if (ui.allyBtns) {
        for (var ab = 0; ab < ui.allyBtns.length; ab++) {
          if (inside(ui.allyBtns[ab].rect, x, y)) return 'allySel:' + ab;
        }
      }
      if (inside(ui.go, x, y)) return 'begin';
      if (inside(ui.back, x, y)) return 'toSelect';
      return null;
    }
    if (g.scene === 'rules') {
      if (inside(ui.close, x, y)) return 'toTitle';
      return null;
    }
    if (g.scene === 'result') {
      if (inside(ui.primary, x, y)) return 'primary';
      if (inside(ui.secondary, x, y)) return 'secondary';
      if (inside(ui.tertiary, x, y)) return 'tertiary';
      return null;
    }
    return null;
  };

  g.activate = function (name) {
    if (name === 'start') { g.openBrief(g.state.unlocked); return; }
    if (name === 'toEndless') { g.startEndless(); return; }
    if (name === 'toSelect') { g.toSelect(); return; }
    if (name === 'toTitle') { g.toTitle(); return; }
    if (name === 'toRules') { g.scene = 'rules'; bindShowcase(); g.layout(); g.emit('ui', { name: 'rules' }); return; }
    if (name === 'toShop') { g.scene = 'shop'; g.shopTab = 'upgrade'; bindShowcase(); g.layout(); g.emit('ui', { name: 'shop' }); return; }
    if (name.indexOf && name.indexOf('shopTab:') === 0) {
      g.shopTab = parseInt(name.slice(8), 10) === 1 ? 'magatama' : 'upgrade';
      g.layout();
      return;
    }
    if (name.indexOf && name.indexOf('gemToggle:') === 0) {
      var gi = parseInt(name.slice(10), 10);
      var bagArr = g.state.magatama.bag;
      if (bagArr[gi]) {
        g.magatama.toggle(bagArr[gi].uid);
        g.saveProgress();
        g.emit('ui', { name: 'gemToggle' });
      }
      return;
    }
    if (name === 'gemSalvage') {
      var wornUids = g.state.magatama.worn.slice();
      var goldGain = 0;
      for (var si = g.state.magatama.bag.length - 1; si >= 0; si--) {
        var uid = g.state.magatama.bag[si].uid;
        if (wornUids.indexOf(uid) < 0) goldGain += g.magatama.salvage(uid);
      }
      if (goldGain > 0) {
        g.state.gold += goldGain;
        g.saveProgress();
        g.emit('ui', { name: 'gemSalvaged', gold: goldGain });
      } else {
        g.emit('ui', { name: 'gemSalvageNone' });
      }
      return;
    }
    if (name.indexOf && name.indexOf('shopBuy:') === 0) {
      var bi = parseInt(name.slice(8), 10);
      var up = upgradeMod.UPGRADES[bi];
      if (up && g.upgrades.buy(up.id)) {
        /* 买到后立刻刷新快照与存档，下一场战斗就吃得到新数值 */
        g.mods = g.upgrades.mods();
        g.saveProgress();
        g.emit('ui', { name: 'shopBuy' });
      } else if (up) {
        g.emit('ui', { name: g.upgrades.levelOf(up.id) >= up.max ? 'maxed' : 'noGold' });
      }
      return;
    }
    if (name === 'begin') {
      var idx = g.levelIndex;
      g.startStory(idx);
      return;
    }
    if (name.indexOf && name.indexOf('level:') === 0) {
      var li = parseInt(name.slice(6), 10);
      if (li <= g.state.unlocked) g.openBrief(li);
      else g.emit('ui', { name: 'locked' });
      return;
    }
    if (name === 'pause') { g.togglePause(); g.layout(); return; }
    if (name === 'ally') {
      if (g.allyState && allyMod.ready(g.allyState)) allyMod.startAssist(g.allyState, g);
      else g.emit('ui', { name: 'allyNotReady' });
      return;
    }
    if (name.indexOf && name.indexOf('allySel:') === 0) {
      var ai = parseInt(name.slice(8), 10);
      if (allyMod.ALLIES[ai]) {
        g.state.allyId = allyMod.ALLIES[ai].id;
        g.saveProgress();
        g.emit('ui', { name: 'allySel' });
      }
      return;
    }
    if (name.indexOf && name.indexOf('bless:') === 0) {
      g.pickBlessing(parseInt(name.slice(6), 10));
      return;
    }
    if (name === 'resume') { g.setPaused(false); g.layout(); return; }
    if (name === 'quitRun') { g.setPaused(false); g.toSelect(); g.layout(); return; }
    if (name === 'sound') { g.toggleMute(); return; }
    if (name === 'ult') {
      if (g.player && g.player.energy >= combatMod.ULT.cost) combatMod.doUlt(g.player, g);
      else g.emit('ui', { name: 'noEnergy' });
      return;
    }
    if (name === 'primary') {
      if (g.outcome === 'win') {
        if (g.mode === 'endless') g.startEndless();
        else if (g.levelIndex < levelsMod.LEVEL_COUNT) g.nextLevel();
        else g.toSelect();
      } else {
        g.retry();
      }
      g.layout();
      return;
    }
    if (name === 'secondary') { g.toSelect(); g.layout(); return; }
    if (name === 'tertiary') { g.retry(); g.layout(); return; }
    g.emit('ui', { name: name });
  };

  g.openRules = function () { g.scene = 'rules'; g.layout(); };

  /* ---------------- 波次 ---------------- */
  function currentWaves() {
    return g.mode === 'endless' ? [] : g.waves;
  }

  function endlessNextWaveSpec() {
    return g.endless.nextWave(g.endlessWave + 1, g.rand);
  }

  function startWave(spec) {
    g.waveIndex++;
    g.waveStarted = true;
    /* 极限模式：旧波没捡的掉落跟着清场，免得靠边角剩药无限续命 */
    if (g.mode === 'endless') g.pickups.length = 0;
    var base = g.time;
    var scale = g.mode === 'endless' ? spec.scale : g.scale;
    g.waveScale = scale;
    for (var i = 0; i < spec.spawns.length; i++) {
      var grp = spec.spawns[i];
      var count = grp.count || 1;
      var first = base + (grp.delay || 0);
      for (var k = 0; k < count; k++) {
        g.pending.push({
          type: grp.type,
          at: first + k * (grp.stagger || 0.3),
          gate: grp.gate === undefined ? (i % (g.arena.gates.length || 1)) : grp.gate,
          warn: grp.warn || (grp.type === 'bossZhang' || grp.type === 'bossLu' ? 2.0 : 0.55),
          bossScale: grp.bossScale || 1,
          mark: !!grp.mark,
          markHp: grp.hp || 1,
          scale: scale
        });
      }
    }
    g.banner = {
      text: g.mode === 'endless' ? ('第 ' + (g.waveIndex + 1) + ' 波') : ('第 ' + (g.waveIndex + 1) + ' 波 · ' + spec.label),
      sub: '', t: 0, life: 1.6
    };
    g.emit('waveStart', { wave: g.waveIndex, label: spec.label, boss: isBossSpec(spec) });
  }

  function isBossSpec(spec) {
    for (var i = 0; i < spec.spawns.length; i++) {
      var t = spec.spawns[i].type;
      if (t === 'bossZhang' || t === 'bossLu') return true;
    }
    return false;
  }

  /* ---------------- 局内祝福（肉鸽构筑） ---------------- */
  function openBlessing() {
    g.blessPick = { cards: blessingsMod.pick3(g.rand, g.waveIndex + 1) };
    g.layout();
    g.emit('blessOffer', { wave: g.waveIndex + 1 });
  }

  g.applyBlessing = function (b) {
    if (!b) return;
    var s = g.blessStacks;
    s[b.id] = (s[b.id] || 0) + 1;
    var bm = g.blessMods;
    var p = g.player;
    switch (b.apply) {
      case 'dmg': bm.dmgMul += b.v; break;
      case 'taken': bm.takenMul = Math.max(0.4, bm.takenMul * (1 - b.v)); break;
      case 'speed': if (p) p.speedMul = Math.max(0.4, p.speedMul * (1 + b.v)); break;
      case 'hp': if (p) { p.maxHp += b.v; p.hp = Math.min(p.maxHp, p.hp + b.v); } break;
      case 'heal': bm.healKill += b.v; break;
      case 'blink': if (p) p.blinkCdMul = Math.max(0.4, (p.blinkCdMul || 1) * (1 - b.v)); break;
      case 'roll': if (p) p.rollCdMul = Math.max(0.4, (p.rollCdMul || 1) * (1 - b.v)); break;
      case 'energy': bm.energyMul += b.v; break;
      case 'sweep': if (p) p.sweepMul = (p.sweepMul || 1) * (1 + b.v); break;
      case 'ult': if (p) p.ultMul = (p.ultMul || 1) * (1 + b.v); break;
      case 'chain': if (p) p.chainAdd = (p.chainAdd || 0) + b.v; break;
    }
  };

  g.pickBlessing = function (index) {
    if (!g.blessPick || !g.blessPick.cards[index]) return false;
    var card = g.blessPick.cards[index];
    g.applyBlessing(card);
    g.emit('blessPick', {
      id: card.id, name: card.name, rar: card.rar,
      x: g.player ? g.player.x : 0, y: g.player ? g.player.y : 0
    });
    g.blessPick = null;
    /* 波间隔在清场那一刻就已经开始计时；选完牌把余量清零，
     * 下一帧 maybeAdvance 自然开下一波。置成 null 会让它把
     * "清场→发牌"整段再走一遍，无限重复发牌。 */
    g.intermissionTimer = 0;
    g.layout();
    return true;
  };

  function maybeAdvance(dt) {
    if (g.outcome) return;
    /* 祝福三选一挂在场上：模拟已被上层冻结，这里也不再推进 */
    if (g.blessPick) return;
    /* 场上还有亡灵或待出怪的编组时不推进 */
    if (g.pending.length > 0 || g.enemies.length > 0) return;

    var waves = currentWaves();
    var nextSpec = g.mode === 'story' ? waves[g.waveIndex + 1] : null;
    if (g.mode === 'story' && (!nextSpec || (g.waveStarted && g.waveIndex >= waves.length - 1))) {
      if (!goalNeedsMoreWaves()) {
        win();
        return;
      }
    }
    var wait;
    if (!g.waveStarted) wait = (g.mode === 'endless') ? 1.0 : 1.3;
    else wait = (g.mode === 'endless') ? 2.0 : 1.5;
    if (g.intermissionTimer === null) {
      g.intermissionTimer = wait;
      if (g.waveStarted) {
        g.emit('waveCleared', { wave: g.waveIndex + 1 });
        if (g.mode === 'story') g.gainEnergy(10);
        /* 极限模式的肉鸽节奏：清一波换一张祝福，三选一点完才开下一波 */
        if (g.mode === 'endless') openBlessing();
      }
    }
    g.intermissionTimer -= dt;
    if (g.intermissionTimer > 0) return;
    g.intermissionTimer = null;
    if (g.mode === 'endless') {
      g.endlessWave++;
      startWave(endlessNextWaveSpec());
    } else {
      startWave(waveSpecAt(g.waveIndex + 1));
    }
  }

  /* 守点/限时的"时辰"没到，最后一波打完也不算过：编组从头再压一遍。
   * 循环节奏沿用原编排的间隔，不额外堆量——压力来自"还要再撑多久"，不是新兵种。 */
  function goalNeedsMoreWaves() {
    var goal = g.goal;
    if (!goal) return false;
    if (goal.type === 'hold' || goal.type === 'survive') return g.goalT < goal.time;
    /* 点杀章：规格随编组进场，不斩了它这一波本来就清不掉，无需续波 */
    return false;
  }

  function waveSpecAt(i) {
    var waves = currentWaves();
    if (i < waves.length) return waves[i];
    var cyc = waves.length || 1;
    return waves[((i % cyc) + cyc) % cyc];
  }

  /* ---------------- 关卡目标 ---------------- */
  function updateGoal(dt) {
    var goal = g.goal;
    var p = g.player;
    if (!goal || g.outcome || !p || p.dead) return;
    if (goal.type === 'survive') {
      g.goalT = Math.min(goal.time, g.time);
      if (g.time >= goal.time) goalCleared();
      return;
    }
    if (goal.type === 'hold') {
      var inside = M.dist(p.x, p.y, goal.at.x, goal.at.y) <= goal.r + p.r;
      if (inside !== g.goalInside) {
        g.goalInside = inside;
        g.emit(inside ? 'goalEnter' : 'goalLeave', { r: goal.r });
      }
      /* 离开圈就断：只停表，不倒扣——守点最怕的是"白打了"，
       * 进度倒退会让玩家不敢出去救人，反而把目标玩成站桩。 */
      if (inside) {
        g.goalInT += dt;
        g.goalT = Math.min(goal.time, g.goalT + dt);
        if (g.goalT >= goal.time) goalCleared();
      }
    }
  }

  function goalCleared() {
    if (g.goalDone) return;
    g.goalDone = true;
    win();
  }

  /* HUD 与结算面板共用的目标文案。返回 null 表示默认的歼灭章。 */
  g.goalStatus = function () {
    var goal = g.goal;
    if (!goal) return null;
    if (goal.type === 'assassin') {
      return {
        kind: 'mark', label: goal.label || '斩主将',
        value: g.markAlive ? '在阵' : (g.markSeen ? '已斩' : '未现身'),
        prog: g.markSeen ? (g.markAlive ? 0 : 1) : 0, total: 1
      };
    }
    var left = Math.max(0, goal.time - g.goalT);
    var paused = goal.type === 'hold' && !g.goalInside;
    return {
      kind: goal.type, label: goal.label || (goal.type === 'hold' ? '守住阵地' : '撑住'),
      /* 限时的读数取"还剩多久"，守点取"已撑多久"：守点是攒进度，看着涨才有反馈 */
      value: (goal.type === 'hold' ? Math.floor(g.goalT) : Math.ceil(left)) + 's',
      prog: goal.type === 'hold' ? g.goalT : left,
      total: goal.time,
      paused: paused,
      hint: paused ? '出圈' : ''
    };
  };

  function spawnFromPending(item) {
    var gate = g.arena.gate(item.gate || 0);
    var pos = g.arena.nearestWalkable(gate.x, gate.y, 0.6);
    var e = enemiesMod.createEnemy(item.type, pos.x, pos.y, item.scale);
    e.spawnWarn = item.warn;
    e.state = 'spawn';
    e.stateT = 0;
    if (item.bossScale && item.bossScale !== 1) {
      e.maxHp = Math.round(e.maxHp * item.bossScale);
      e.hp = e.maxHp;
    }
    if (item.mark) {
      /* 点杀目标要多扛得住一轮乱战：血按 markHp 加厚，名字换成规格名。
       * 它同时也是一个"可以不管杂兵"的信号——玩家该为了它穿过人群。 */
      e.mark = true;
      e.maxHp = Math.max(1, Math.round(e.maxHp * (item.markHp || 1)));
      e.hp = e.maxHp;
      g.markSeen = true;
      g.markAlive = true;
      if (g.markName) e.name = g.markName;
      g.banner = { text: e.name, sub: '点杀目标 · 斩之即胜', t: 0, life: 2.6 };
    }
    g.enemies.push(e);
    g.emit('spawn', { x: pos.x, y: pos.y, type: item.type, warn: item.warn, elite: e.elite, boss: e.boss, mark: !!e.mark });
    if (e.boss) {
      g.banner = { text: e.name, sub: '主将现身', t: 0, life: 2.8, boss: e.type, title: e.title, alias: e.alias };
      g.shakeScreen(14, 0.7);
    }
    return e;
  }

  /* ---------------- 战斗接口（world） ---------------- */
  g.emit = function (type, data) {
    if (g.fx.length < 220) g.fx.push({ type: type, data: data || {}, t: 0 });
  };

  g.consumeFx = function () {
    var out = g.fx;
    g.fx = [];
    return out;
  };

  g.shakeScreen = function (mag, dur) {
    if (mag > g.shake.mag) { g.shake.mag = mag; g.shake.dur = dur || 0.3; g.shake.t = dur || 0.3; }
  };

  /* 顿帧：命中/斩杀的那一瞬间把模拟整帧冻住，特效层照旧在跑。
   * 取 max 而不是累加——旋镗一圈打八个，累加会把 0.04s 叠成半秒的卡顿。 */
  g.hitFreeze = function (sec) {
    if (g.hitStop < sec) g.hitStop = sec;
  };

  /* 慢动作：dur 秒内把模拟步长乘到 scale。同样取"更长/更慢"的那个，不叠加。 */
  g.slowMo = function (dur, scale) {
    if (dur > g.slowT) g.slowT = dur;
    if (scale < g.slowScale) g.slowScale = scale;
  };

  /* 连击倍率：分档跳，不做线性。
   * 原版那个让人上头的东西是"跳档"——屏幕上跳出一个新的字号和称号，
   * 分数肉眼可见地变肥。线性 +0.8%/击 谁都读不出来：砍满 60 连也才 1.48 倍，
   * 等于辛苦维持一整场，结算时和乱砍一场差不多。 */
  var COMBO_TIERS = [
    { at: 0,  mult: 1.0, name: '' },
    { at: 10, mult: 1.2, name: '小捷' },
    { at: 20, mult: 1.5, name: '破阵' },
    { at: 35, mult: 2.0, name: '先登' },
    { at: 55, mult: 2.6, name: '飞虎' },
    { at: 80, mult: 3.2, name: '无双' }
  ];

  g.comboTier = function () {
    var i = COMBO_TIERS.length - 1;
    while (i > 0 && g.combo < COMBO_TIERS[i].at) i--;
    return i;
  };

  g.comboMultiplier = function () { return COMBO_TIERS[g.comboTier()].mult; };
  g.comboTiers = COMBO_TIERS;

  g.onComboBreak = function () {
    if (g.combo >= 8) g.emit('comboBreak', { combo: g.combo });
    g.combo = 0;
    g.comboT = 0;
  };

  g.hasEnemyNear = function (x, y, dist) {
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!e.alive) continue;
      if (M.dist(x, y, e.x, e.y) - e.r <= dist) return true;
    }
    return false;
  };

  g.enemyCount = function () { return g.enemies.length; };
  g.spawnCap = function () { return g.mode === 'endless' ? 26 : 24; };

  g.lineOfSight = function (a, b) {
    return g.arena.lineClear(a.x, a.y, b.x, b.y, 0.18);
  };

  function hitFromFront(e, opt) {
    var dx = opt.dirX, dy = opt.dirY;
    if (!dx && !dy) return true;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var f = e.face || { x: 1, y: 0 };
    return (f.x * dx + f.y * dy) / len < -0.34;
  }

  g.damageEnemy = function (e, dmg, opt) {
    if (!e || !e.alive) return 0;
    opt = opt || {};
    var raw = dmg;
    /* 刀锋淬毒强化：玩家所有输出（普攻/蓄力/瞬移/大招）统一乘区。
     * 护甲减免按乘后的值算，强化后的刀依然会被正面护甲削。
     * 局内祝福「锐金咒」在商店乘区之后再叠一层乘（当局构筑不改存档数值）。 */
    var applied = dmg * ((g.mods && g.mods.dmgScale) || 1);
    if (opt.sourceId === g.player.id && g.blessMods) applied *= g.blessMods.dmgMul;
    /* 骨卫正面护甲只对普攻生效，蓄力/瞬移/大招可以破甲。
     * "正面"以前没判朝向，等于全身都是甲——绕背这条走位技巧就白写了。
     * opt.dirX/dirY 是从主角指向亡灵的方向，亡灵正对着主角时 e.face 与之反向，
     * 所以点积小于 -cos70° 才算砍在正面；拿不到方向（如大招余波）按正面处理。 */
    if (e.armor > 0 && opt.kind === 'swing' && hitFromFront(e, opt)) applied = Math.max(4, dmg - e.armor);
    /* 溢出伤害不计分：瞬移的斩杀值是个天文数字，否则一次穿杀就能刷出百万分 */
    if (applied > e.hp) applied = Math.max(1, Math.round(e.hp));
    e.hp -= applied;
    e.hitFlash = 0.16;
    g.combo++;
    g.comboT = 2.6;
    if (g.combo > g.bestCombo) g.bestCombo = g.combo;
    g.player.stats.bestCombo = g.bestCombo;
    var gained = Math.round(applied * g.comboMultiplier());
    g.score += gained;
    g.player.stats.damage += applied;
    /* 副将援护能量：玩家打中的每一刀都在喂副将（援护演出期间不攒） */
    if (opt.sourceId === g.player.id && g.allyState) {
      allyMod.gainEnergy(g.allyState, allyMod.ENERGY_PER_HIT);
    }
    g.emit('hit', {
      x: e.x, y: e.y, dmg: applied, raw: raw, combo: g.combo,
      kind: opt.kind || 'swing', crit: opt.kind === 'charged' || opt.kind === 'blink' || opt.kind === 'ult',
      armorClipped: e.armor > 0 && opt.kind === 'swing'
    });
    if (applied >= 30) g.shakeScreen(Math.min(9, 3 + applied * 0.06), 0.22);

    var kx = opt.dirX || 0, ky = opt.dirY || 0;
    if (opt.knock && !e.boss) {
      e.vx = (e.vx || 0) + kx * opt.knock * e.knockResist;
      e.vy = (e.vy || 0) + ky * opt.knock * e.knockResist;
    }
    if (opt.stun) e.stunT = Math.max(e.stunT, opt.stun);
    if (e.interrupt > 0 && e.state === 'windup' && applied >= e.interrupt &&
        (INTERRUPT_KINDS[opt.kind] || opt.heavy)) {
      /* 截下主将这一招：撤掉他刚铺到地上的预警，硬直一段可以贴身输出的时间。
       * 门槛挂在单下伤害上，所以攒满蓄力或撩挑收尾才换得来，平砍连段换不来。 */
      e.state = 'stagger';
      e.stateT = 0;
      e.pending = null;
      e.tele = null;
      g.cancelAoes(e.id);
      g.hitFreeze(0.1);
      g.shakeScreen(7, 0.24);
      g.emit('bossInterrupt', { x: e.x, y: e.y, name: e.name, kind: opt.kind || 'swing' });
    }
    if (!opt.noEnergy) g.gainEnergy(opt.energy || 0);

    if (e.hp <= 0) { killEnemy(e, opt); return applied; }
    /* 手感对齐原作：非击杀的普通命中也有轻顿帧。hitFreeze 取 max 不叠加，
     * 一圈旋镗打八个也只会顿最重的那一下——"打到东西"和"打空"的差别，
     * 不能只靠击杀那一下撑，平砍连段每一刀都要有落感。 */
    if (opt.sourceId === g.player.id) {
      g.hitFreeze(opt.kind === 'swing' ? 0.02 : 0.03);
      if (opt.kind !== 'swing') g.shakeScreen(4, 0.16);
    }
    return applied;
  };

  function killEnemy(e, opt) {
    if (!e.alive) return;
    e.alive = false;
    e.hp = 0;
    e.state = 'dead';
    /* 斩杀顿帧：杂兵一帧半，精英三帧半，主将十分之一秒再拖慢半拍。
     * 数值上很轻（0.042s），但"砍到东西"和"砍空"的差别全靠它。 */
    g.hitFreeze(e.boss ? 0.16 : (e.elite ? 0.07 : 0.042));
    if (e.boss) g.slowMo(0.6, 0.34);
    g.kills++;
    /* 斩首分同样吃连击档：倍率只管伤害分的话，"围着一堆小怪刷连击"
     * 和"精准点杀主将"这两种打分的权重就和本体的取舍脱钩了。 */
    var killScore = Math.round(e.score * g.comboMultiplier());
    g.score += killScore;
    var gold = e.gold + (g.mode === 'endless' ? Math.floor(g.waveIndex / 4) : 0);
    /* 聚宝盆强化：金币掉落乘区（四舍五入，1 金币起步不吃亏也不膨胀） */
    gold = Math.max(1, Math.round(gold * ((g.mods && g.mods.goldMul) || 1)));
    g.goldRun += gold;
    g.gainEnergy(combatMod.TUNE.energyPerKill);
    if (g.allyState) allyMod.gainEnergy(g.allyState, allyMod.ENERGY_PER_KILL);
    /* 血饕咒祝福：击杀直疗（不占回复瓶掉落，围着一堆小怪磨也能摸到回血） */
    if (g.blessMods && g.blessMods.healKill > 0 && g.player && !g.player.dead) {
      g.player.hp = Math.min(g.player.maxHp, g.player.hp + g.blessMods.healKill);
      g.emit('blessHeal', { x: e.x, y: e.y, amt: g.blessMods.healKill });
    }
    /* fx/fy/r/phase 是给渲染层留的：主将的倒地动作要一个替身来演，
     * 而实体下一帧就从 g.enemies 摘掉了，朝向和体型只有这时候还拿得到。 */
    g.emit('kill', {
      x: e.x, y: e.y, type: e.type, elite: e.elite, boss: e.boss, gold: gold,
      score: killScore, base: e.score, combo: g.combo,
      fx: e.face.x, fy: e.face.y, r: e.r, phase: e.phase || 0
    });
    if (e.mark) {
      /* 点杀章的胜负手：规格一倒立刻收兵，场上剩下的杂兵不必清。
       * 这条规则本身就是这一章的玩法——要不要绕过人堆，赌那一刀。 */
      g.markAlive = false;
      g.shakeScreen(13, 0.6);
      g.flash = 0.34;
      g.emit('markKill', { x: e.x, y: e.y, name: e.name });
      if (g.goal && g.goal.type === 'assassin') goalCleared();
    }
    if (e.boss) {
      g.shakeScreen(18, 0.9);
      g.flash = 0.5;
      addPickup('heal', e.x, e.y);
      addPickup('energy', e.x + 1, e.y);
      addPickup('magatama', e.x + 0.8, e.y + 0.4);   /* 主将必掉一枚勾玉 */
    } else if (e.elite) {
      if (g.rand() < 0.7) addPickup(g.rand() < 0.5 ? 'heal' : 'energy', e.x, e.y);
      /* 勾玉：精英 45% / 主将必掉——战利品层的主要来源 */
      if (g.rand() < 0.45) addPickup('magatama', e.x + 0.6, e.y);
    } else if (g.rand() < 0.1) {
      addPickup(g.rand() < 0.55 ? 'energy' : 'heal', e.x, e.y);
    }
    /* 真正从数组移除交给 updateEnemies，避免在遍历中 splice */
    void opt;
  }

  function addPickup(kind, x, y) {
    var pos = g.arena ? g.arena.nearestWalkable(x, y, 0.4) : { x: x, y: y };
    g.pickups.push({ kind: kind, x: pos.x, y: pos.y, t: 0, life: 14, r: 0.4 });
  }

  g.gainEnergy = function (v) {
    var p = g.player;
    if (!p) return;
    /* 聚灵咒祝福：灵气获取乘区（大招自带的 noEnergy 路径本来就不进这里） */
    if (g.blessMods) v *= g.blessMods.energyMul;
    var before = p.energy;
    p.energy = M.clamp(p.energy + v, 0, combatMod.ULT.cost);
    if (before < combatMod.ULT.cost && p.energy >= combatMod.ULT.cost) {
      g.emit('energyFull', { x: p.x, y: p.y });
    }
  };

  g.hurtPlayer = function (dmg, sx, sy) {
    if (!g.player) return false;
    /* 调试入口允许无参调用；NaN 伤害会把 hp 永久污染成 NaN */
    dmg = Number(dmg);
    if (!(dmg > 0)) dmg = 1;
    var done = combatMod.hurtPlayer(g.player, g,
      Math.round(dmg * (g.damageTakenScale || 1) * ((g.blessMods && g.blessMods.takenMul) || 1)), sx, sy);
    if (done) {
      g.score = Math.max(0, g.score);
      if (g.player.dead) lose();
    }
    return done;
  };

  g.spawnEnemy = function (type, x, y, opt) {
    opt = opt || {};
    var e = enemiesMod.createEnemy(type, x, y, g.waveScale || g.scale || { hp: 1, dmg: 1, speed: 1 });
    e.spawnWarn = opt.warn || 0.45;
    e.state = 'spawn';
    e.stateT = 0;
    if (opt.silent) {
      /* 召唤物用更短的现身时间，避免招魂者把战场卡住 */
      e.spawnWarn = 0.3;
    }
    g.enemies.push(e);
    g.emit('spawn', { x: x, y: y, type: type, warn: e.spawnWarn, silent: !!opt.silent });
    return e;
  };

  g.spawnProjectile = function (spec) {
    g.projectiles.push({
      x: spec.x, y: spec.y,
      vx: spec.dirX * spec.speed, vy: spec.dirY * spec.speed,
      dmg: spec.dmg, r: spec.r || 0.24, kind: spec.kind || 'bone',
      src: spec.src, life: spec.life || 4.2, t: 0, pierce: !!spec.pierce, hitIds: {}
    });
    g.emit('shoot', { x: spec.x, y: spec.y, kind: spec.kind });
  };

  g.spawnAoe = function (spec) {
    g.aoes.push({
      x: spec.x, y: spec.y, r: spec.r || 1.6,
      r0: spec.r0, r1: spec.r1,
      warn: spec.warn || 0, active: spec.active || 0.3,
      dmg: spec.dmg, kind: spec.kind || 'circle',
      angle: spec.angle || 0, arc: spec.arc || 0,
      src: spec.src, t: 0, landed: false, hitPlayer: false
    });
  };

  /* 按来源撤招：主将的读条被打断时，tell 已经落地的预警要一起收掉，
   * 否则玩家明明截下了这一下，半秒后仍然被自己躲开的圈打死。 */
  g.cancelAoes = function (src) {
    for (var i = g.aoes.length - 1; i >= 0; i--) {
      if (g.aoes[i].src === src && !g.aoes[i].landed) {
        g.emit('aoeCancel', { x: g.aoes[i].x, y: g.aoes[i].y, r: g.aoes[i].r, kind: g.aoes[i].kind });
        g.aoes.splice(i, 1);
      }
    }
  };

  /* ---------------- 帧更新 ---------------- */
  g.tick = function (dtOverride) {
    var t = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var dt = dtOverride;
    if (dt === undefined) {
      if (!g._lastT) g._lastT = t;
      dt = (t - g._lastT) / 1000;
      g._lastT = t;
      dt = M.clamp(dt, 0, 0.05);
    }
    if (dt > 0.05) dt = 0.05;
    /* raw 是真实帧长：顿帧与慢动作自身的计时用它，只有喂给模拟的 dt 会被压慢。
     * 否则 0.16s 的顿帧在 0.35 倍速下会拖成 0.46s，越慢越卡。 */
    var raw = dt;
    if (g.slowT > 0) {
      g.slowT -= raw;
      dt *= g.slowScale;
      if (g.slowT <= 0) { g.slowT = 0; g.slowScale = 1; }
    } else if (g.slowScale !== 1) {
      g.slowScale = 1;
    }

    g.now = t;
    /* 场景切换后若未显式 layout，这里兜底，避免渲染读到上一场景的控件矩形 */
    if (g.ui.scene !== g.scene || g.ui.viewW !== g.viewW) g.layout();
    var events = g.gesture.drain(t);
    for (var i = 0; i < events.length; i++) g.handleGesture(events[i]);

    if (g.shake.t > 0) {
      g.shake.t -= dt;
      var k = Math.max(0, g.shake.t / (g.shake.dur || 0.3));
      if (g.iso) {
        g.iso.shakeX = (g.rand() - 0.5) * g.shake.mag * k;
        g.iso.shakeY = (g.rand() - 0.5) * g.shake.mag * k;
      }
      if (g.shake.t <= 0 && g.iso) { g.iso.shakeX = 0; g.iso.shakeY = 0; }
    }
    if (g.flash > 0) g.flash -= dt;

    if (g.banner) {
      g.banner.t += dt;
      if (g.banner.t > g.banner.life) g.banner = null;
    }

    updateFxOnly(g, dt);

    if (g.scene !== 'battle' || g.paused || g.blessPick) return dt;

    /* 顿帧：整个模拟冻住，但特效在上面已经更新过了，碎片照旧在飞——
     * 只冻人不冻特效，才读得出"这一下打实了"，而不是游戏卡了一下。 */
    if (g.hitStop > 0) {
      g.hitStop -= raw;
      if (g.hitStop < 0) g.hitStop = 0;
      return dt;
    }

    g.time += dt;
    if (g.comboT > 0) {
      g.comboT -= dt;
      if (g.comboT <= 0) g.onComboBreak();
    }

    if (g.outcome) {
      g.outcomeAt += dt;
      updateEnemies(g, dt);
      return dt;
    }

    /* 出怪 */
    for (var j = g.pending.length - 1; j >= 0; j--) {
      if (g.time >= g.pending[j].at) {
        spawnFromPending(g.pending[j]);
        g.pending.splice(j, 1);
      }
    }

    combatMod.playerTick(g.player, dt, g);
    allyMod.allyTick(g.allyState, dt, g);
    if (g.iso) {
      var lead = g.player.moveTarget
        ? { x: g.player.moveTarget.x - g.player.x, y: g.player.moveTarget.y - g.player.y }
        : { x: 0, y: 0 };
      g.iso.follow(g.player.x, g.player.y, lead.x, lead.y, dt);
    }
    updateEnemies(g, dt);
    updateProjectiles(g, dt);
    updateAoes(g, dt);
    updatePickups(g, dt);
    updateGoal(dt);
    maybeAdvance(dt);
    return dt;
  };

  function updateFxOnly(gg, dt) {
    var i;
    for (i = gg.particles.length - 1; i >= 0; i--) {
      var p = gg.particles[i];
      p.life -= dt;
      if (p.life <= 0) { gg.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= (p.g === undefined ? 7.5 : p.g) * dt;
      if (p.z < 0) { p.z = 0; p.vz = -p.vz * 0.35; p.vx *= 0.6; p.vy *= 0.6; }
      p.spin = (p.spin || 0) + (p.spinV || 0) * dt;
    }
    for (i = gg.texts.length - 1; i >= 0; i--) {
      var tx = gg.texts[i];
      tx.life -= dt;
      tx.z += tx.vz * dt;
      tx.vz -= 5.5 * dt;
      if (tx.life <= 0) gg.texts.splice(i, 1);
    }
    for (i = gg.arcs.length - 1; i >= 0; i--) {
      gg.arcs[i].t += dt;
      if (gg.arcs[i].t > gg.arcs[i].life) gg.arcs.splice(i, 1);
    }
    for (i = gg.rings.length - 1; i >= 0; i--) {
      gg.rings[i].t += dt;
      if (gg.rings[i].t > gg.rings[i].life) gg.rings.splice(i, 1);
    }
  }

  /* 特效粒子。spr 是 js/render.js FX_SLOTS 的槽位号（-1 走矢量画法），
   * 全是只给渲染层看的装饰字段：模拟层没有任何一处读它们，
   * 所以带不带素材、素材换不换，判定和难度回归都感知不到。 */
  g.addParticle = function (spec) {
    if (g.particles.length >= MAX_PARTICLES) return null;
    var p = {
      x: spec.x, y: spec.y, z: spec.z || 0,
      vx: spec.vx || 0, vy: spec.vy || 0, vz: spec.vz || 0,
      life: spec.life || 0.5, maxLife: spec.life || 0.5,
      size: spec.size || 3, color: spec.color || '#fff',
      kind: spec.kind || 'dot', g: spec.g, spin: 0, spinV: spec.spinV || 0,
      drag: spec.drag === undefined ? 1 : spec.drag,
      spr: spec.spr === undefined ? -1 : spec.spr,
      rot: spec.rot || 0,
      sx: spec.sx === undefined ? 1 : spec.sx,
      grow: spec.grow || 0
    };
    g.particles.push(p);
    return p;
  };

  g.addText = function (text, x, y, opt) {
    opt = opt || {};
    if (g.texts.length > 60) return;
    g.texts.push({
      text: text, x: x, y: y, z: opt.z || 1.1, vz: opt.vz || 2.4,
      life: opt.life || 0.75, maxLife: opt.life || 0.75,
      color: opt.color || '#ffe9b0', size: opt.size || 15, bold: opt.bold !== false
    });
  };

  g.addArc = function (spec) {
    if (g.arcs.length > 40) return;
    g.arcs.push({
      x: spec.x, y: spec.y, angle: spec.angle, arc: spec.arc || 1.6,
      range: spec.range || 2, t: 0, life: spec.life || 0.22,
      color: spec.color || '#eaf6ff', width: spec.width || 1, kind: spec.kind || 'slash',
      spr: spec.spr === undefined ? -1 : spec.spr,
      sprOff: spec.sprOff || 0
    });
  };

  g.addRing = function (spec) {
    if (g.rings.length > 30) return;
    g.rings.push({
      x: spec.x, y: spec.y, r0: spec.r0 || 0.2, r1: spec.r1 || 3,
      t: 0, life: spec.life || 0.4, color: spec.color || '#8ce0ff', width: spec.width || 3,
      spr: spec.spr === undefined ? -1 : spec.spr,
      /* under=1 的环画在单位之前。大招那两圈半径 7-9 米，等距压扁后上半圈抬到人物头顶，
       * 画在单位之后就是把刚放完大招的主角整块埋进金光里——序列帧白做。 */
      under: spec.under ? 1 : 0,
      spin: spec.spin || 0
    });
  };

  function updateEnemies(gg, dt) {
    var i, j;
    for (i = gg.enemies.length - 1; i >= 0; i--) {
      var e = gg.enemies[i];
      if (!e.alive) { gg.enemies.splice(i, 1); continue; }
      enemiesMod.updateEnemy(e, dt, gg);
      if (!e.alive) { gg.enemies.splice(i, 1); continue; }
    }
    /* 轻量分离：避免亡灵叠成一坨 */
    var n = gg.enemies.length;
    for (i = 0; i < n; i++) {
      var a = gg.enemies[i];
      for (j = i + 1; j < n; j++) {
        var b = gg.enemies[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        /* 用视觉半径挤位，立绘才不会叠成一坨；命中判定仍走 r */
        var min = (a.vr || a.r) + (b.vr || b.r);
        var d2 = dx * dx + dy * dy;
        if (d2 > 0.0001 && d2 < min * min) {
          var d = Math.sqrt(d2);
          var push = (min - d) * 0.5;
          var nx = dx / d, ny = dy / d;
          var wa = a.boss ? 4 : (a.elite ? 1.7 : 1);
          var wb = b.boss ? 4 : (b.elite ? 1.7 : 1);
          var total = wa + wb;
          a.x -= nx * push * (wb / total) * 1.2;
          a.y -= ny * push * (wb / total) * 1.2;
          b.x += nx * push * (wa / total) * 1.2;
          b.y += ny * push * (wa / total) * 1.2;
          gg.arena.resolve(a);
          gg.arena.resolve(b);
        }
      }
      /* 亡灵之间也要挤出玩家占位，避免把李存孝推来推去 */
      var pp = gg.player;
      if (pp) {
        var pdx = a.x - pp.x, pdy = a.y - pp.y;
        var pmin = a.r + pp.r * 0.85;
        var pd2 = pdx * pdx + pdy * pdy;
        if (pd2 > 0.0001 && pd2 < pmin * pmin) {
          var pd = Math.sqrt(pd2);
          a.x += (pdx / pd) * (pmin - pd);
          a.y += (pdy / pd) * (pmin - pd);
          gg.arena.resolve(a);
        }
      }
    }
  }

  function updateProjectiles(gg, dt) {
    var p = gg.player;
    for (var i = gg.projectiles.length - 1; i >= 0; i--) {
      var pr = gg.projectiles[i];
      pr.t += dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      var gone = false;
      if (pr.t > pr.life) gone = true;
      if (!gg.arena.walkable(pr.x, pr.y, 0.05)) gone = true;
      if (!gone && p && !p.dead) {
        var d = M.dist(pr.x, pr.y, p.x, p.y);
        if (d <= pr.r + p.r) {
          if (!pr.pierce) gone = true;
          else if (pr.hitIds[p.id]) gone = false;
          pr.hitIds[p.id] = 1;
          gg.hurtPlayer(pr.dmg, pr.x, pr.y);
          gg.emit('projHit', { x: pr.x, y: pr.y, kind: pr.kind });
        }
      }
      if (gone) {
        gg.emit('projExpire', { x: pr.x, y: pr.y, kind: pr.kind });
        gg.projectiles.splice(i, 1);
      }
    }
  }

  function updateAoes(gg, dt) {
    var p = gg.player;
    for (var i = gg.aoes.length - 1; i >= 0; i--) {
      var a = gg.aoes[i];
      a.t += dt;
      if (!a.landed && a.t >= a.warn) {
        a.landed = true;
        /* 零伤害的纯指示件（主将突进的那条通道）落地不炸光不震屏：
         * 它只负责在地上把"往哪儿跑"说清楚，声光跟着真正撞人的那一刻走。 */
        if (a.dmg > 0) {
          gg.emit('aoeLand', { x: a.x, y: a.y, r: a.r, kind: a.kind });
          gg.shakeScreen(a.kind === 'ring' ? 8 : 6, 0.25);
        }
      }
      if (a.dmg > 0 && a.landed && !a.hitPlayer && p && !p.dead) {
        if (a.kind === 'ring') {
          var span = Math.max(0.01, a.active);
          var k = M.clamp((a.t - a.warn) / span, 0, 1);
          var rad = (a.r0 || 0.4) + ((a.r1 || 6) - (a.r0 || 0.4)) * k;
          a.liveR = rad;
          var d0 = M.dist(p.x, p.y, a.x, a.y);
          if (Math.abs(d0 - rad) < 0.55 + p.r) {
            a.hitPlayer = true;
            gg.hurtPlayer(a.dmg, a.x, a.y);
          }
        } else if (a.kind === 'sweep') {
          var dd = M.dist(p.x, p.y, a.x, a.y);
          var ang = Math.atan2(p.y - a.y, p.x - a.x);
          var diff = ang - a.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (dd <= a.r + p.r && Math.abs(diff) <= a.arc * 0.5 && (a.t - a.warn) < a.active) {
            a.hitPlayer = true;
            gg.hurtPlayer(a.dmg, a.x, a.y);
          }
        } else {
          if ((a.t - a.warn) <= a.active && M.dist(p.x, p.y, a.x, a.y) <= a.r + p.r * 0.6) {
            a.hitPlayer = true;
            gg.hurtPlayer(a.dmg, a.x, a.y);
          }
        }
      }
      if (a.t > a.warn + a.active + 0.35) gg.aoes.splice(i, 1);
    }
  }

  function updatePickups(gg, dt) {
    var p = gg.player;
    for (var i = gg.pickups.length - 1; i >= 0; i--) {
      var it = gg.pickups[i];
      it.t += dt;
      if (it.t > it.life) { gg.pickups.splice(i, 1); continue; }
      if (p && !p.dead && M.dist(p.x, p.y, it.x, it.y) < p.r + it.r + 0.25) {
        if (it.kind === 'magatama') {
          /* 拾取即生成词条：背包满则原地折金币，掉落永远有反馈 */
          var got = gg.magatama.acquire(gg.rand);
          if (got.gem) {
            gg.addText('勾玉！' + magatamaMod.RAR_NAMES[got.gem.rar], p.x, p.y,
              { color: magatamaMod.RAR_COLORS[got.gem.rar], z: 1.7, life: 1.1 });
          } else {
            gg.state.gold += got.gold;
            gg.addText('勾玉袋满 +' + got.gold + ' 文', p.x, p.y, { color: '#ffd166', z: 1.7, life: 1.0 });
          }
          gg.saveProgress();
          gg.emit('magatamaGet', { x: it.x, y: it.y, gold: got.gold });
          gg.pickups.splice(i, 1);
          continue;
        }
        if (it.kind === 'heal') {
          /* 极限模式回血随波次衰减：后期不能靠捡药硬撑，逼玩家用走位换命 */
          var amt = (gg.mode === 'endless') ? Math.max(10, Math.round(28 * (1 - gg.waveIndex * 0.035))) : 28;
          /* 回春符强化：回复瓶效果乘区（衰减算完再乘，极限模式的递减不受影响） */
          amt = Math.round(amt * ((gg.mods && gg.mods.potionMul) || 1));
          p.hp = Math.min(p.maxHp, p.hp + amt);
          gg.addText('+' + amt, p.x, p.y, { color: '#7ef2b0', z: 1.6, life: 0.8 });
        } else {
          gg.gainEnergy(38);
          gg.addText('灵气 +38', p.x, p.y, { color: '#8ce0ff', z: 1.6, life: 0.8 });
        }
        gg.emit('pickup', { kind: it.kind, x: it.x, y: it.y });
        gg.pickups.splice(i, 1);
      }
    }
  }

  /* ---------------- 结算 ---------------- */
  /* 评级拆成两条独立的账：
   * 星级看"通关 + 没残血 + (赶在用时线内 或 打出了连击)"，
   * 称号看四条条件加起来的总分。
   * 以前三星只认血量≥99.9%，后期章节根本不存在三星；称号只认连击门槛，
   * 等于残血磨死最终章和满血速通是同一个评价。 */
  var RANKS = [
    { at: 82, hp: 0.5, name: '天下无双' },
    { at: 68, hp: 0.3, name: '十三太保' },
    { at: 52, hp: 0, name: '飞虎先锋' },
    { at: 34, hp: 0, name: '陷阵士' },
    { at: 0,  hp: 0, name: '无名' }
  ];

  function gradeRun(isWin) {
    var hpFrac = (g.player && g.player.maxHp) ? M.clamp(g.player.hp / g.player.maxHp, 0, 1) : 0;
    var par = (g.level && g.level.par) || 60;
    var timeK = g.time > 0.1 ? M.clamp(par / g.time, 0, 1) : 1;
    var pts = (isWin ? 35 : 0) + hpFrac * 20 + timeK * 25 + M.clamp(g.bestCombo / 55, 0, 1) * 20;
    var rank = RANKS[RANKS.length - 1].name;
    /* 高分还要够得着那个名号：残血磨死的速通分数能上 82，但"天下无双"
     * 四个字不能发给只剩两成血的一局，所以前两档各带一条血量门槛。 */
    for (var i = 0; i < RANKS.length; i++) {
      if (pts >= RANKS[i].at && hpFrac >= RANKS[i].hp) { rank = RANKS[i].name; break; }
    }
    var condHp = hpFrac >= 0.5, condCombo = g.bestCombo >= 35;
    /* 守点/限时的用时由目标写死（到点即胜），"够不够快"在这两章没有信息量：
     * 守点改看这一局有多少时间真的钉在圈里（出圈次数会被击退和翻滚误伤，不能计数），
     * 限时改看同样的时间里砍得够不够多。 */
    var gk = g.goal ? g.goal.type : 'kill';
    var condFast = gk === 'hold' ? g.goalInT >= g.time * 0.5
      : (gk === 'survive' ? g.kills >= (g.goal.quota || 70)
      : g.time <= par);
    var stars = 0;
    if (isWin) {
      stars = 1 + (condHp ? 1 : 0) + ((condFast || condCombo) ? 1 : 0);
    }
    return {
      rank: rank, points: Math.round(pts), stars: stars, par: par, hpFrac: hpFrac,
      condHp: condHp, condFast: condFast, condCombo: condCombo
    };
  }

  function win() {
    if (g.outcome) return;
    g.outcome = 'win';
    g.outcomeAt = 0;
    g.result = buildResult(true);
    if (g.mode === 'story') {
      var key = 'lv' + g.levelIndex;
      var prev = g.state.cleared[key];
      var stars = g.result.stars;
      if (!prev || prev.score < g.score) {
        g.state.cleared[key] = { score: g.score, stars: Math.max(stars, prev ? prev.stars : 0), combo: g.bestCombo };
      } else {
        prev.stars = Math.max(prev.stars, stars);
      }
      if (g.levelIndex >= g.state.unlocked && g.levelIndex < levelsMod.LEVEL_COUNT) {
        g.state.unlocked = g.levelIndex + 1;
      }
    }
    g.state.gold += g.goldRun;
    g.state.totalKills += g.kills;
    if (g.score > g.state.bestScore) g.state.bestScore = g.score;
    if (g.mode === 'endless') {
      g.endlessResult = g.endless.submit({
        score: g.score, wave: g.waveIndex + 1, bestCombo: g.bestCombo, kills: g.kills
      });
    }
    g.saveProgress();
    g.emit('win', { level: g.levelIndex, score: g.score, gold: g.goldRun });
    g.layout();
  }

  function lose() {
    if (g.outcome) return;
    g.outcome = 'lose';
    g.outcomeAt = 0;
    g.result = buildResult(false);
    g.state.gold += Math.floor(g.goldRun * 0.5);
    g.state.totalKills += g.kills;
    if (g.mode === 'endless') {
      g.endlessResult = g.endless.submit({
        score: g.score, wave: g.waveIndex + 1, bestCombo: g.bestCombo, kills: g.kills
      });
    }
    g.saveProgress();
    g.emit('lose', { level: g.levelIndex, score: g.score });
    g.layout();
  }

  function buildResult(isWin) {
    var grade = gradeRun(isWin);
    return {
      win: isWin,
      mode: g.mode,
      level: g.levelIndex,
      name: g.level ? g.level.name : '',
      score: g.score,
      gold: g.goldRun,
      kills: g.kills,
      combo: g.bestCombo,
      time: Math.floor(g.time),
      hp: g.player ? Math.round(g.player.hp) : 0,
      rank: grade.rank,
      points: grade.points,
      stars: grade.stars,
      par: grade.par,
      condHp: grade.condHp,
      condFast: grade.condFast,
      condCombo: grade.condCombo,
      wave: g.waveIndex + 1
    };
  }

  /* ---------------- 测试/调试辅助 ---------------- */
  g.debugSpawn = function (type, x, y, scale) {
    var e = enemiesMod.createEnemy(type, x, y, scale || { hp: 1, dmg: 1, speed: 1 });
    e.spawnWarn = 0;
    e.state = 'idle';
    g.enemies.push(e);
    return e;
  };

  g.autoTap = function (x, y) {
    g.handleGesture({ type: 'tap', x: x, y: y });
  };

  g.isPlayable = function () {
    return g.scene === 'battle' && !g.paused && !g.outcome;
  };

  g.layout();
  return g;
}

module.exports = { createGame: createGame, STORE_KEY: STORE_KEY, MAX_PARTICLES: MAX_PARTICLES };
