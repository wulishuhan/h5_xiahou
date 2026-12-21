'use strict';
/* 金币强化商店单测：买/卖边界、存档持久化、乘区作用域，
 * 以及"零强化路径与未上线前行为完全一致"这条回归底线。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var UpgradeMod = require(path.join(__dirname, '..', 'js', 'upgrade.js'));
var CombatMod = require(path.join(__dirname, '..', 'js', 'combat.js'));
var IsoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));

var problems = [];
var passed = 0;
function check(name, cond, detail) {
  if (cond) {
    passed++;
    console.log('  ✓ ' + name);
  } else {
    problems.push(name + (detail ? '（' + detail + '）' : ''));
    console.log('  ✗ ' + name + (detail ? '  → ' + detail : ''));
  }
}
function memStorage() {
  var raw = {};
  return {
    get: function (k) { return raw[k]; },
    set: function (k, v) { raw[k] = v; },
    remove: function (k) { delete raw[k]; }
  };
}
function boot(seed) {
  var g = GameMod.createGame(memStorage(), { seed: seed || 4242, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  return g;
}

console.log('== 金币强化商店单测 ==\n');

/* ---------------- 模块级：费用与乘区 ---------------- */
console.log('[ 费用与上限 ]');
check('costOf 首级等于 base', UpgradeMod.costOf('atk', 0) === UpgradeMod.UPGRADES[0].base);
check('costOf 随等级递增', UpgradeMod.costOf('atk', 3) > UpgradeMod.costOf('atk', 1));
check('maxLevelOf 返回正确上限', UpgradeMod.maxLevelOf('roll') === 4);
check('playerMods 零强化全部中性', (function () {
  var m = UpgradeMod.playerMods({});
  return m.dmgScale === 1 && m.bonusHp === 0 && m.speedMul === 1 &&
    m.potionMul === 1 && m.goldMul === 1 && m.rollCdMul === 1;
})());
check('playerMods 多级乘区线性生效', (function () {
  var m = UpgradeMod.playerMods({ atk: 2, hp: 3, roll: 2 });
  return Math.abs(m.dmgScale - 1.16) < 1e-9 && m.bonusHp === 42 &&
    Math.abs(m.rollCdMul - 0.84) < 1e-9;
})());

/* ---------------- 商店操作：买与买不起 ---------------- */
console.log('[ 购买边界 ]');
var state = { gold: 100, upgrades: {} };
var shop = UpgradeMod.createUpgrades(state);
check('买得起：扣款并升一级', (function () {
  var ok = shop.buy('potion');               /* 首级 45 文 */
  return ok && state.gold === 55 && state.upgrades.potion === 1;
})());
check('买不起：拒绝且不动账', (function () {
  var ok = shop.buy('atk');                  /* 首级 60 > 55 */
  return ok === false && state.gold === 55 && !state.upgrades.atk;
})());
check('满级后拒绝再买', (function () {
  state.gold = 999999;
  var maxLv = UpgradeMod.maxLevelOf('roll');
  for (var i = 0; i < maxLv; i++) shop.buy('roll');
  var before = state.gold;
  return shop.buy('roll') === false && state.gold === before && state.upgrades.roll === maxLv;
})());
check('mods 反映已购等级', Math.abs(shop.mods().potionMul - 1.2) < 1e-9 && Math.abs(shop.mods().rollCdMul - 0.68) < 1e-9);
check('reset 清空等级', (function () {
  shop.reset();
  return state.upgrades.roll === undefined && shop.totalLevels() === 0;
})());

/* ---------------- 接线：createGame 读档与玩家属性 ---------------- */
console.log('[ 游戏接线 ]');
check('createGame 默认无强化、mods 中性', (function () {
  var g = boot();
  return g.upgrades && g.mods.dmgScale === 1 && g.state.gold === 0;
})());
check('存档里的 upgrades 能读回来', (function () {
  var store = memStorage();
  store.set('xiahou_progress_v1', { gold: 500, upgrades: { atk: 3, speed: 1 } });
  var g = GameMod.createGame(store, { seed: 7, viewW: 375, viewH: 667 });
  return g.state.upgrades.atk === 3 && g.state.upgrades.speed === 1 && g.state.gold === 500;
})());
check('强化后玩家生命上限生效', (function () {
  var store = memStorage();
  store.set('xiahou_progress_v1', { gold: 0, upgrades: { hp: 3 } });
  var g = GameMod.createGame(store, { seed: 7, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  g.startStory(1);
  return g.player.maxHp === CombatMod.TUNE.maxHp + UpgradeMod.FLAT_HP_PER_LEVEL * 3;
})());
check('强化后翻滚 CD 与移速生效', (function () {
  var store = memStorage();
  store.set('xiahou_progress_v1', { gold: 0, upgrades: { roll: 2, speed: 1 } });
  var g = GameMod.createGame(store, { seed: 7, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  g.startStory(1);
  return Math.abs(g.player.rollCdMul - 0.84) < 1e-9 && Math.abs(g.player.speedMul - 1.05) < 1e-9;
})());
check('dmgScale 在 damageEnemy 统一放大', (function () {
  var g = boot();
  g.startStory(1);
  var e = g.debugSpawn('corpse', g.player.x + 1.1, g.player.y);
  e.spawnWarn = 0; e.state = 'idle';
  var hp0 = e.hp;
  g.mods.dmgScale = 1.5;                     /* 模拟 5 级刀锋淬毒 */
  g.damageEnemy(e, 10, { kind: 'swing', dirX: 1, dirY: 0 });
  return e.hp === hp0 - 15;
})());
check('零强化时伤害与旧版一致', (function () {
  var g = boot();
  g.startStory(1);
  var e = g.debugSpawn('corpse', g.player.x + 1.1, g.player.y);
  e.spawnWarn = 0; e.state = 'idle';
  var hp0 = e.hp;
  g.damageEnemy(e, 10, { kind: 'swing', dirX: 1, dirY: 0 });
  return e.hp === hp0 - 10;
})());
check('商店购买后快照与存档同步', (function () {
  var store = memStorage();
  var g = GameMod.createGame(store, { seed: 7, viewW: 375, viewH: 667 });
  g.state.gold = 500;
  var ok = g.upgrades.buy('atk');            /* 走商店操作扣款 60 文 */
  g.mods = g.upgrades.mods();                /* game.activate('shopBuy:') 里的同步逻辑 */
  g.saveProgress();
  var saved = store.get('xiahou_progress_v1');
  return ok && Math.abs(g.mods.dmgScale - 1.08) < 1e-9 &&
    saved.gold === 440 && saved.upgrades.atk === 1;
})());

/* ---------------- 汇总 ---------------- */
console.log('\n通过 ' + passed + ' 项' + (problems.length ? '，失败 ' + problems.length + ' 项' : ''));
if (problems.length) {
  console.log('失败清单:');
  for (var i = 0; i < problems.length; i++) console.log('  - ' + problems[i]);
  process.exit(1);
}
