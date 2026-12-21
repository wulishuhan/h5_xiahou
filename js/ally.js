'use strict';
/* 副将援护：对齐原作《亡灵杀手》的战友系统。
 * 战前简报选一位副将（存档记住选择），战斗中援护能量靠命中与斩杀积攒，
 * 满了点 HUD 头像放出一次援护攻击——当局构筑（祝福）之外的第二个"大达"。
 *
 * 演出脚本：副将从主角侧后方冲入 → 到位出招 → 撤场。伤害结算只有出招
 * 那一帧一次，走 world.damageEnemy 统一管线（吃护甲、计连击、给特效）。
 * 演出期间副将只是渲染侧的影子，不是实体——不吃伤害、不占 spawnCap。 */

var M = require('./arena.js').M;

var ALLIES = [
  /* 五代风味换装（2026-12-10）：原三国阵容（吕布/貂蝉/赵云）与李存孝的世界观串戏。
   * id 保持旧值不动——存档里存的是 id，改了老存档的副将就丢了。
   * 机制/数值一字未改：nuke=周德威铁槊、stun=李克用鸦军令、pierce=李嗣源横冲。 */
  { id: 'lvbu', name: '周德威', title: '铁槊横扫', color: '#d8483a',
    kind: 'nuke', radius: 4.6, dmg: 150, knock: 8,
    dur: 1.0, strikeAt: 0.5, desc: '大范围重击 + 击飞' },
  { id: 'diaochan', name: '李克用', title: '鸦军怒号', color: '#7a68b8',
    kind: 'stun', radius: 4.2, dmg: 60, stun: 2.2,
    dur: 1.0, strikeAt: 0.5, desc: '范围伤害 + 长眩晕' },
  { id: 'zhaoyun', name: '李嗣源', title: '横冲直突', color: '#4a9be8',
    kind: 'pierce', length: 7, width: 1.8, dmg: 130,
    dur: 0.9, strikeAt: 0.42, desc: '直线贯穿斩杀' }
];

var ENERGY_MAX = 100;
var ENERGY_PER_HIT = 1.2;
var ENERGY_PER_KILL = 9;

function allyAt(id) {
  for (var i = 0; i < ALLIES.length; i++) {
    if (ALLIES[i].id === id) return ALLIES[i];
  }
  return ALLIES[0];
}

function allyIndex(id) {
  for (var i = 0; i < ALLIES.length; i++) {
    if (ALLIES[i].id === id) return i;
  }
  return 0;
}

/* 每场战斗开局的援护状态：能量从零攒，演出脚本字段全部复位 */
function createAllyRun(chosenId) {
  return {
    id: allyAt(chosenId).id,
    energy: 0,
    max: ENERGY_MAX,
    active: false,
    t: 0,
    fired: false,
    /* 演出位置：entry 从侧后方冲入，stay 是出招站位（主角身边半步） */
    entry: null,
    x: 0, y: 0,
    face: { x: 1, y: 0 },
    strikeX: 0, strikeY: 0
  };
}

/* 援护能量：命中/斩杀都会涨，满了就绪。演出期间不积攒。 */
function gainEnergy(a, v) {
  if (!a || a.active) return;
  a.energy = M.clamp(a.energy + v, 0, ENERGY_MAX);
}

function ready(a) {
  return !!a && !a.active && a.energy >= ENERGY_MAX;
}

/* 放援护：锚定主角当前位置排演出脚本，能量立刻清零 */
function startAssist(a, world) {
  if (!ready(a)) return false;
  var p = world.player;
  if (!p || p.dead) return false;
  var ally = allyAt(a.id);
  /* 入场方向取主角背后 45°：镜头永远看得到副将冲进来的那条弧线 */
  var backAng = Math.atan2(-p.face.y, -p.face.x) + 0.8;
  a.entry = {
    x: p.x + Math.cos(backAng) * 3.2,
    y: p.y + Math.sin(backAng) * 3.2
  };
  a.strikeX = p.x + p.face.x * 1.1;
  a.strikeY = p.y + p.face.y * 1.1;
  a.x = a.entry.x;
  a.y = a.entry.y;
  a.face = { x: p.face.x, y: p.face.y };
  a.t = 0;
  a.fired = false;
  a.active = true;
  a.energy = 0;
  world.emit('allyStart', { x: a.x, y: a.y, id: a.id, name: ally.name, color: ally.color });
  return true;
}

function allyTick(a, dt, world) {
  if (!a || !a.active) return;
  var ally = allyAt(a.id);
  a.t += dt;
  /* 冲入段：0 ~ 0.22s 从 entry 滑到出招位，残影交给特效层 */
  var slide = M.clamp(a.t / 0.22, 0, 1);
  var k = 1 - (1 - slide) * (1 - slide);
  a.x = a.entry.x + (a.strikeX - a.entry.x) * k;
  a.y = a.entry.y + (a.strikeY - a.entry.y) * k;
  if (!a.fired && a.t >= ally.strikeAt) {
    a.fired = true;
    doAllyStrike(a, world, ally);
  }
  /* 出招后 0.12s 开始撤场：位置沿面向反方向滑出 */
  var leaveAt = ally.strikeAt + 0.12;
  if (a.t > leaveAt) {
    var lk = M.clamp((a.t - leaveAt) / (ally.dur - leaveAt), 0, 1);
    a.x += a.face.x * 6 * lk * dt;
    a.y += a.face.y * 6 * lk * dt;
  }
  if (a.t >= ally.dur) {
    a.active = false;
    world.emit('allyDone', { x: a.x, y: a.y, id: a.id });
  }
}

function doAllyStrike(a, world, ally) {
  var p = world.player;
  var fx = p ? p.face.x : 1, fy = p ? p.face.y : 0;
  var hit = 0;
  var list = world.enemies;
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (!e.alive) continue;
    var inZone = false;
    var n;
    if (ally.kind === 'pierce') {
      /* 直线贯穿：点到射线距离 ≤ 宽/2 且在射程内 */
      var dx = e.x - a.x, dy = e.y - a.y;
      var along = dx * fx + dy * fy;
      if (along < 0 || along > ally.length) continue;
      var perp = Math.abs(dx * -fy + dy * fx);
      if (perp > ally.width * 0.5 + e.r) continue;
      n = M.norm(fx, fy);
      inZone = true;
    } else {
      var d = M.dist(a.x, a.y, e.x, e.y);
      if (d > ally.radius + e.r) continue;
      n = M.norm(e.x - a.x, e.y - a.y);
      inZone = true;
    }
    if (!inZone) continue;
    var opt = { kind: 'ally', sourceId: 'ally', dirX: n.x, dirY: n.y, energy: 0, noEnergy: true };
    if (ally.kind === 'nuke') opt.knock = ally.knock;
    if (ally.kind === 'stun') opt.stun = ally.stun;
    world.damageEnemy(e, ally.dmg, opt);
    hit++;
  }
  world.emit('allyStrike', {
    x: a.x, y: a.y, id: a.id, kind: ally.kind, color: ally.color,
    radius: ally.kind === 'pierce' ? ally.length : ally.radius,
    faceX: fx, faceY: fy, hit: hit
  });
  if (hit > 0) {
    world.shakeScreen(ally.kind === 'nuke' ? 12 : 7, 0.4);
    if (ally.kind === 'nuke') world.slowMo(0.4, 0.42);
  }
}

exports.ALLIES = ALLIES;
exports.ENERGY_MAX = ENERGY_MAX;
exports.ENERGY_PER_HIT = ENERGY_PER_HIT;
exports.ENERGY_PER_KILL = ENERGY_PER_KILL;
exports.allyAt = allyAt;
exports.allyIndex = allyIndex;
exports.createAllyRun = createAllyRun;
exports.gainEnergy = gainEnergy;
exports.ready = ready;
exports.startAssist = startAssist;
exports.allyTick = allyTick;
