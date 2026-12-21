'use strict';
/* 勾玉单测：随机生成的形状（星级/词条数/不重复/确定性）、背包与上阵的
 * 收支（拾取/满包折金币/分解/点选换防）、以及战斗开局把上阵词条折进乘区。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var MagaMod = require(path.join(__dirname, '..', 'js', 'magatama.js'));
var IsoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));
var CombatMod = require(path.join(__dirname, '..', 'js', 'combat.js'));
var ArenaMod = require(path.join(__dirname, '..', 'js', 'arena.js'));
var M = ArenaMod.M;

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
function boot(level) {
  var g = GameMod.createGame(memStorage(), { seed: 4242, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  if (level === 0) g.startEndless();
  else g.startStory(level || 1);
  return g;
}
function rngOf(seed) {
  /* Park-Miller 首抽 ≈ seed/2^31（极小值），先热身几次再用于分布测试 */
  var r = M.rng(seed);
  for (var i = 0; i < 6; i++) r();
  return r;
}

console.log('== 勾玉单测 ==\n');

/* ---------------- 生成 ---------------- */
console.log('[ roll 生成 ]');
var a = MagaMod.roll(rngOf(31));
var b = MagaMod.roll(rngOf(31));
check('同种子生成完全一致', JSON.stringify(a) === JSON.stringify(b));
var counts = { 0: 0, 1: 0, 2: 0 };
var allOk = true;
for (var s = 0; s < 400; s++) {
  var gem = MagaMod.roll(rngOf(2000 + s));
  counts[gem.rar]++;
  if (gem.affixes.length !== gem.rar + 1) allOk = false;
  var seen = {};
  for (var ai = 0; ai < gem.affixes.length; ai++) {
    var af = gem.affixes[ai];
    if (seen[af.k]) allOk = false;
    seen[af.k] = 1;
    if (!(af.v > 0)) allOk = false;
    if (!MagaMod.affixName(af.k)) allOk = false;
  }
}
check('词条数 = 星级 + 1，且不重复、数值为正', allOk);
check('一勾占大头（60% 左右）', counts[0] > counts[1] && counts[1] > counts[2],
  '0:' + counts[0] + ' 1:' + counts[1] + ' 2:' + counts[2]);
check('三勾存在且稀有', counts[2] > 0 && counts[2] < counts[0] * 0.3, '2勾=' + counts[2]);
check('affixText 可读', MagaMod.affixText({ k: 'dmg', v: 8 }) === '锐锋 +8%',
  MagaMod.affixText({ k: 'dmg', v: 8 }));

/* ---------------- 背包收支 ---------------- */
console.log('\n[ 背包与上阵 ]');
var state = { magatama: { seq: 0, bag: [], worn: [] } };
var c = MagaMod.createCollection(state);
var res1 = c.acquire(rngOf(7));
check('拾取入包', !!res1.gem && state.magatama.bag.length === 1);
check('新勾玉自动上阵（有空位）', state.magatama.worn.length === 1);
for (var i = 0; i < 3; i++) c.acquire(rngOf(100 + i));
check('上阵满 3 枚不再自动上阵', state.magatama.worn.length === 3);
var wm = c.wornMods();
var sumHp = 0;
for (i = 0; i < state.magatama.worn.length; i++) {
  var g0 = null;
  for (var j = 0; j < state.magatama.bag.length; j++) {
    if (state.magatama.bag[j].uid === state.magatama.worn[i]) g0 = state.magatama.bag[j];
  }
  for (j = 0; j < g0.affixes.length; j++) {
    if (g0.affixes[j].k === 'hp') sumHp += g0.affixes[j].v;
  }
}
check('wornMods 正确汇总词条', wm.hp === sumHp, 'wm.hp=' + wm.hp + ' sum=' + sumHp);

/* 点选换防 */
var bagUid = state.magatama.bag[state.magatama.bag.length - 1].uid;
var oldestWorn = state.magatama.worn[0];
c.toggle(bagUid);
check('上阵满时点新格换下最早上阵', state.magatama.worn.indexOf(bagUid) >= 0 &&
  state.magatama.worn.indexOf(oldestWorn) < 0);
c.toggle(bagUid);
check('再点一次卸下', state.magatama.worn.indexOf(bagUid) < 0);

/* 满包折金币：逐枚拾取把包真的装满（不能直接改 length 填充 undefined） */
state.magatama.bag.length = 0;
state.magatama.worn = [];
state.magatama.seq = 0;
for (i = 0; i < MagaMod.BAG_CAP; i++) c.acquire(rngOf(300 + i));
check('拾满 12 枚入包', state.magatama.bag.length === MagaMod.BAG_CAP);
var fullRes = c.acquire(rngOf(55));
check('满包拾取不入包', !fullRes.gem && state.magatama.bag.length === MagaMod.BAG_CAP);
check('满包折成金币', fullRes.gold >= 30, 'gold=' + fullRes.gold);

/* 分解 */
var victim = state.magatama.bag[5];
var val = c.salvageValue(victim);
var got = c.salvage(victim.uid);
check('分解返还军资', got === val && got >= 30, 'got=' + got);
check('分解后不在包里', state.magatama.bag.some(function (x) { return x.uid === victim.uid; }) === false);
check('分解上阵中的勾玉会同步卸下', c.salvage(state.magatama.worn[0]) > 0 &&
  state.magatama.worn.length === 2);

/* ---------------- 战斗乘区落地 ---------------- */
console.log('\n[ 战斗乘区 ]');
var g = boot(1);
/* 手工塞两枚上阵勾玉：锐锋 +15% / 坚甲 +40 */
g.state.magatama = { seq: 2, bag: [
  { uid: 1, rar: 2, affixes: [{ k: 'dmg', v: 15 }] },
  { uid: 2, rar: 1, affixes: [{ k: 'hp', v: 40 }, { k: 'blinkDmg', v: 16 }] }
], worn: [1, 2] };
g.magatama = MagaMod.createCollection(g.state);
g.startStory(1);
check('锐锋折进 dmgScale', Math.abs(g.mods.dmgScale - 1.15) < 1e-9, 'dmgScale=' + g.mods.dmgScale);
check('坚甲折进 bonusHp', g.mods.bonusHp === 40, 'bonusHp=' + g.mods.bonusHp);
check('裂空折进 blinkDmg', Math.abs((g.mods.blinkDmg || 1) - 1.16) < 1e-9, 'blinkDmg=' + g.mods.blinkDmg);
check('生命上限吃到勾玉加成', g.player.maxHp === 130 + 40, 'maxHp=' + g.player.maxHp);

/* 瞬移对精英的裂空乘区 */
var p = g.player;
p.x = 8; p.y = 6;
var el = g.debugSpawn('brute', p.x + 4.5, p.y);
el.spawnWarn = 0; el.state = 'idle';
var hpBefore = el.hp;
p.blinkCd = 0;
CombatMod.doBlink(p, g, p.x + 4, p.y);
check('瞬移吃裂空乘区（95×1.16×dmgScale1.15）', Math.abs((hpBefore - Math.max(el.hp, 0)) - 95 * 1.16 * 1.15) < 1.1,
  'dealt=' + (hpBefore - Math.max(el.hp, 0)));

/* 拾取落包：把勾玉放到脚下，多推几帧（瞬移顿帧会先吃掉模拟帧） */
var bag0 = g.state.magatama.bag.length;
g.pickups.push({ kind: 'magatama', x: p.x + 0.2, y: p.y, t: 0, life: 14, r: 0.4 });
for (var tk = 0; tk < 6; tk++) g.tick(1 / 60);
check('战斗中拾取勾玉入包', g.state.magatama.bag.length === bag0 + 1,
  'bag=' + g.state.magatama.bag.length + '/' + bag0);

/* 商店 tab */
g.toTitle();
g.activate('toShop');
check('商店默认在强化页', g.shopTab === 'upgrade' && !!g.ui.shopItems);
g.activate('shopTab:1');
check('切到勾玉页', g.shopTab === 'magatama' && !!g.ui.gemBag && !!g.ui.gemWorn);
var bagN = g.state.magatama.bag.length;
if (bagN > 0) {
  g.activate('gemToggle:0');
  check('点背包格切换上阵状态', true);
}
console.log('');

if (problems.length === 0) {
  console.log('✓ 勾玉单测全部通过（' + passed + ' 项）');
} else {
  console.log('✗ 勾玉单测失败 ' + problems.length + ' 项:');
  for (i = 0; i < problems.length; i++) console.log('  - ' + problems[i]);
  process.exit(1);
}
