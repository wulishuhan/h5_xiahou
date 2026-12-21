'use strict';
/* 副将援护单测：能量收支、三位副将的援护效果（重击/眩晕/贯穿）、
 * 演出脚本推进、战前点将的存档持久化。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var AllyMod = require(path.join(__dirname, '..', 'js', 'ally.js'));
var IsoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));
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
function boot(level, seed, allyId) {
  var store = memStorage();
  if (allyId) store.set('xiahou_progress_v1', { allyId: allyId });
  var g = GameMod.createGame(store, { seed: seed || 4242, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  g.loadProgress();
  if (level === 0) g.startEndless();
  else g.startStory(level || 1);
  return g;
}
/* 把玩家的援护能量灌满并放招，然后推进演出到出招帧之后 */
function fireAssist(g, faceX, faceY) {
  var p = g.player;
  p.face = M.norm(faceX || 1, faceY || 0);
  g.allyState.energy = AllyMod.ENERGY_MAX;
  var ok = allyReady(g);
  g.activate('ally');
  return ok;
}
function allyReady(g) {
  return AllyMod.ready(g.allyState);
}
function tickAssist(g, sec) {
  var n = Math.ceil(sec * 60);
  for (var i = 0; i < n; i++) {
    g.tick(1 / 60);
    g.consumeFx();
  }
}

console.log('== 副将援护单测 ==\n');

/* ---------------- 能量收支 ---------------- */
console.log('[ 能量收支 ]');
var g = boot(0);
check('开局能量为 0', g.allyState.energy === 0);
check('开局副将跟存档（默认周德威）', g.allyState.id === 'lvbu');
g.allyState.energy = 92;
AllyMod.gainEnergy(g.allyState, AllyMod.ENERGY_PER_KILL);
check('击杀 +9 后到 100 封顶', g.allyState.energy === AllyMod.ENERGY_MAX);
AllyMod.gainEnergy(g.allyState, 5);
check('满了再喂不超上限', g.allyState.energy === AllyMod.ENERGY_MAX);
check('就绪判定', allyReady(g));
/* 演出期间不积攒 */
g.allyState.active = true;
AllyMod.gainEnergy(g.allyState, 50);
check('演出期间不积攒能量', g.allyState.energy === AllyMod.ENERGY_MAX);
g.allyState.active = false;

/* 放招清零 */
var fired = fireAssist(g, 1, 0);
check('就绪时能放援护', fired);
check('放招能量立刻清零', g.allyState.energy === 0);
check('演出进入 active', g.allyState.active === true);
check('没就绪时放不出', fireAssist(g, 1, 0) === false);

/* ---------------- 周德威：范围重击 + 击飞 ---------------- */
console.log('\n[ 周德威 · 铁槊横扫 ]');
var gl = boot(0);
var pl = gl.player;
gl.allyState.id = 'lvbu';
var e1 = gl.debugSpawn('corpse', pl.x + 2, pl.y);
var e2 = gl.debugSpawn('corpse', pl.x + 3.2, pl.y + 1.4);
var far = gl.debugSpawn('corpse', pl.x + 9, pl.y + 9);
e1.spawnWarn = e2.spawnWarn = far.spawnWarn = 0;
e1.state = e2.state = far.state = 'idle';
var hp1 = e1.hp, hp2 = e2.hp, hpFar = far.hp;
fireAssist(gl, 1, 0);
tickAssist(gl, 0.65);
check('范围内敌人挨打', e1.hp < hp1 || !e1.alive, 'hp=' + e1.hp + '/' + hp1);
check('范围外敌人没挨打', far.hp === hpFar, 'hp=' + far.hp + '/' + hpFar);
check('命中计连击', gl.combo > 0, 'combo=' + gl.combo);
/* 击退：活着的范围内敌人会被推开一段 */
if (e2.alive) {
  var knockDist = M.dist(e2.x, e2.y, pl.x + 3.2, pl.y + 1.4);
  check('重击带击飞位移', knockDist > 0.3, 'moved=' + knockDist.toFixed(2));
}

/* ---------------- 李克用：范围伤害 + 长眩晕 ---------------- */
console.log('\n[ 李克用 · 鸦军怒号 ]');
var gd = boot(0);
var pd = gd.player;
gd.allyState.id = 'diaochan';
/* 腐尸 46 血会被 60 伤害直接打死，用骨卫（165 血）才能量到眩晕 */
var sd = gd.debugSpawn('brute', pd.x + 1.6, pd.y);
sd.spawnWarn = 0; sd.state = 'idle'; sd.stunT = 0;
fireAssist(gd, 1, 0);
tickAssist(gd, 0.65);
check('被援护命中进入眩晕', sd.alive && sd.stunT >= 2.0, 'stunT=' + sd.stunT.toFixed(2) + ' alive=' + sd.alive);

/* ---------------- 李嗣源：直线贯穿 ---------------- */
console.log('\n[ 李嗣源 · 横冲直突 ]');
var gz = boot(0);
var pz = gz.player;
gz.allyState.id = 'zhaoyun';
var inLine = gz.debugSpawn('corpse', pz.x + 4.2, pz.y);       /* 正前方 4.2m，射程 7 内 */
var offLine = gz.debugSpawn('corpse', pz.x + 2.5, pz.y + 2.6); /* 侧面 2.6m，超出宽度 */
inLine.spawnWarn = offLine.spawnWarn = 0;
inLine.state = offLine.state = 'idle';
var hpIn = inLine.hp, hpOff = offLine.hp;
fireAssist(gz, 1, 0);
tickAssist(gz, 0.6);
check('射线上的敌人被打', inLine.hp < hpIn || !inLine.alive, 'hp=' + inLine.hp + '/' + hpIn);
check('射线外的敌人没被打', offLine.hp === hpOff, 'hp=' + offLine.hp + '/' + hpOff);

/* ---------------- 演出结束复位 ---------------- */
console.log('\n[ 演出复位 ]');
var ge = boot(0);
ge.allyState.energy = 100;
fireAssist(ge, 1, 0);
tickAssist(ge, 1.2);
check('演出结束回到待命', ge.allyState.active === false);
check('演出期间从零攒能量', ge.allyState.energy < 20, 'energy=' + ge.allyState.energy.toFixed(1));

/* ---------------- 点将存档 ---------------- */
console.log('\n[ 战前点将 ]');
var gs = boot(1, 4242);
gs.scene = 'brief';
gs.layout();
check('简报页有点将卡', !!gs.ui.allyBtns && gs.ui.allyBtns.length === 3);
gs.activate('allySel:1');
check('点李克用写入存档', gs.state.allyId === 'diaochan');
gs.activate('allySel:2');
check('点李嗣源覆盖存档', gs.state.allyId === 'zhaoyun');
var gr = boot(1, 4242, 'diaochan');
gr.startStory(1);
check('重进游戏读回选将', gr.allyState.id === 'diaochan');

/* HUD 就位 */
gr.layout();
check('战斗 HUD 有援护钮', !!gr.ui.allyBtn);

console.log('');
if (problems.length === 0) {
  console.log('✓ 副将援护单测全部通过（' + passed + ' 项）');
} else {
  console.log('✗ 副将援护单测失败 ' + problems.length + ' 项:');
  for (var i = 0; i < problems.length; i++) console.log('  - ' + problems[i]);
  process.exit(1);
}
