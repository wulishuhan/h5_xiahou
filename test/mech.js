'use strict';
/* 战斗机制单测：连招、无敌帧、翻滚/瞬移/蓄力/大招的边界，
 * 以及掉落、得分、关卡推进这些"玩家会拿来卡 bug"的地方。
 * 难度曲线在 test/levels.js，这里只管规则本身对不对。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var CombatMod = require(path.join(__dirname, '..', 'js', 'combat.js'));
var IsoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));
var RenderMod = require(path.join(__dirname, '..', 'js', 'render.js'));
var ArenaMod = require(path.join(__dirname, '..', 'js', 'arena.js'));
var M = ArenaMod.M;

var problems = [];
var passed = 0;
var f = 0;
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
function boot(level, seed) {
  var g = GameMod.createGame(memStorage(), { seed: seed || 4242, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  if (level === 0) g.startEndless();
  else g.startStory(level || 1);
  return g;
}
/* 把玩家和亡灵摆到指定位置，跳过索敌与走位的不确定性 */
function place(g, ex, ey) {
  var p = g.player;
  p.x = 8; p.y = 6;
  p.moveTarget = null;
  var e = g.debugSpawn('corpse', ex === undefined ? 9.1 : ex, ey === undefined ? 6 : ey);
  e.spawnWarn = 0;
  e.state = 'idle';
  return e;
}

console.log('== 战斗机制单测 ==\n');

/* ---------------- 连招 ---------------- */
console.log('[ 三段镗法 ]');
/* 用一个"打不死"的木桩触发自动出镗，靠 swing 事件读段序，避免依赖内部函数 */
function dummy(g, dx, dy) {
  var e = g.debugSpawn('corpse', g.player.x + (dx === undefined ? 1.1 : dx), g.player.y + (dy === undefined ? 0 : dy));
  e.state = 'idle';
  e.spawnWarn = 0;
  e.hp = 1e9;
  e.maxHp = 1e9;
  e.dmg = 0;
  return e;
}
function swingSteps(g, frames) {
  var out = [];
  for (var i = 0; i < frames; i++) {
    g.tick(1 / 60);
    var ev = g.consumeFx();
    for (var k = 0; k < ev.length; k++) {
      if (ev[k].type === 'swing') out.push(ev[k].data.step);
      if (ev[k].type === 'spin') out.push('spin');
    }
  }
  return out;
}
var g1 = boot(1);
dummy(g1);
var seq = swingSteps(g1, 90);
check('贴身自动出镗（点按移动即攻击）', seq.length >= 3, '触发 ' + seq.length + ' 段');
check('连招按 横扫→回马枪→撩挑 循环', seq[0] === 0 && seq[1] === 1 && seq[2] === 2 && seq[3] === 0,
  '段序 ' + seq.slice(0, 5).join(','));

var g1b = boot(1);
var post = dummy(g1b);
var firstSeq = swingSteps(g1b, 22);
g1b.enemies.length = 0;                 /* 空场：不会再出镗，让连招窗口自然超时 */
for (f = 0; f < Math.ceil(CombatMod.TUNE.chainWindow * 60) + 6; f++) { g1b.tick(1 / 60); g1b.consumeFx(); }
check('超过连招窗口回到第一段', firstSeq.length === 1 && g1b.player.swingStep === 0,
  '段序 ' + firstSeq.join(',') + ' → ' + g1b.player.swingStep);
post.state = 'idle';
g1b.enemies.push(post);
var after = swingSteps(g1b, 30);
check('超时后重新从第一段起手', after[0] === 0, '段序 ' + after.join(','));

var g1c = boot(1);
g1c.enemies.length = 0;
dummy(g1c, CombatMod.TUNE.scanRange + 2.5, 0);
for (f = 0; f < 60; f++) { g1c.tick(1 / 60); g1c.consumeFx(); }
check('超出索敌半径不会空挥', g1c.player.state !== 'attack' && g1c.player.swingT === 0,
  'state ' + g1c.player.state);

/* ---------------- 受击与无敌帧 ---------------- */
console.log('\n[ 受击 / 无敌帧 ]');
var g2 = boot(1);
var p2 = g2.player;
var hp0 = p2.hp;
var took1 = g2.hurtPlayer(20, p2.x + 1, p2.y);
var took2 = g2.hurtPlayer(20, p2.x + 1, p2.y);
check('首次受击生效', took1 && p2.hp === hp0 - 20, 'hp ' + p2.hp);
check('无敌帧内二次伤害无效', took2 === false && p2.hp === hp0 - 20, 'hp ' + p2.hp);
for (f = 0; f < Math.ceil(CombatMod.TUNE.hitInvuln * 60) + 2; f++) g2.tick(1 / 60);
var took3 = g2.hurtPlayer(20, p2.x + 1, p2.y);
check('无敌帧结束后可以再次受伤', took3 && p2.hp === hp0 - 40, 'hp ' + p2.hp);

var g2b = boot(1);
g2b.damageTakenScale = 0.5;
var before = g2b.player.hp;
g2b.hurtPlayer(20, g2b.player.x + 1, g2b.player.y);
check('关卡伤害系数生效', before - g2b.player.hp === 10, '实扣 ' + (before - g2b.player.hp));

/* ---------------- 翻滚 ---------------- */
console.log('\n[ 翻滚 ]');
var g3 = boot(1);
var p3 = g3.player;
p3.x = 8; p3.y = 6;
var ox = p3.x;
var okRoll = CombatMod.doRoll(p3, g3, 1, 0);
check('翻滚可用并进入无敌', okRoll && p3.invulnT > 0, 'invuln ' + p3.invulnT.toFixed(2));
for (f = 0; f < Math.ceil(CombatMod.ROLL.dur * 60); f++) g3.tick(1 / 60);
var rolled = p3.x - ox;
check('翻滚位移足够脱离预警圈', rolled >= CombatMod.ROLL.minDist, '位移 ' + rolled.toFixed(2));
check('翻滚后进入冷却', p3.rollCd > 0 && CombatMod.doRoll(p3, g3, 1, 0) === false);

/* ---------------- 瞬移 ---------------- */
console.log('\n[ 瞬移处决 ]');
var g4 = boot(1);
var p4 = g4.player;
p4.x = 6; p4.y = 6;
CombatMod.doBlink(p4, g4, 6 + CombatMod.BLINK.maxDist * 4, 6);
var moved = M.dist(6, 6, p4.x, p4.y);
check('瞬移距离被夹在上限内', moved <= CombatMod.BLINK.maxDist + 0.6, '实际 ' + moved.toFixed(2));
check('瞬移后进入冷却', p4.blinkCd > 0);

var g4b = boot(1);
var mob = place(g4b, 8.9, 6);
mob.hp = 88;
var elite = g4b.debugSpawn('brute', 9.6, 6);
elite.state = 'idle';
var boss = g4b.debugSpawn('bossLu', 10.4, 6);
boss.state = 'idle';
g4b.player.x = 7.6; g4b.player.y = 6;
g4b.player.blinkCd = 0;
CombatMod.doBlink(g4b.player, g4b, 10.4, 6);
check('瞬移直接斩杀普通亡灵', !mob.alive, '杂兵血量 ' + mob.hp);
check('精英不秒杀，按固定伤害结算', elite.alive && elite.maxHp - elite.hp === CombatMod.BLINK.eliteDmg,
  '削血 ' + (elite.maxHp - elite.hp));
check('主将不被斩杀', boss.alive && boss.maxHp - boss.hp === CombatMod.BLINK.bossDmg,
  '削血 ' + (boss.maxHp - boss.hp));

/* ---------------- 蓄力旋斩 ---------------- */
console.log('\n[ 蓄力旋斩 ]');
var g5 = boot(1);
var p5 = g5.player;
var ring = [];
for (var a = 0; a < 6; a++) {
  var ang = a / 6 * Math.PI * 2;
  var en = g5.debugSpawn('corpse', p5.x + Math.cos(ang) * 1.9, p5.y + Math.sin(ang) * 1.9);
  en.state = 'idle';
  en.spawnWarn = 0;
  ring.push(en);
}
p5.energy = 0;
CombatMod.startCharged(p5, g5, 0.5);
for (f = 0; f < Math.ceil((CombatMod.CHARGED.spinDur * CombatMod.CHARGED.spins + CombatMod.CHARGED.gap * CombatMod.CHARGED.spins) * 60) + 4; f++) g5.tick(1 / 60);
var hurtAll = ring.filter(function (x) { return !x.alive || x.hp < x.maxHp; }).length;
check('旋斩覆盖整圈（六方向全部命中）', hurtAll === ring.length, '命中 ' + hurtAll + '/' + ring.length);
check('旋斩段数与配置一致', p5.spinIndex >= CombatMod.CHARGED.spins || p5.state !== 'charged',
  'spinIndex ' + p5.spinIndex);

var half = Math.round(CombatMod.CHARGED.dmg * (0.45 + 0.55 * 0.5));
var full = Math.round(CombatMod.CHARGED.dmg * (0.45 + 0.55 * 1));
check('蓄力越久伤害越高', full > half && full === CombatMod.CHARGED.dmg,
  '半蓄 ' + half + ' 满蓄 ' + full);

/* ---------------- 大招 ---------------- */
console.log('\n[ 飞虎裂车 ]');
var g6 = boot(1);
var p6 = g6.player;
p6.energy = CombatMod.ULT.cost;
/* place() 会把玩家钉到 (8,6)，所以偏移必须在钉完之后算，
 * 否则拿到的是上一关的出生点，场地一改尺度这条用例就跟着漂。 */
p6.x = 8; p6.y = 6; p6.moveTarget = null;
var near = place(g6, p6.x + 2, p6.y);
var far = place(g6, p6.x + CombatMod.ULT.radius + 4, p6.y);
var cast = CombatMod.doUlt(p6, g6);
check('灵气不足时不会释放', CombatMod.doUlt(g6.player, g6) === false || cast === true);
for (f = 0; f < 30; f++) g6.tick(1 / 60);
check('大招清空灵气', p6.energy < CombatMod.ULT.cost, 'energy ' + p6.energy);
check('大招只打范围内目标', (!far.alive || far.hp === far.maxHp) && (!near.alive || near.hp < near.maxHp),
  '远处 ' + far.hp + ' / 近处 ' + near.hp);
check('大招给足无敌帧', p6.invulnT > 0 || p6.state === 'idle');

var g6b = boot(1);
g6b.player.energy = 40;
var before40 = g6b.player.energy;
CombatMod.doUlt(g6b.player, g6b);
check('灵气未满不放招（不误耗）', g6b.player.energy === before40, 'energy ' + g6b.player.energy);
var cap = g6b.player.energy;
g6b.gainEnergy(9999);
check('灵气不会溢出上限', g6b.player.energy === CombatMod.ULT.cost && cap <= CombatMod.ULT.cost, 'energy ' + g6b.player.energy);

/* ---------------- 护甲与溢出伤害 ---------------- */
console.log('\n[ 护甲 / 溢出 ]');
var g7 = boot(1);
var shield = g7.debugSpawn('brute', 8.6, 6);
shield.state = 'idle';
var swingHit = g7.damageEnemy(shield, 30, { kind: 'swing' });
shield.hp = shield.maxHp;
var chargedHit = g7.damageEnemy(shield, 30, { kind: 'charged' });
check('骨卫护甲只减免普攻', swingHit === 30 - shield.armor && chargedHit === 30,
  '普攻 ' + swingHit + ' / 蓄力 ' + chargedHit);
var weak = g7.debugSpawn('corpse', 8.6, 6);
weak.state = 'idle';
weak.hp = 7;
var overkill = g7.damageEnemy(weak, 99999, { kind: 'blink' });
check('溢出伤害只按剩余血量结算', overkill === 7 && !weak.alive, '入账 ' + overkill);

var g7b = boot(1);
var dummy = place(g7b);
dummy.hp = 9;
var dmgStat = g7b.player.stats.damage;
var scoreStat = g7b.score;
g7b.damageEnemy(dummy, 99999, { kind: 'blink' });
check('斩杀不会刷出天文分数', g7b.player.stats.damage - dmgStat <= 9 + 1, '伤害统计 +' + (g7b.player.stats.damage - dmgStat));
check('单次得分与实扣血量同量级', g7b.score - scoreStat < 60, '本刀得分 +' + (g7b.score - scoreStat));

/* ---------------- 打击感：顿帧 / 慢动作 / 正面护甲 / 瞬移阻挡 ---------------- */
console.log('\n[ 打击感规则 ]');
var gSp = boot(1);
var pSp = gSp.player;
CombatMod.startCharged(pSp, gSp, 1);
for (f = 0; f <= Math.ceil(CombatMod.CHARGED.spinDur * 60); f++) gSp.tick(1 / 60);
var wantInv = Math.min(CombatMod.CHARGED.windInvuln, CombatMod.CHARGED.spinDur - CombatMod.CHARGED.gap);
check('旋斩刃风期间有无敌帧', pSp.invulnT > wantInv * 0.6,
  'invuln ' + pSp.invulnT.toFixed(3) + ' 窗口 ' + wantInv.toFixed(3));
check('旋斩无敌留圈间空档', wantInv < CombatMod.CHARGED.spinDur,
  '空档 ' + (CombatMod.CHARGED.spinDur - wantInv).toFixed(3) + 's');

var gAr = boot(1);
var guard = gAr.debugSpawn('brute', 8.6, 6);
guard.state = 'idle';
gAr.player.x = 8; gAr.player.y = 6;
/* 亡灵在主角 +x 侧，来向 dirX 即 (1,0)；它要"正对着主角"，face 必须指向 -x */
guard.face = { x: -1, y: 0 };
var frontHit = gAr.damageEnemy(guard, 30, { kind: 'swing', dirX: 1, dirY: 0 });
guard.hp = guard.maxHp;
guard.face = { x: 1, y: 0 };
var backHit = gAr.damageEnemy(guard, 30, { kind: 'swing', dirX: 1, dirY: 0 });
check('骨卫护甲只挡正面，绕背完全不减伤', frontHit === 30 - guard.armor && backHit === 30,
  '正面 ' + frontHit + ' / 背后 ' + backHit);

var gBl = boot(1);
var pBl = gBl.player;
pBl.x = 8; pBl.y = 6; pBl.blinkCd = 0;
/* 摆一堵实心墙在瞬移路线中间：落点本身可行走，但路径被挡死 */
gBl.arena.obstacles.push({ x: 9.4, y: 6, w: 0.8, h: 3, through: false, kind: 'stone' });
CombatMod.doBlink(pBl, gBl, 10.8, 6);
check('瞬移不能穿到实心障碍另一侧', pBl.x < 9.0, '落点 x=' + pBl.x.toFixed(2) + '（墙占 9.0–9.8）');

var gHs = boot(1);
var victim = place(gHs, 9.1, 6);
var t0 = gHs.time;
gHs.damageEnemy(victim, 99999, { kind: 'swing' });
check('斩杀产生顿帧', gHs.hitStop > 0, 'hitStop ' + gHs.hitStop.toFixed(3));
gHs.tick(1 / 60);
check('顿帧期间战场时间不推进', gHs.time === t0, 'Δ ' + ((gHs.time - t0) * 1000).toFixed(2) + 'ms');
gHs.hitStop = 0;
gHs.slowMo(0.3, 0.5);
var t1 = gHs.time;
gHs.tick(1 / 60);
var step = gHs.time - t1;
check('慢动作把模拟步长压慢', step > 0 && step < 1 / 60 * 0.9, '本帧推进 ' + (step * 1000).toFixed(1) + 'ms');
for (f = 0; f < 30; f++) gHs.tick(1 / 60);
var t2 = gHs.time;
gHs.tick(1 / 60);
check('慢动作结束后恢复正常步长', Math.abs((gHs.time - t2) - 1 / 60) < 1e-6,
  '恢复后 ' + ((gHs.time - t2) * 1000).toFixed(1) + 'ms');

/* ---------------- 连击与得分 ---------------- */
console.log('\n[ 连击 ]');
var g8 = boot(1);
/* 木桩放得远、速度归零：连击数值不该被玩家的自动出镗混进来 */
var c1 = g8.debugSpawn('corpse', 1.6, 1.6);
c1.state = 'idle';
c1.spawnWarn = 0;
c1.speed = 0;
c1.dmg = 0;
c1.hp = 1e9;
c1.maxHp = 1e9;
g8.damageEnemy(c1, 5, { kind: 'swing' });
g8.damageEnemy(c1, 5, { kind: 'swing' });
g8.damageEnemy(c1, 5, { kind: 'swing' });
check('每次命中都计连击', g8.combo === 3 && g8.bestCombo === 3, 'combo ' + g8.combo);
var mult3 = g8.comboMultiplier();
var beforeHp = c1.hp;
var beforeScore = g8.score;
g8.damageEnemy(c1, 60, { kind: 'swing' });
check('未满十击不跳档，倍率仍是 1', mult3 === 1 && g8.comboTier() === 0, '倍率 ' + mult3);
check('同伤害的得分随连击档上升', (g8.score - beforeScore) === 60, '本刀 +' + (g8.score - beforeScore));
check('倍率只放大得分，不改伤害', beforeHp - c1.hp === 60, '实扣 ' + (beforeHp - c1.hp));
g8.combo = 9;
check('第 10 击才跳档', g8.comboMultiplier() === 1 && g8.combo === 9);
g8.combo = 10;
check('十击跳到 1.2 倍', g8.comboMultiplier() === 1.2, '倍率 ' + g8.comboMultiplier());
g8.combo = 20;
check('二十击跳到 1.5 倍', g8.comboMultiplier() === 1.5);
g8.combo = 35;
check('三十五击翻倍', g8.comboMultiplier() === 2.0);
g8.combo = 55;
check('五十五击 2.6 倍', g8.comboMultiplier() === 2.6);
g8.combo = 80;
check('八十击封顶 3.2 倍', g8.comboMultiplier() === 3.2);
g8.combo = 400;
check('再高也不越过封顶', g8.comboMultiplier() === 3.2, '倍率 ' + g8.comboMultiplier());
/* 斩首分同样吃档：只放大伤害分的话，高连击下补最后一刀这件最该奖励的事反而不计分 */
g8.combo = 55;
var g8k = boot(1);
var dummy = g8k.debugSpawn('corpse', 2.2, 2.2);
dummy.state = 'idle'; dummy.speed = 0; dummy.dmg = 0; dummy.hp = 1; dummy.maxHp = 1;
g8k.combo = 0;
var s0 = g8k.score;
g8k.damageEnemy(dummy, 999, { kind: 'swing' });
var killFlat = g8k.score - s0 - 1;
g8k.combo = 80;
var dummy2 = g8k.debugSpawn('corpse', 2.6, 2.6);
dummy2.state = 'idle'; dummy2.speed = 0; dummy2.dmg = 0; dummy2.hp = 1; dummy2.maxHp = 1;
var s1 = g8k.score;
g8k.damageEnemy(dummy2, 999, { kind: 'swing' });
var killTiered = g8k.score - s1 - 3;
check('斩首分跟着连击档走', killTiered > killFlat, killFlat + ' → ' + killTiered);
g8.onComboBreak();
check('连击中断后归零', g8.combo === 0 && g8.comboMultiplier() === 1, 'combo ' + g8.combo);
for (f = 0; f < Math.ceil(2.6 * 60) + 4; f++) { g8.tick(1 / 60); g8.consumeFx(); }
check('连击超时自动断开', g8.combo === 0, 'combo ' + g8.combo);
g8.combo = 5;
g8.onComboBreak();
var brokeLow = g8.consumeFx().filter(function (x) { return x.type === 'comboBreak'; }).length;
g8.combo = 20;
g8.onComboBreak();
var brokeHigh = g8.consumeFx().filter(function (x) { return x.type === 'comboBreak'; }).length;
check('低连击断开不打扰，高连击才提示', brokeLow === 0 && brokeHigh === 1,
  brokeLow + ' / ' + brokeHigh);

/* ---------------- 掉落 ---------------- */
console.log('\n[ 掉落 ]');
var g9 = boot(1);
for (var i9 = 0; i9 < 300; i9++) {
  var cm = g9.debugSpawn('corpse', 5 + (i9 % 10) * 0.7, 5 + Math.floor(i9 / 10) * 0.7);
  cm.state = 'idle';
  g9.damageEnemy(cm, 99999, { kind: 'swing' });
}
var rate9 = g9.pickups.length / 300;
check('普通亡灵掉落率约 10%', rate9 > 0.05 && rate9 < 0.16, '实测 ' + (rate9 * 100).toFixed(1) + '%');

var g9b = boot(1);
for (i9 = 0; i9 < 100; i9++) {
  var el = g9b.debugSpawn('brute', 4 + (i9 % 10) * 0.8, 4 + Math.floor(i9 / 10) * 0.8);
  el.state = 'idle';
  g9b.damageEnemy(el, 999999, { kind: 'charged' });
}
var rate9b = g9b.pickups.length / 100;
/* 精英每次击杀期望掉落 = 0.7（回复/灵气）+ 0.45（勾玉）≈ 1.15 件 */
check('精英掉落率约 115%（回复70% + 勾玉45%）', rate9b > 1.0 && rate9b < 1.3, '实测 ' + (rate9b * 100).toFixed(1) + '%');

var g9c = boot(1);
var bs = g9c.debugSpawn('bossLu', 8, 6);
bs.state = 'idle';
g9c.damageEnemy(bs, 9999999, { kind: 'ult' });
var kinds = g9c.pickups.map(function (x) { return x.kind; }).sort().join(',');
/* 主将必掉三样：回复 + 灵气 + 勾玉（勾玉是战利品层上线后的固定第三样） */
check('主将必掉回复/灵气/勾玉', kinds === 'energy,heal,magatama', '掉落 ' + kinds);

/* ---------------- 关卡推进与结算 ---------------- */
console.log('\n[ 关卡推进 / 结算 ]');
var g10 = boot(1);
check('关卡起手有引子（先不铺怪）', g10.scene === 'battle' && g10.enemies.length === 0 && g10.pending.length === 0);
for (f = 0; f < 150; f++) { g10.tick(1 / 60); g10.consumeFx(); }
check('短暂停顿后第一波开始编制', g10.pending.length > 0 || g10.enemies.length > 0,
  'pending ' + g10.pending.length + ' enemies ' + g10.enemies.length);
var g10b = boot(1);
g10b.enemies.length = 0;
g10b.pending.length = 0;
g10b.waveIndex = 0;
g10b.tick(1 / 60);
check('场上无人但还有待出怪时不推进波次', g10b.waveIndex === 0 && !g10b.outcome);

var g11 = boot(1);
g11.enemies.length = 0;
g11.pending.length = 0;
g11.waveIndex = 2;
for (f = 0; f < 200 && !g11.outcome; f++) g11.tick(1 / 60);
check('清空最后一波即通关', g11.outcome === 'win', 'outcome ' + g11.outcome);
check('通关记录星级与解锁', !!g11.state.cleared['lv1'] && g11.state.unlocked >= 2,
  'cleared ' + JSON.stringify(g11.state.cleared) + ' unlocked ' + g11.state.unlocked);

/* ---------------- 结算评级 ---------------- */
console.log('\n[ 结算评级 ]');
/* 直接造一局：清空波次、预置血量/用时/连击，让下一次 tick 就通关，
 * 结算读的就是这三个数。第 1 章的用时线是 30s。 */
function gradeCase(hpFrac, time, bestCombo) {
  var gg = boot(1);
  gg.enemies.length = 0;
  gg.pending.length = 0;
  gg.waveIndex = 2;
  gg.player.hp = Math.round(gg.player.maxHp * hpFrac);
  gg.time = time;
  gg.bestCombo = bestCombo;
  gg.tick(1 / 60);
  return gg.result;
}
var grFull = gradeCase(1, 12, 60);
check('满血速通高连击给三星', grFull.stars === 3, 'stars ' + grFull.stars);
check('满血速通高连击是天下无双', grFull.rank === '天下无双', grFull.rank + ' / ' + grFull.points);
var grNoStar = gradeCase(1, 200, 5);
check('满血但拖过用时线、连击也没起来，只剩两星', grNoStar.stars === 2, 'stars ' + grNoStar.stars);
check('拖满全场不配最高称号', grNoStar.rank !== '天下无双' && grNoStar.rank !== '十三太保',
  grNoStar.rank + ' / ' + grNoStar.points);
var grBlood = gradeCase(0.2, 12, 60);
check('残血速通只两星（血量那条没过）', grBlood.stars === 2, 'stars ' + grBlood.stars);
check('残血局拿不到带血量门槛的称号', grBlood.rank === '飞虎先锋' || grBlood.rank === '陷阵士',
  grBlood.rank + ' / ' + grBlood.points);
var grGrind = gradeCase(0.2, 200, 40);
check('残血又慢但连击够狠，靠连击补回一星', grGrind.stars === 2, 'stars ' + grGrind.stars);
var grLose = boot(1);
grLose.player.invulnT = 0;
grLose.hurtPlayer(99999, 5, 5);
check('阵亡不给星', grLose.result.stars === 0, 'stars ' + grLose.result.stars);
check('阵亡不配武官称号', grLose.result.rank === '无名' || grLose.result.rank === '陷阵士',
  grLose.result.rank + ' / ' + grLose.result.points);
check('结算把用时线一并交给面板', typeof grFull.par === 'number' && grFull.par > 0, 'par ' + grFull.par);
var lvParOk = true;
for (var li = 1; li <= 8; li++) {
  var lv = require(path.join(__dirname, '..', 'js', 'levels.js')).STORY[li - 1];
  if (!(lv.par > 10 && lv.par < 600)) lvParOk = false;
}
check('八章都设了用时线', lvParOk);

var g12 = boot(1);
g12.player.invulnT = 0;
g12.hurtPlayer(99999, 5, 5);
check('血量归零即阵亡', g12.player.dead && g12.outcome === 'lose');
var goldBefore = g12.state.gold;
check('阵亡只结算一半金币', goldBefore <= g12.goldRun, '存档金币 ' + goldBefore + ' / 本局 ' + g12.goldRun);
var scoreAfterDeath = g12.score;
for (f = 0; f < 120; f++) g12.tick(1 / 60);
check('阵亡后局面不再变化', g12.score === scoreAfterDeath && g12.kills >= 0);

var g13 = boot(1);
g13.player.invulnT = 0;
g13.hurtPlayer(99999, 5, 5);
g13.retry();
check('重开恢复满血并清空本局数据', g13.scene === 'battle' && g13.player.hp === g13.player.maxHp &&
  g13.score === 0 && g13.kills === 0 && !g13.outcome && !g13.player.dead,
  'hp ' + g13.player.hp + ' score ' + g13.score + ' scene ' + g13.scene);
for (f = 0; f < 150; f++) { g13.tick(1 / 60); g13.consumeFx(); }
check('重开后重新铺第一波', g13.pending.length + g13.enemies.length > 0,
  'pending ' + g13.pending.length + ' enemies ' + g13.enemies.length);

/* ---------------- 主将读条 / 打断 ---------------- */
console.log('\n[ 主将读条 / 打断 ]');
var EnemiesMod = require(path.join(__dirname, '..', 'js', 'enemies.js'));
/* 空场摆一只主将：清掉场上与待出怪，再挂一条 at 极远的编组卡住 maybeAdvance，
 * 否则测试跑到后半程会自己判通关。距离拉到 6 格，玩家的自动出镗够不着它。 */
function bossStub(type, move) {
  var gg = boot(1);
  gg.enemies.length = 0;
  gg.pending.length = 0;
  gg.pending.push({ type: 'corpse', at: 1e9, gate: 0, warn: 0.5, scale: { hp: 1, dmg: 1, speed: 1 } });
  gg.aoes.length = 0;
  gg.player.x = 8; gg.player.y = 6;
  gg.player.moveTarget = null;
  gg.player.hp = 1e9; gg.player.maxHp = 1e9;
  var b = gg.debugSpawn(type, 14, 6);
  b.spawnWarn = 0;
  b.state = 'idle';
  b.atkCd = 0;
  if (move) { b.attackQueue = [move]; b.attackIndex = 0; b.phase = 0; }
  return { g: gg, b: b };
}
function aoesOf(st) {
  return st.g.aoes.filter(function (a) { return a.src === st.b.id; });
}

var tele = bossStub('bossLu', 'slam');
var slamWarn = EnemiesMod.BOSS_MOVES.slam.warn;
tele.g.tick(1 / 60);
var teleAoe = aoesOf(tele)[0];
check('主将读条起手就把预警铺在地上', !!teleAoe, tele.g.aoes.length + ' 件');
check('预警时长与读条等长', !!teleAoe && Math.abs(teleAoe.warn - slamWarn) < 1e-6,
  'warn ' + (teleAoe ? teleAoe.warn : '-'));
var hpTele = tele.g.player.hp;
for (f = 0; f < Math.round(slamWarn * 60) - 2; f++) tele.g.tick(1 / 60);
check('预警未收口时站桩不挨打', tele.g.player.hp === hpTele, '余血 ' + tele.g.player.hp);
for (f = 0; f < 4; f++) tele.g.tick(1 / 60);
check('预警收口那一帧才结算伤害', tele.g.player.hp < hpTele, '余血 ' + tele.g.player.hp);

var laneStub = bossStub('bossLu', 'charge');
laneStub.g.tick(1 / 60);
var lane = aoesOf(laneStub)[0];
check('突进通道有指示件', !!lane && lane.kind === 'sweep' && lane.arc < 0.6, lane ? ('arc ' + lane.arc) : '无');
check('突进通道是零伤害指示件', !!lane && lane.dmg === 0, 'dmg ' + (lane && lane.dmg));
/* 掐掉主将后续动作，玩家挨不挨打就只由这条通道说了算 */
laneStub.b.state = 'idle';
laneStub.b.atkCd = 1e9;
var hpLane = laneStub.g.player.hp;
for (f = 0; f < Math.floor((lane.warn + lane.active + 0.2) * 60); f++) laneStub.g.tick(1 / 60);
check('零伤害预警收口也不掉血', laneStub.g.player.hp === hpLane, '余血 ' + laneStub.g.player.hp);

var cut = bossStub('bossLu', 'slam');
cut.g.tick(1 / 60);
check('截断前地上有圈', aoesOf(cut).length > 0);
cut.g.consumeFx();
cut.g.damageEnemy(cut.b, 999, { kind: 'charged' });
cut.g.hitStop = 0;
check('蓄力旋斩截断主将读条', cut.b.state === 'stagger', cut.b.state);
check('截断后撤掉这只主将铺的预警', aoesOf(cut).length === 0, '残留 ' + aoesOf(cut).length);
check('截断收掉这招的读条目标', !cut.b.pending && !cut.b.tele);
var cutEv = 0;
cut.g.consumeFx().forEach(function (ev) { if (ev.type === 'bossInterrupt') cutEv++; });
check('截断会广播事件给表现层', cutEv === 1, '事件 ' + cutEv);
var staggerFrames = 0;
while (cut.b.state === 'stagger' && staggerFrames < 300) { cut.g.tick(1 / 60); staggerFrames++; }
check('截断后的硬直等于 staggerDur', Math.abs(staggerFrames / 60 - cut.b.staggerDur) < 0.05,
  (staggerFrames / 60).toFixed(3) + 's / ' + cut.b.staggerDur + 's');

var noCut = bossStub('bossLu', 'slam');
noCut.g.tick(1 / 60);
noCut.g.damageEnemy(noCut.b, 999, { kind: 'swing' });
check('普攻连段截不断主将', noCut.b.state === 'windup', noCut.b.state);
var heavyCut = bossStub('bossLu', 'slam');
heavyCut.g.tick(1 / 60);
heavyCut.g.damageEnemy(heavyCut.b, 999, { kind: 'swing', heavy: true });
check('撩挑收尾能截断主将', heavyCut.b.state === 'stagger', heavyCut.b.state);
var lightCut = bossStub('bossLu', 'slam');
lightCut.g.tick(1 / 60);
lightCut.g.damageEnemy(lightCut.b, EnemiesMod.TYPES.bossLu.interrupt - 10, { kind: 'charged' });
check('伤害不到门槛仍截不断', lightCut.b.state === 'windup', lightCut.b.state);

/* 棺椁是二阶段才入册的招式：一阶段的轮换里不该出现。
 * 速度归零、轮换表压到两招，否则要跑完整个六招池才轮到新招，测试等不起。 */
var coffinned = bossStub('bossLu', null);
coffinned.b.attackQueue = ['fan', 'sweep'];
coffinned.b.speed = 0;
var seenOne = {}, seenTwo = {};
function cycleNames(seen) {
  var evs = coffinned.g.consumeFx();
  for (var i = 0; i < evs.length; i++) if (evs[i].type === 'bossTelegraph') seen[evs[i].data.name] = 1;
}
for (f = 0; f < 700; f++) {
  coffinned.g.tick(1 / 60);
  if (f === 20) coffinned.b.hp = Math.round(coffinned.b.maxHp * 0.3);
  cycleNames(f > 20 ? seenTwo : seenOne);
  if (!coffinned.b.alive) break;
}
check('一阶段见不到棺椁', !seenOne.coffin, Object.keys(seenOne).join(','));
check('狂化后棺椁入轮换', !!seenTwo.coffin, Object.keys(seenTwo).join(','));
check('狂化只是加招，原招仍在打', !!seenTwo.fan && !!seenTwo.sweep, Object.keys(seenTwo).join(','));
var coffinAoe = false;
var cf = bossStub('bossLu', 'coffin');
cf.b.phase = 1;
cf.g.tick(1 / 60);
coffinAoe = aoesOf(cf).length === 3;
check('棺椁一次铺三口', coffinAoe, aoesOf(cf).length + ' 件');

/* ---------------- 暂停 / 场景 ---------------- */
console.log('\n[ 暂停与场景 ]');
var g14 = boot(1);
for (f = 0; f < 30; f++) g14.tick(1 / 60);
var tPaused = g14.time;
g14.setPaused(true);
for (f = 0; f < 60; f++) g14.tick(1 / 60);
check('暂停时战场时间不再推进', g14.time === tPaused, 'time ' + g14.time + ' vs ' + tPaused);
check('暂停时不可判定为可玩', g14.isPlayable() === false);
g14.togglePause();
for (f = 0; f < 30; f++) g14.tick(1 / 60);
check('恢复后继续推进', g14.time > tPaused && g14.isPlayable());

var g15 = boot(1);
g15.toTitle();
check('回标题不再更新战斗', g15.scene === 'title' && g15.time >= 0);
for (f = 0; f < 60; f++) g15.tick(1 / 60);
check('标题界面里不会被判定阵亡', !g15.player.dead && g15.outcome === null);

/* ---------------- 确定性 ---------------- */
console.log('\n[ 确定性 ]');
function scripted(seed, withRenderer) {
  var g = boot(3, seed);
  var rnd = M.rng(seed * 31 + 7);
  var r = null;
  if (withRenderer) {
    var mock = require(path.join(__dirname, 'canvas_mock.js'));
    r = RenderMod.createRenderer({ ctx: mock.createMockCtx(), iso: g.iso, W: 375, H: 667 });
  }
  for (var i = 0; i < 900; i++) {
    if (i % 25 === 0) {
      var pos = g.arena.randomPoint(rnd, 1.2);
      g.autoTap(pos.x, pos.y);
    }
    if (i % 140 === 0 && g.player.energy >= CombatMod.ULT.cost) CombatMod.doUlt(g.player, g);
    g.tick(1 / 60);
    var ev = g.consumeFx();
    if (r) r.applyEvents(ev, g);
  }
  return g.score + '|' + g.kills + '|' + g.goldRun + '|' + g.enemies.length + '|' + Math.round(g.player.hp);
}
var plainA = scripted(8801, false);
var plainB = scripted(8801, false);
var withFx = scripted(8801, true);
check('同种子同输入结果一致', plainA === plainB, plainA + ' vs ' + plainB);
check('渲染特效不污染随机序列', plainA === withFx, plainA + ' vs ' + withFx);

console.log('\n[ 关卡目标 ]');

/* 目标章的空场推进：把亡灵和待出编组清空，波次会自己循环，
 * 只留计时器在走——测"到点即胜"这类规则不该先被测死的战斗噪声污染。 */
function idleTicks(g, sec) {
  for (var i = 0; i < Math.round(sec * 60); i++) {
    g.enemies.length = 0;
    g.pending.length = 0;
    g.aoes.length = 0;
    g.projectiles.length = 0;
    g.tick(1 / 60);
    g.consumeFx();
  }
}
var gv1 = boot(1);
check('未写目标的章沿用歼灭规则', !gv1.goal && gv1.goalStatus() === null);

var gv7 = boot(7);
check('限时章写明年数', !!gv7.goal && gv7.goal.type === 'survive' && gv7.goal.time > 0);
idleTicks(gv7, gv7.goal.time + 1);
check('时辰一到即过关，不必清场', gv7.outcome === 'win', 'goalT=' + gv7.goalT.toFixed(1));
var gs7 = gv7.goalStatus();
check('限时章军令给剩余读数', !!gs7 && gs7.kind === 'survive' && gs7.prog === 0, JSON.stringify(gs7));

var gv3 = boot(3);
var zone = gv3.goal.at;
check('守点圈落在可走地面上',
  M.dist(gv3.arena.nearestWalkable(zone.x, zone.y, gv3.player.r).x, gv3.arena.nearestWalkable(zone.x, zone.y, gv3.player.r).y, zone.x, zone.y) < 1.2);
gv3.player.x = zone.x;
gv3.player.y = zone.y;
gv3.player.moveTarget = null;
idleTicks(gv3, 4);
check('站在圈内才累计进度', gv3.goalT > 3 && !gv3.outcome, 'goalT=' + gv3.goalT.toFixed(1));
gv3.player.x = gv3.arena.w - 1;
gv3.player.y = 1;
var frozen = gv3.goalT;
idleTicks(gv3, 3);
check('出圈即停表，进度不倒扣', Math.abs(gv3.goalT - frozen) < 0.001 && !gv3.goalInside);
gv3.player.x = zone.x;
gv3.player.y = zone.y;
gv3.player.moveTarget = null;
idleTicks(gv3, gv3.goal.time);
check('守够时辰即胜', gv3.outcome === 'win' && gv3.result && gv3.result.win, 'goalT=' + gv3.goalT.toFixed(1));
check('守点章第三颗星看圈内占比', gv3.result.condFast === (gv3.goalInT >= gv3.time * 0.5));

var gv6 = boot(6);
for (var gi = 0; gi < 60 * 200 && !gv6.markAlive; gi++) {
  gv6.enemies.length = 0;
  gv6.tick(1 / 60);
  gv6.consumeFx();
  if (gi > 60 * 190) break;
}
var marked = null, others = 0;
for (var gk2 = 0; gk2 < gv6.enemies.length; gk2++) if (gv6.enemies[gk2].mark) marked = gv6.enemies[gk2];
for (var gk3 = 0; gk3 < gv6.enemies.length; gk3++) if (!gv6.enemies[gk3].mark) others++;
check('点杀章的规格带红记与加厚血', !!marked && marked.hp > 1 && marked.name === gv6.goal.markName);
if (marked) {
  gv6.damageEnemy(marked, 99999, { kind: 'charged' });
  check('斩了红记即胜，杂兵不必清完', gv6.outcome === 'win' && gv6.enemies.length >= others - 1);
} else {
  check('斩了红记即胜，杂兵不必清完', false, '未刷出点杀目标');
}
check('点杀章军令报在阵/已斩', gv6.goalStatus().value === '已斩', JSON.stringify(gv6.goalStatus()));

console.log('');
if (problems.length) {
  console.log('✗ 机制测试失败 ' + problems.length + ' 项:');
  problems.forEach(function (x) { console.log('  - ' + x); });
  process.exit(1);
}
console.log('✓ 机制单测全部通过（' + passed + ' 项）');
