'use strict';
/* 局内祝福单测：牌堆确定性、三张不重复、稀有度随波次漂移、
 * 各条祝福的乘区真的落到战斗数值上，以及新局清空构筑。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var BlessingsMod = require(path.join(__dirname, '..', 'js', 'blessings.js'));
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
  if (level === 0) g.startEndless();
  else g.startStory(level || 1);
  return g;
}
/* 与 M.rng 同源的种子随机，独立于 game 实例，方便逐项复现 */
function rngOf(seed) {
  return M.rng(seed);
}
function byId(id) {
  for (var i = 0; i < BlessingsMod.BLESSINGS.length; i++) {
    if (BlessingsMod.BLESSINGS[i].id === id) return BlessingsMod.BLESSINGS[i];
  }
  return null;
}

console.log('== 局内祝福单测 ==\n');

/* ---------------- 牌堆 ---------------- */
console.log('[ pick3 确定性 ]');
var a = BlessingsMod.pick3(rngOf(777), 4);
var b = BlessingsMod.pick3(rngOf(777), 4);
check('同种子两次发牌完全一致', JSON.stringify(a.map(function (x) { return x.id; })) === JSON.stringify(b.map(function (x) { return x.id; })));
check('每次发满三张', a.length === 3);
var ids = {};
var distinct = true;
for (var i = 0; i < a.length; i++) {
  if (ids[a[i].id]) distinct = false;
  ids[a[i].id] = 1;
}
check('三张牌 id 互不重复', distinct);
var allLegal = true;
for (i = 0; i < a.length; i++) {
  if (!byId(a[i].id)) allLegal = false;
}
check('发出来的都是牌堆里的祝福', allLegal);

console.log('\n[ 稀有度随波次漂移 ]');
function countRar(wave, rar) {
  var n = 0;
  for (var s = 0; s < 600; s++) {
    var cards = BlessingsMod.pick3(rngOf(1000 + s), wave);
    for (var c = 0; c < cards.length; c++) if (cards[c].rar === rar) n++;
  }
  return n;
}
var epicEarly = countRar(1, 2);
var epicLate = countRar(15, 2);
check('史诗出现率随波次上升', epicLate > epicEarly, '第1波 ' + epicEarly + ' vs 第15波 ' + epicLate);
var comEarly = countRar(1, 0);
var comLate = countRar(15, 0);
check('普通占比随波次下降', comLate < comEarly, '第1波 ' + comEarly + ' vs 第15波 ' + comLate);
check('权重函数本身单调', BlessingsMod.rarityWeights(10)[2] > BlessingsMod.rarityWeights(1)[2] &&
  BlessingsMod.rarityWeights(10)[0] < BlessingsMod.rarityWeights(1)[0]);

/* ---------------- 乘区落地 ---------------- */
console.log('\n[ 祝福效果落到战斗数值 ]');
var g = boot(0);
var p = g.player;
var hp0 = p.maxHp;

g.applyBlessing(byId('sharp'));
g.applyBlessing(byId('sharp'));
check('锐金咒叠两层 = 伤害 ×1.2', Math.abs(g.blessMods.dmgMul - 1.2) < 1e-9, 'dmgMul=' + g.blessMods.dmgMul);

var e = g.debugSpawn('corpse', p.x + 1.2, p.y);
e.spawnWarn = 0; e.state = 'idle';
var hpBefore = e.hp;
/* 用不溢出的伤害量：溢出会被"按剩余血结算"夹住，测不到乘区 */
var dealt = g.damageEnemy(e, 20, { kind: 'swing', sourceId: p.id, dirX: 1, dirY: 0 });
check('祝福伤害乘进 damageEnemy', Math.abs(dealt - 20 * 1.2) < 1e-6, 'dealt=' + dealt + ' hpBefore=' + hpBefore);

g.applyBlessing(byId('tough'));
g.applyBlessing(byId('tough'));
check('铁壁咒叠两层 = 承伤 0.92²', Math.abs(g.blessMods.takenMul - 0.92 * 0.92) < 1e-9);

var en0 = p.energy;
g.applyBlessing(byId('qi'));
g.gainEnergy(10);
check('聚灵咒灵气获取 +25%', Math.abs((p.energy - en0) - 12.5) < 1e-6, 'gain=' + (p.energy - en0));

var hpP0 = p.hp;
g.applyBlessing(byId('earth'));
check('息壤咒上限 +25 并等量回复', p.maxHp === hp0 + 25 && Math.abs((p.hp - hpP0) - 25) < 1e-6);

g.applyBlessing(byId('sweep'));
check('横扫八方给 sweepMul', Math.abs((p.sweepMul || 1) - 1.35) < 1e-9);
g.applyBlessing(byId('titan'));
check('天威坠给 ultMul', Math.abs((p.ultMul || 1) - 1.4) < 1e-9);
g.applyBlessing(byId('chain'));
check('连斩诀给 chainAdd', Math.abs((p.chainAdd || 0) - 0.9) < 1e-9);
g.applyBlessing(byId('gap'));
check('裂空咒给 blinkCdMul', Math.abs((p.blinkCdMul || 1) - 0.75) < 1e-9);

/* 血饕咒：击杀直疗 */
g.applyBlessing(byId('leech'));
var victim = g.debugSpawn('corpse', p.x + 1.2, p.y + 1.2);
victim.spawnWarn = 0; victim.state = 'idle';
var heal0 = p.hp;
p.hp = 40;
g.damageEnemy(victim, 99999, { kind: 'blink', sourceId: p.id, silent: true });
check('血饕咒击杀回复 3 血', Math.abs((p.hp - 40) - g.blessMods.healKill) < 1e-6 && g.blessMods.healKill >= 3, 'hp=' + p.hp + ' healKill=' + g.blessMods.healKill);
p.hp = Math.min(p.maxHp, heal0);

/* ---------------- 开局/选牌流程 ---------------- */
console.log('\n[ 三选一流程 ]');
var g2 = boot(0);
g2.applyBlessing(byId('sharp'));
g2.blessPick = { cards: [byId('sharp'), byId('tough'), byId('leech')] };
check('选牌生效', g2.pickBlessing(1) === true);
check('选完 blessPick 清空', g2.blessPick === null);
check('选完波间隔清零，下一波立即开', g2.intermissionTimer === 0);
check('选中的是第二张（铁壁）', Math.abs(g2.blessMods.takenMul - 0.92) < 1e-9, 'takenMul=' + g2.blessMods.takenMul);
check('越界索引不生效', g2.pickBlessing(9) === false && g2.pickBlessing(-1) === false);

/* 新局清空 */
g2.startEndless();
check('开新局祝福乘区回到中性', Math.abs(g2.blessMods.dmgMul - 1) < 1e-9 && Math.abs(g2.blessMods.takenMul - 1) < 1e-9);
check('开新局层数清空', Object.keys(g2.blessStacks).length === 0);
check('开新局玩家乘区字段复位', !g2.player.sweepMul && !g2.player.ultMul && !g2.player.chainAdd);

/* 商店乘区与祝福乘区叠加（互不污染） */
console.log('\n[ 与商店强化叠加 ]');
var g3 = boot(0);
g3.state.gold = 99999;
g3.upgrades.buy('atk');               /* 刀锋淬毒 1 级 → dmgScale 1.08 */
g3.mods = g3.upgrades.mods();
g3.applyBlessing(byId('sharp'));      /* 锐金咒 → blessMul 1.10 */
var t = g3.debugSpawn('corpse', g3.player.x + 1.2, g3.player.y);
t.spawnWarn = 0; t.state = 'idle';
var dealt2 = g3.damageEnemy(t, 30, { kind: 'charged', sourceId: g3.player.id, dirX: 1, dirY: 0 });
check('商店 ×祝福 双乘区叠乘', Math.abs(dealt2 - 30 * 1.08 * 1.1) < 1e-6, 'dealt=' + dealt2);

console.log('');
if (problems.length === 0) {
  console.log('✓ 局内祝福单测全部通过（' + passed + ' 项）');
} else {
  console.log('✗ 祝福单测失败 ' + problems.length + ' 项:');
  for (i = 0; i < problems.length; i++) console.log('  - ' + problems[i]);
  process.exit(1);
}
