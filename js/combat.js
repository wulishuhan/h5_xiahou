'use strict';
/* 李存孝战斗状态机。
 * 操作全部来自手势层：点按移动（沿途自动出镗）、长按蓄力→松手旋镗连斩、
 * 双击翻滚（无敌帧）、滑动瞬移（沿途斩杀亡灵）、能量满时滑动改为大招「飞虎裂车」。
 * 本模块只处理玩家自身逻辑，伤害落地、掉落、特效派发都由 world（game.js）承担。 */

var arenaMod = require('./arena.js');
var M = arenaMod.M;

var TUNE = {
  radius: 0.42,
  speed: 4.7,
  maxHp: 130,
  maxEnergy: 100,
  scanRange: 3.1,          // 自动索敌半径
  chainWindow: 1.9,        // 连招段间隔，超时回到第一段
  afterAttackSlide: 0.28,  // 出招时移动速度保留比例
  hitInvuln: 0.66,
  chargeMs: 620,
  energyPerHit: 4.2,
  energyPerKill: 11,
  healPerKill: 0
};

/* 三段镗法：横扫 → 回马枪 → 撩挑重击。
 * heavy 段能截断主将的读条（见 game.js INTERRUPT_KINDS），所以它是重击而不是第三下平A。 */
var SWINGS = [
  { name: '横扫', dur: 0.30, strike: 0.10, range: 2.35, arc: 1.75, dmg: 27, knock: 3.0, energy: 1 },
  { name: '回马枪', dur: 0.27, strike: 0.09, range: 3.05, arc: 0.85, dmg: 25, knock: 2.4, energy: 1 },
  { name: '撩挑', dur: 0.40, strike: 0.13, range: 2.55, arc: 2.5, dmg: 44, knock: 7.2, energy: 1.6, heavy: true }
];

var CHARGED = {
  spins: 3,
  spinDur: 0.19,
  gap: 0.05,
  range: 3.15,
  dmg: 56,
  knock: 4.2,
  vacuum: 1.5,
  windInvuln: 0.18
};

var ROLL = { dur: 0.32, speed: 12.5, cd: 0.42, invuln: 0.30, minDist: 2.3 };
var BLINK = { cd: 1.05, maxDist: 5.6, mobKill: 99999, eliteDmg: 95, bossDmg: 110, landPad: 0.3 };
var ULT = { cost: 100, dmg: 265, radius: 6.6, dur: 0.82, stun: 1.3, invuln: 1.0, knock: 9 };

function createPlayer(opts) {
  opts = opts || {};
  return {
    kind: 'player',
    id: 'player',
    x: opts.x || 7, y: opts.y || 6,
    r: TUNE.radius,
    hp: opts.hp || TUNE.maxHp,
    maxHp: opts.maxHp || TUNE.maxHp,
    /* 金币强化乘区（未强化时为 1，行为与旧版完全一致） */
    speedMul: opts.speedMul || 1,
    rollCdMul: opts.rollCdMul || 1,
    energy: 0,
    maxEnergy: TUNE.maxEnergy,
    face: { x: 1, y: 0 },
    moveTarget: null,
    state: 'idle',
    stateT: 0,
    animT: 0,
    swingStep: 0,
    swingT: 0,
    swing: null,
    swingHitDone: false,
    swingHits: {},
    chainT: 0,
    atkCd: 0,
    chargeT: 0,
    charging: false,
    spinIndex: 0,
    spinT: 0,
    rollT: 0,
    rollDir: { x: 1, y: 0 },
    rollCd: 0,
    blinkCd: 0,
    blinkTrail: null,
    ultT: 0,
    invulnT: 0,
    hitFlash: 0,
    hurtFrom: null,
    dead: false,
    /* 统计，用于结算面板 */
    stats: { damage: 0, kills: 0, bestCombo: 0, blinks: 0, rolls: 0, ults: 0 }
  };
}

function setState(p, s) {
  p.state = s;
  p.stateT = 0;
  p.animT = 0;
}

function nearestEnemy(p, world, maxDist) {
  var best = null, bestD = maxDist === undefined ? 1e9 : maxDist;
  var list = world.enemies;
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (!e.alive) continue;
    var d = M.dist(p.x, p.y, e.x, e.y) - e.r;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/* 扇形命中查询：angle 为面向角（世界系），arc 为张角 */
function coneEnemies(p, world, range, arc, cb) {
  var list = world.enemies;
  var half = arc * 0.5;
  var faceAng = Math.atan2(p.face.y, p.face.x);
  var hits = 0;
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (!e.alive) continue;
    var dx = e.x - p.x, dy = e.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > range + e.r) continue;
    if (arc < Math.PI * 1.9) {
      var a = Math.atan2(dy, dx) - faceAng;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      if (Math.abs(a) > half) continue;
    }
    if (cb) cb(e, d, dx, dy);
    hits++;
  }
  return hits;
}

function startSwing(p, world, target) {
  var sw = SWINGS[p.swingStep];
  p.swing = sw;
  p.swingT = 0;
  p.swingHitDone = false;
  p.swingHits = {};
  if (target) {
    var dx = target.x - p.x, dy = target.y - p.y;
    var n = M.norm(dx, dy);
    p.face = n;
    /* 走砍吸附：目标刚出刀尖一点点（0~1.1m）时，出招瞬间向目标突进一小段，
     * 轻点一下也能"够到"亡灵——原作的手感就是砍永远接得上，追击时不用
     * 先走两步再出刀。突进量随距离差走，贴脸时几乎为零，不会推过头。 */
    var gap = M.len(dx, dy) - target.r - sw.range;
    if (gap > 0 && gap < 1.1) {
      var push = (0.3 + gap) * 4.2;
      p.vx = (p.vx || 0) + n.x * push;
      p.vy = (p.vy || 0) + n.y * push;
    }
  }
  setState(p, 'attack');
  world.emit('swing', { x: p.x, y: p.y, face: p.face, step: p.swingStep, range: sw.range, arc: sw.arc });
}

function effSwingRange(p, step) {
  /* 横扫八方祝福：只放大第一段横扫（step 0），回马枪/撩挑保持原样 */
  var r = SWINGS[step].range;
  if (step === 0 && p.sweepMul) r *= p.sweepMul;
  return r;
}

function applySwingDamage(p, world) {
  var sw = p.swing;
  var count = coneEnemies(p, world, effSwingRange(p, p.swingStep), sw.arc, function (e, d, dx, dy) {
    if (p.swingHits[e.id]) return;
    p.swingHits[e.id] = 1;
    var n = M.norm(dx, dy);
    world.damageEnemy(e, sw.dmg, {
      kind: 'swing',
      sourceId: p.id,
      knock: sw.knock,
      heavy: !!sw.heavy,
      dirX: n.x, dirY: n.y,
      energy: TUNE.energyPerHit
    });
  });
  return count;
}

function startCharged(p, world, ratio) {
  p.chargeRatio = ratio;
  p.chargeT = 0;
  p.chargeAnnounced = false;
  p.spinIndex = 0;
  p.spinT = 0;
  p.charging = false;
  p.swingHits = {};
  setState(p, 'charged');
  world.emit('chargedStart', { x: p.x, y: p.y, ratio: ratio });
}

function doSpinHit(p, world) {
  /* 每一圈都是完整的一次连斩，命中的亡灵要重新计入 */
  p.swingHits = {};
  var dmg = CHARGED.dmg * (0.45 + 0.55 * (p.chargeRatio || 1));
  var hitAny = false;
  coneEnemies(p, world, CHARGED.range, Math.PI * 2, function (e, d, dx, dy) {
    if (p.swingHits[e.id]) return;
    p.swingHits[e.id] = 1;
    var n = M.norm(dx, dy);
    world.damageEnemy(e, dmg, {
      kind: 'charged',
      sourceId: p.id,
      knock: CHARGED.knock,
      dirX: n.x, dirY: n.y,
      energy: TUNE.energyPerHit,
      vacuum: CHARGED.vacuum
    });
    hitAny = true;
  });
  /* 旋镗吸附：把没被打到的边缘亡灵轻轻拽过来，手感更连贯 */
  coneEnemies(p, world, CHARGED.range + 1.2, Math.PI * 2, function (e, d, dx, dy) {
    if (e.alive && !e.boss && e.stunT < 0.2) {
      var n = M.norm(dx, dy);
      e.vx = (e.vx || 0) - n.x * CHARGED.vacuum;
      e.vy = (e.vy || 0) - n.y * CHARGED.vacuum;
    }
  });
  world.emit('spin', { x: p.x, y: p.y, index: p.spinIndex, hit: hitAny, range: CHARGED.range });
  return hitAny;
}

function doRoll(p, world, dirX, dirY) {
  if (p.rollCd > 0 || p.dead) return false;
  var n = M.norm(dirX, dirY);
  if (!n.x && !n.y) n = { x: p.face.x, y: p.face.y };
  p.rollDir = n;
  p.face = n;
  p.rollCd = ROLL.cd * (p.rollCdMul || 1);
  p.invulnT = Math.max(p.invulnT, ROLL.invuln);
  p.stats.rolls++;
  setState(p, 'roll');
  world.emit('roll', { x: p.x, y: p.y, dirX: n.x, dirY: n.y });
  return true;
}

function doBlink(p, world, tx, ty) {
  if (p.blinkCd > 0 || p.dead) return false;
  var dx = tx - p.x, dy = ty - p.y;
  var d = M.len(dx, dy);
  if (d < 0.4) {
    var n = M.norm(p.face.x, p.face.y);
    dx = n.x * BLINK.maxDist; dy = n.y * BLINK.maxDist;
  } else if (d > BLINK.maxDist) {
    dx = dx / d * BLINK.maxDist;
    dy = dy / d * BLINK.maxDist;
  }
  var fromX = p.x, fromY = p.y;
  var to = world.arena.nearestWalkable(fromX + dx, fromY + dy, p.r + BLINK.landPad);
  /* 落点可行走不代表路径畅通：只查落点的话，隔着棺材石栏也能瞬过去，
   * 而这两格之间明明是挡死的。沿射线退到最后一个畅通点，撞上就是没穿过去。 */
  var blocked = false;
  if (!world.arena.lineClear(fromX, fromY, to.x, to.y, p.r + 0.12)) {
    blocked = true;
    var landX = fromX, landY = fromY;
    var steps = Math.max(2, Math.ceil(M.dist(fromX, fromY, to.x, to.y) / 0.2));
    for (var s = 1; s <= steps; s++) {
      var tt = s / steps;
      var sx = fromX + (to.x - fromX) * tt, sy = fromY + (to.y - fromY) * tt;
      if (!world.arena.walkable(sx, sy, p.r + 0.12)) break;
      landX = sx; landY = sy;
    }
    to = { x: landX, y: landY };
  }
  p.blinkTrail = { x0: fromX, y0: fromY, x1: to.x, y1: to.y, t: 0 };
  p.x = to.x; p.y = to.y;
  var fd = M.norm(to.x - fromX, to.y - fromY);
  if (fd.x || fd.y) p.face = fd;
  p.blinkCd = BLINK.cd * (p.blinkCdMul || 1);
  p.invulnT = Math.max(p.invulnT, 0.24);
  p.stats.blinks++;
  p.moveTarget = null;
  setState(p, 'blink');

  /* 瞬移路径上的亡灵：小怪当场湮灭，精英重创定身，主将只掉一层皮。
   * 裂空词条（勾玉）放大精英/主将那一档伤害。 */
  var bd = (world.mods && world.mods.blinkDmg) || 1;
  var killed = 0;
  var list = world.enemies;
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (!e.alive) continue;
    var dd = pointSegDist(e.x, e.y, fromX, fromY, to.x, to.y);
    if (dd > e.r + 0.62) continue;
    if (e.boss) {
      world.damageEnemy(e, BLINK.bossDmg * bd, { kind: 'blink', sourceId: p.id, energy: 6, dirX: fd.x, dirY: fd.y });
    } else if (e.elite) {
      world.damageEnemy(e, BLINK.eliteDmg * bd, { kind: 'blink', sourceId: p.id, stun: 1.1, energy: 8, dirX: fd.x, dirY: fd.y });
      killed++;
    } else {
      world.damageEnemy(e, BLINK.mobKill, { kind: 'blink', sourceId: p.id, energy: TUNE.energyPerKill, silent: true });
      world.emit('reap', { x: e.x, y: e.y });
      killed++;
    }
  }
  /* 瞬斩命中就拖慢半拍：这是全游戏最帅的一下，原版也靠这几帧让人读出"穿过去了"。
   * 撞在障碍上则只顿一下，当作扑空的反馈。 */
  if (killed > 0) world.slowMo(0.26, 0.42);
  else if (blocked) world.hitFreeze(0.05);
  world.emit('blink', { x0: fromX, y0: fromY, x1: to.x, y1: to.y, killed: killed, blocked: blocked });
  return true;
}

function doUlt(p, world) {
  if (p.energy < ULT.cost || p.dead) return false;
  p.energy = 0;
  p.invulnT = Math.max(p.invulnT, ULT.invuln);
  p.stats.ults++;
  var ultDmg = ULT.dmg * (p.ultMul || 1);   /* 天威坠祝福乘区 */
  setState(p, 'ult');
  world.emit('ultStart', { x: p.x, y: p.y });
  world.shakeScreen(16, 0.5);
  var hit = 0;
  var list = world.enemies;
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (!e.alive) continue;
    var d = M.dist(p.x, p.y, e.x, e.y);
    if (d > ULT.radius + e.r) continue;
    var n = M.norm(e.x - p.x, e.y - p.y);
    world.damageEnemy(e, ultDmg, {
      kind: 'ult', sourceId: p.id, knock: ULT.knock, dirX: n.x, dirY: n.y,
      stun: ULT.stun, energy: 0, noEnergy: true
    });
    hit++;
  }
  world.emit('ultBoom', { x: p.x, y: p.y, radius: ULT.radius, hit: hit });
  /* 大招是全场的句号：炸完拖慢四成，让那圈人同时飞出去被看见 */
  if (hit > 0) world.slowMo(0.42, 0.38);
  return true;
}

function pointSegDist(px, py, x0, y0, x1, y1) {
  var dx = x1 - x0, dy = y1 - y0;
  var l2 = dx * dx + dy * dy;
  if (l2 < 1e-6) return M.dist(px, py, x0, y0);
  var t = M.clamp(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1);
  return M.dist(px, py, x0 + dx * t, y0 + dy * t);
}

function hurtPlayer(p, world, dmg, srcX, srcY) {
  if (p.dead || p.invulnT > 0) return false;
  p.hp -= dmg;
  p.hitFlash = 0.28;
  p.invulnT = TUNE.hitInvuln;
  world.emit('playerHurt', { dmg: dmg, x: p.x, y: p.y, srcX: srcX, srcY: srcY });
  world.onComboBreak();
  world.shakeScreen(Math.min(14, 5 + dmg * 0.35), 0.3);
  if (srcX !== undefined) {
    var n = M.norm(p.x - srcX, p.y - srcY);
    p.vx = (p.vx || 0) + n.x * 2.4;
    p.vy = (p.vy || 0) + n.y * 2.4;
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.moveTarget = null;
    p.charging = false;
    setState(p, 'dead');
    world.emit('playerDead', { x: p.x, y: p.y });
  }
  return true;
}

/* 主更新：dt 秒 */
function playerTick(p, dt, world) {
  p.animT += dt;
  if (p.atkCd > 0) p.atkCd -= dt;
  if (p.rollCd > 0) p.rollCd -= dt;
  if (p.blinkCd > 0) p.blinkCd -= dt;
  if (p.invulnT > 0) p.invulnT -= dt;
  if (p.hitFlash > 0) p.hitFlash -= dt;
  if (p.chainT > 0) { p.chainT -= dt; if (p.chainT <= 0) p.swingStep = 0; }
  if (p.blinkTrail) {
    p.blinkTrail.t += dt;
    if (p.blinkTrail.t > 0.4) p.blinkTrail = null;
  }
  p.stateT += dt;

  if (p.dead) return;

  /* 蓄力：按住期间原地蓄枪，满格给出一个提示音事件 */
  if (p.charging) {
    p.chargeT += dt * 1000;
    var ratio = M.clamp(p.chargeT / TUNE.chargeMs, 0, 1);
    p.chargeRatio = ratio;
    var chargeTarget = nearestEnemy(p, world, TUNE.scanRange + 1.2);
    if (chargeTarget) p.face = M.norm(chargeTarget.x - p.x, chargeTarget.y - p.y);
    if (ratio >= 1 && !p.chargeAnnounced) {
      p.chargeAnnounced = true;
      world.emit('chargeReady', { x: p.x, y: p.y });
    }
  }

  switch (p.state) {
    case 'attack':
      p.swingT += dt;
      if (!p.swingHitDone && p.swingT >= p.swing.strike) {
        p.swingHitDone = true;
        applySwingDamage(p, world);
      }
      if (p.swingT >= p.swing.dur) {
        p.swingStep = (p.swingStep + 1) % SWINGS.length;
        p.chainT = TUNE.chainWindow + (p.chainAdd || 0);   /* 连斩诀祝福加长连招窗口 */
        p.swingHitDone = false;
        p.atkCd = 0.06;
        setState(p, 'idle');
      }
      break;

    case 'charged':
      p.spinT += dt;
      if (p.spinT >= CHARGED.spinDur) {
        p.spinT = 0;
        doSpinHit(p, world);
        /* 刃风期间无敌——旋镗的定位是"被围住时钻进人堆脱身"，
         * 没有这几帧它就是自杀技，蓄力 620ms 换来的三圈会原地挨满。
         * windInvuln/gap 两个字段以前只是写着没人读：无敌取 windInvuln，
         * 但每圈末尾留 gap 的空档，所以不是无限无敌，卡错点照样掉血。 */
        p.invulnT = Math.max(p.invulnT, Math.min(CHARGED.windInvuln, CHARGED.spinDur - CHARGED.gap));
        p.spinIndex++;
        if (p.spinIndex >= CHARGED.spins) {
          p.swingStep = 0;
          p.chainT = TUNE.chainWindow + (p.chainAdd || 0);
          setState(p, 'idle');
        }
      }
      break;

    case 'roll':
      var md = ROLL.speed * dt;
      p.x += p.rollDir.x * md;
      p.y += p.rollDir.y * md;
      world.arena.resolve(p);
      if (p.stateT >= ROLL.dur) setState(p, 'idle');
      break;

    case 'blink':
      if (p.stateT >= 0.16) setState(p, 'idle');
      break;

    case 'ult':
      if (p.stateT >= ULT.dur) setState(p, 'idle');
      break;

    default:
      break;
  }

  /* 位移与自动出招：idle / move / attack 滑行阶段生效 */
  var free = (p.state === 'idle' || p.state === 'move' || p.state === 'attack');
  if (free && !p.charging) {
    var speedScale = (p.state === 'attack') ? TUNE.afterAttackSlide : 1;
    if (p.moveTarget) {
      var tdx = p.moveTarget.x - p.x, tdy = p.moveTarget.y - p.y;
      var td = Math.sqrt(tdx * tdx + tdy * tdy);
      if (td < 0.16) {
        p.moveTarget = null;
      } else {
        var step = Math.min(td, TUNE.speed * (p.speedMul || 1) * speedScale * dt);
        p.x += tdx / td * step;
        p.y += tdy / td * step;
        if (p.state === 'idle') setState(p, 'move');
        /* 视野里有亡灵时保持对敌朝向，空场移动才转向行进方向 */
        if (!world.hasEnemyNear(p.x, p.y, TUNE.scanRange)) p.face = M.norm(tdx, tdy);
      }
    } else if (p.state === 'move') {
      setState(p, 'idle');
    }
    world.arena.resolve(p);

    /* 沿途自动攻击：索敌半径内有亡灵就转身出镗 */
    if (p.state !== 'attack' && p.atkCd <= 0) {
      var autoTarget = nearestEnemy(p, world, TUNE.scanRange);
      if (autoTarget && M.dist(p.x, p.y, autoTarget.x, autoTarget.y) - autoTarget.r <= effSwingRange(p, p.swingStep)) {
        startSwing(p, world, autoTarget);
      }
    }
  }

  /* 击退速度衰减 */
  if (p.vx || p.vy) {
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    var damp = Math.pow(0.0015, dt);
    p.vx = (p.vx || 0) * damp;
    p.vy = (p.vy || 0) * damp;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
    if (Math.abs(p.vy) < 0.05) p.vy = 0;
    world.arena.resolve(p);
  }
}

module.exports = {
  TUNE: TUNE,
  SWINGS: SWINGS,
  CHARGED: CHARGED,
  ROLL: ROLL,
  BLINK: BLINK,
  ULT: ULT,
  createPlayer: createPlayer,
  playerTick: playerTick,
  hurtPlayer: hurtPlayer,
  doRoll: doRoll,
  doBlink: doBlink,
  doUlt: doUlt,
  startCharged: startCharged,
  coneEnemies: coneEnemies,
  nearestEnemy: nearestEnemy,
  pointSegDist: pointSegDist,
  setState: setState
};
