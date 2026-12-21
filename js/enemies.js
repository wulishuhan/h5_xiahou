'use strict';
/* 亡灵图鉴与 AI。
 * 每种亡灵一个 ai 分支：近战围堵、疾尸突进、掷骨者远程、骨卫重踏（精英）、
 * 招魂者召唤+闪现、怨灵飞行穿透，以及两场多阶段主将（尸将·张浚 / 剥骨真人）。
 * 所有需要预兆的招式统一走 world.spawnAoe，渲染层负责画地面预警。 */

var arenaMod = require('./arena.js');
var M = arenaMod.M;

var TYPES = {
  corpse: {
    label: '腐尸', ai: 'melee', hp: 46, speed: 1.5, dmg: 9, r: 0.44,
    attackRange: 1.05, windup: 0.42, recover: 0.5, score: 12, gold: 2, tint: '#8b9aa8'
  },
  runner: {
    label: '疾尸', ai: 'runner', hp: 34, speed: 3.2, dmg: 11, r: 0.38,
    attackRange: 0.95, windup: 0.22, recover: 0.35, lungeSpeed: 9.5, lungeDur: 0.28, lungeCd: 1.7,
    score: 15, gold: 2, tint: '#7cc2c6'
  },
  thrower: {
    label: '掷骨者', ai: 'ranged', hp: 40, speed: 1.2, dmg: 10, r: 0.42,
    keepDist: 4.4, fireCd: 2.4, windup: 0.5, projSpeed: 6.2, score: 16, gold: 3, tint: '#c9b98a'
  },
  wraith: {
    label: '怨灵', ai: 'flier', hp: 52, speed: 2.3, dmg: 13, r: 0.46,
    attackRange: 0.9, windup: 0.3, recover: 0.6, score: 20, gold: 3, tint: '#8f7fd6'
  },
  brute: {
    label: '骨卫', ai: 'brute', hp: 165, speed: 1.25, dmg: 21, r: 0.62, elite: true,
    armor: 9, knockResist: 0.25, slamRadius: 2.25, slamWarn: 0.75, slamRange: 2.6, recover: 0.7,
    score: 60, gold: 12, tint: '#d9d2bd'
  },
  summoner: {
    label: '招魂者', ai: 'summoner', hp: 125, speed: 1.35, dmg: 12, r: 0.5, elite: true,
    keepDist: 3.6, summonCd: 3.3, summonCount: 2, teleportCd: 3.6, spawnType: 'corpse',
    score: 70, gold: 14, tint: '#6fb6c9'
  },
  bossZhang: {
    label: '尸将·张浚', ai: 'boss', hp: 1420, speed: 1.15, dmg: 24, r: 0.95, boss: true,
    phaseAt: [0.62, 0.3], attacks: ['bolt', 'bolt', 'slam', 'summon', 'storm'],
    atkCd: 1.7, interrupt: 60, score: 400, gold: 120, tint: '#f2c14e', title: '张浚', alias: '唐室旧帅'
  },
  bossLu: {
    /* 预警对齐之后，"会躲预警"的机器人第一次真的能整场躲开真人——
     * 实测胜率从 35% 跳到 85%、余血 77%，最终章成了送分关。
     * 修法不是把预警改回去，而是把代价挪到别处：单下更疼、间隙更短、
     * 门槛抬到只有瞬移（110）和大招（265）截得断，蓄力旋斩（56）截不断。
     * 人手玩家的躲圈效率远低于机器人，这套数值对人是"看得懂才活得下来"。 */
    label: '剥骨真人', ai: 'boss', hp: 1700, speed: 1.78, dmg: 36, r: 1.0, boss: true,
    phaseAt: [0.7, 0.4], attacks: ['sweep', 'slam', 'javelin', 'charge', 'ring', 'fan'],
    atkCd: 1.3, interrupt: 60, score: 800, gold: 220, tint: '#9a6ae8', title: '卢让', alias: '尸道国师'
  }
};

var idSeq = 1;

function createEnemy(type, x, y, scale) {
  var base = TYPES[type];
  if (!base) throw new Error('未知亡灵类型: ' + type);
  scale = scale || { hp: 1, dmg: 1, speed: 1 };
  /* 主将的缩放吃一半：小怪可以越到后期越硬，主若同样翻倍就成了打不动的木桩 */
  var hpK = scale.hp || 1;
  var dmgK = scale.dmg || 1;
  if (base.boss) {
    hpK = 1 + (hpK - 1) * 0.5;
    dmgK = 1 + (dmgK - 1) * 0.5;
  }
  var hp = Math.round(base.hp * hpK);
  /* 动画相位取 id 派生值：模拟里不能出现 Math.random，否则同种子无法复现 */
  var eid = idSeq++;
  return {
    kind: 'enemy',
    id: 'e' + eid,
    type: type,
    name: base.label,
    title: base.title || base.label,
    alias: base.alias || '',
    ai: base.ai,
    x: x, y: y,
    r: base.r,
    /* 立绘比命中框宽得多：挤位用视觉半径，命中与攻击距离仍用 r。
     * 倍数要克制——怪被推得越开，玩家的范围招一次打到的目标越少，难度会跟着涨。 */
    vr: base.vr || base.r * 1.2,
    hp: hp, maxHp: hp,
    speed: (base.speed || 1.5) * (scale.speed || 1),
    dmg: Math.round((base.dmg || 10) * dmgK),
    elite: !!base.elite,
    boss: !!base.boss,
    /* 读条打断门槛（单下伤害）：只有重击够得到，见 game.js damageEnemy。 */
    interrupt: base.interrupt || 0,
    staggerDur: base.staggerDur || 0.85,
    armor: base.armor || 0,
    knockResist: base.knockResist === undefined ? 1 : base.knockResist,
    flying: base.ai === 'flier',
    state: 'spawn',
    stateT: 0,
    animT: (eid % 11) * 0.27,
    atkCd: 0.6,
    lungeCd: 0,
    summonT: base.summonCd ? base.summonCd * 0.6 : 0,
    teleportT: base.teleportCd ? base.teleportCd * 0.5 : 0,
    vx: 0, vy: 0,
    face: { x: 0, y: 1 },
    hitFlash: 0,
    stunT: 0,
    alive: true,
    tint: base.tint,
    score: base.score || 10,
    gold: base.gold || 1,
    phase: 0,
    attackQueue: (base.attacks || []).slice(),
    attackIndex: 0,
    deadT: 0
  };
}

function moveToward(e, tx, ty, speed, dt, world) {
  var dx = tx - e.x, dy = ty - e.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) return 0;
  var step = Math.min(d, speed * dt);
  e.x += dx / d * step;
  e.y += dy / d * step;
  e.face = { x: dx / d, y: dy / d };
  if (e.flying) {
    /* 怨灵无视障碍，只受场地边界约束 */
    var a = world.arena;
    e.x = M.clamp(e.x, a.pad + e.r, a.w - a.pad - e.r);
    e.y = M.clamp(e.y, a.pad + e.r, a.h - a.pad - e.r);
  } else {
    world.arena.resolve(e);
  }
  return step;
}

function beginWindup(e, name) {
  e.state = 'windup';
  e.stateT = 0;
  e.pending = name;
}

function meleeStrike(e, world) {
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y) - e.r - p.r;
  if (d <= (TYPES[e.type].attackRange || 1) * 1.35) {
    world.hurtPlayer(e.dmg, e.x, e.y);
    world.emit('enemyHitLand', { x: p.x, y: p.y, by: e.id });
  }
  e.state = 'recover';
  e.stateT = 0;
}

function updateMelee(e, dt, world) {
  var cfg = TYPES[e.type];
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y) - e.r;
  if (e.state === 'windup') {
    if (e.stateT >= cfg.windup) meleeStrike(e, world);
    return;
  }
  if (e.state === 'recover') {
    if (e.stateT >= cfg.recover) { e.state = 'idle'; e.stateT = 0; }
    return;
  }
  if (d <= cfg.attackRange) {
    if (e.atkCd <= 0) {
      beginWindup(e, 'melee');
      world.emit('enemyWindup', { id: e.id, x: e.x, y: e.y, kind: 'melee' });
    }
    return;
  }
  moveToward(e, p.x, p.y, e.speed, dt, world);
}

function updateRunner(e, dt, world) {
  var cfg = TYPES.runner;
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y) - e.r;
  if (e.state === 'lunge') {
    var step = cfg.lungeSpeed * dt;
    e.x += e.lungeDir.x * step;
    e.y += e.lungeDir.y * step;
    world.arena.resolve(e);
    if (d <= cfg.attackRange + 0.25 && e.lungeHitDone !== e.id) {
      e.lungeHitDone = e.id;
      world.hurtPlayer(e.dmg, e.x, e.y);
    }
    if (e.stateT >= cfg.lungeDur) { e.state = 'recover'; e.stateT = 0; }
    return;
  }
  if (e.state === 'windup') {
    if (e.stateT >= cfg.windup) meleeStrike(e, world);
    return;
  }
  if (e.state === 'recover') {
    if (e.stateT >= cfg.recover) { e.state = 'idle'; e.stateT = 0; }
    return;
  }
  if (d <= cfg.attackRange) {
    if (e.atkCd <= 0) beginWindup(e, 'bite');
    return;
  }
  if (e.lungeCd <= 0 && d < 5.2 && d > 1.3 && world.lineOfSight(e, p)) {
    e.lungeDir = M.norm(p.x - e.x, p.y - e.y);
    e.lungeHitDone = null;
    e.lungeCd = cfg.lungeCd;
    e.state = 'lunge';
    e.stateT = 0;
    world.emit('runnerLunge', { x: e.x, y: e.y, dirX: e.lungeDir.x, dirY: e.lungeDir.y });
    return;
  }
  moveToward(e, p.x, p.y, e.speed, dt, world);
}

function updateRanged(e, dt, world) {
  var cfg = TYPES.thrower;
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y);
  if (e.state === 'windup') {
    var aim = e.aim || M.norm(p.x - e.x, p.y - e.y);
    e.face = aim;
    if (e.stateT >= cfg.windup) {
      world.spawnProjectile({
        x: e.x, y: e.y, dirX: aim.x, dirY: aim.y,
        speed: cfg.projSpeed, dmg: e.dmg, r: 0.22, src: e.id, kind: 'bone'
      });
      world.emit('enemyShoot', { x: e.x, y: e.y });
      e.state = 'recover';
      e.stateT = 0;
      e.atkCd = cfg.fireCd;
    }
    return;
  }
  if (e.state === 'recover') {
    if (e.stateT >= 0.4) { e.state = 'idle'; e.stateT = 0; }
    return;
  }
  /* 保持射程：太近后撤，太远逼近，中间侧向游走 */
  if (d < cfg.keepDist - 0.9) {
    moveToward(e, e.x * 2 - p.x, e.y * 2 - p.y, e.speed, dt, world);
  } else if (d > cfg.keepDist + 1.1) {
    moveToward(e, p.x, p.y, e.speed, dt, world);
  } else {
    var n = M.norm(p.x - e.x, p.y - e.y);
    var strafe = (e.strafeDir || 1);
    moveToward(e, e.x - n.y * strafe * 2, e.y + n.x * strafe * 2, e.speed * 0.8, dt, world);
    if (world.rand() < dt * 0.4) e.strafeDir = -strafe;
  }
  if (e.atkCd <= 0 && d < cfg.keepDist + 2.6 && world.lineOfSight(e, p)) {
    e.aim = M.norm(p.x - e.x, p.y - e.y);
    beginWindup(e, 'throw');
  }
}

function updateFlier(e, dt, world) {
  var cfg = TYPES.wraith;
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y) - e.r;
  if (e.state === 'windup') {
    if (e.stateT >= cfg.windup) {
      if (d <= cfg.attackRange + 0.4) {
        world.hurtPlayer(e.dmg, e.x, e.y);
        world.emit('wraithBurst', { x: e.x, y: e.y });
        /* 怨灵自爆式冲击，撞完即散 */
        e.hp = 0;
        e.alive = false;
        e.state = 'dead';
        world.emit('enemyDead', { e: e, selfDestruct: true });
      } else {
        e.state = 'idle';
        e.stateT = 0;
        e.atkCd = 0.4;
      }
      return;
    }
    moveToward(e, p.x, p.y, e.speed * 0.6, dt, world);
    return;
  }
  if (d <= cfg.attackRange && e.atkCd <= 0) {
    beginWindup(e, 'rush');
    return;
  }
  moveToward(e, p.x, p.y, e.speed, dt, world);
}

function updateBrute(e, dt, world) {
  var cfg = TYPES.brute;
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y);
  if (e.state === 'windup') {
    if (e.stateT >= cfg.slamWarn) {
      world.spawnAoe({
        x: e.markX, y: e.markY, r: cfg.slamRadius, warn: 0, active: 0.34,
        dmg: Math.round(e.dmg * 1.1), kind: 'slam', src: e.id
      });
      world.emit('bruteSlam', { x: e.markX, y: e.markY, r: cfg.slamRadius });
      e.state = 'recover';
      e.stateT = 0;
      e.atkCd = 1.5;
    }
    return;
  }
  if (e.state === 'recover') {
    if (e.stateT >= cfg.recover) { e.state = 'idle'; e.stateT = 0; }
    return;
  }
  if (d <= cfg.slamRange && e.atkCd <= 0) {
    /* 预警圈锁定挥击瞬间的玩家位置，逼玩家走位而不是站桩 */
    e.markX = p.x; e.markY = p.y;
    beginWindup(e, 'slam');
    world.emit('bruteAim', { x: p.x, y: p.y, r: cfg.slamRadius, warn: cfg.slamWarn });
    return;
  }
  moveToward(e, p.x, p.y, e.speed, dt, world);
}

function updateSummoner(e, dt, world) {
  var cfg = TYPES.summoner;
  var p = world.player;
  var d = M.dist(e.x, e.y, p.x, p.y);
  if (e.state === 'cast') {
    if (e.stateT >= 0.55) {
      for (var i = 0; i < cfg.summonCount; i++) {
        var ang = world.rand() * Math.PI * 2;
        var pos = world.arena.nearestWalkable(e.x + Math.cos(ang) * 1.5, e.y + Math.sin(ang) * 1.5, 0.5);
        world.spawnEnemy(cfg.spawnType, pos.x, pos.y, { silent: true });
      }
      world.emit('summon', { x: e.x, y: e.y });
      e.state = 'idle';
      e.stateT = 0;
      e.summonT = cfg.summonCd;
    }
    return;
  }
  /* 被贴身就闪现到场地另一侧，保持召唤节奏 */
  if (d < 2.1 && e.teleportT <= 0) {
    var target = world.arena.randomPoint(world.rand, e.r, p.x, p.y, 5.5);
    world.emit('summonerBlink', { x0: e.x, y0: e.y, x1: target.x, y1: target.y });
    e.x = target.x; e.y = target.y;
    e.teleportT = cfg.teleportCd;
    world.arena.resolve(e);
  }
  if (e.summonT <= 0 && world.enemyCount() < world.spawnCap()) {
    e.state = 'cast';
    e.stateT = 0;
    return;
  }
  if (d < cfg.keepDist - 0.6) moveToward(e, e.x * 2 - p.x, e.y * 2 - p.y, e.speed, dt, world);
  else if (d > cfg.keepDist + 1.4) moveToward(e, p.x, p.y, e.speed, dt, world);
}

/* ---------- 主将 ---------- */

/* 主将招式。
 * 每条分两段：tell 在读条起手就把自己要落下的预警画在地上（warn 与读条等长，
 * 所以预警收口的那一帧就是挨打的那一帧），run 只负责招式落地后的声光。
 * 以前这些招都是 warn: 0 现圈现打——主将举杖半秒，地上什么都看不见，
 * 圈一出现人已经在里面了，"会躲预警"这条核心玩法在主将身上根本不成立。 */
var BOSS_MOVES = {
  /* 尸将·张浚：雷术扇形弹、落雷圈、召唤旧部残兵、范围雷暴 */
  bolt: { warn: 0.55, run: function (e, world, p) {
    var n = world.enemies;
    var fan = e.phase >= 1 ? 7 : 5;
    var base = Math.atan2(p.y - e.y, p.x - e.x);
    for (var i = 0; i < fan; i++) {
      var a = base + (i - (fan - 1) / 2) * 0.24;
      world.spawnProjectile({
        x: e.x, y: e.y, dirX: Math.cos(a), dirY: Math.sin(a),
        speed: 5.4, dmg: Math.round(e.dmg * 0.7), r: 0.3, src: e.id, kind: 'thunder'
      });
    }
    world.emit('bossBolt', { x: e.x, y: e.y, count: fan });
  } },
  slam: { warn: 0.7,
    tell: function (e, world, p) {
      /* 落点用默认红色预警，不用 thunder 的金色：金色在这个项目里是"灵气/可拾取"，
       * 砸人的圈和捡东西的圈撞色，玩家余光里分不出该不该跑。 */
      world.spawnAoe({ x: p.x, y: p.y, r: 2.5, warn: this.warn, active: 0.36, dmg: e.dmg, src: e.id });
    },
    run: function (e, world, p) {
      world.emit('bossSlam', { x: p.x, y: p.y, r: 2.5 });
    } },
  summon: { warn: 0.7, run: function (e, world) {
    var count = e.phase >= 1 ? 5 : 3;
    for (var i = 0; i < count; i++) {
      var ang = (i / count) * Math.PI * 2;
      var pos = world.arena.nearestWalkable(e.x + Math.cos(ang) * 2.4, e.y + Math.sin(ang) * 2.4, 0.5);
      world.spawnEnemy(i % 2 ? 'runner' : 'corpse', pos.x, pos.y, { silent: true });
    }
    world.emit('bossSummon', { x: e.x, y: e.y, count: count });
  } },
  storm: { warn: 0.85,
    tell: function (e, world, p) {
      var bolts = e.phase >= 2 ? 6 : 4;
      /* 雷暴是延迟连环：第一道在读条结束时落，后面每 0.22s 追一道，
       * 所以 warn 要叠在招式自身的读条上，不能从起手就一起算。 */
      for (var i = 0; i < bolts; i++) {
        var t = (i / bolts);
        var pos = world.arena.randomPoint(world.rand, 0.6, p.x, p.y, 1.2 + t * 3);
        world.spawnAoe({
          x: pos.x, y: pos.y, r: 1.7, warn: this.warn + 0.15 + i * 0.22, active: 0.3,
          dmg: Math.round(e.dmg * 0.8), kind: 'thunder', src: e.id
        });
      }
    },
    run: function (e, world, p) {
      world.emit('bossStorm', { x: e.x, y: e.y, count: e.phase >= 2 ? 6 : 4 });
    } },
  /* 剥骨真人：挥袂横扫、震地环、掷骨杖、突进 */
  sweep: { warn: 0.5,
    tell: function (e, world, p) {
      var ang = Math.atan2(p.y - e.y, p.x - e.x);
      world.spawnAoe({ x: e.x, y: e.y, r: 3.8, arc: 1.9, angle: ang, warn: this.warn, active: 0.3, dmg: e.dmg, kind: 'sweep', src: e.id });
    },
    run: function (e, world, p) {
      world.emit('bossSweep', { x: e.x, y: e.y, angle: Math.atan2(p.y - e.y, p.x - e.x), r: 3.8 });
    } },
  ring: { warn: 0.75,
    tell: function (e, world, p) {
      /* 场地放大后环必须跟着涨，否则玩家站着不动就能躲完整个真人 */
      world.spawnAoe({ x: e.x, y: e.y, r0: 0.6, r1: 7.4, warn: this.warn, active: 0.55, dmg: e.dmg, kind: 'ring', src: e.id });
    },
    run: function (e, world, p) {
      world.emit('bossRing', { x: e.x, y: e.y });
    } },
  javelin: { warn: 0.6, run: function (e, world, p) {
    var n = e.phase >= 1 ? 3 : 1;
    for (var i = 0; i < n; i++) {
      var spread = (i - (n - 1) / 2) * 0.18;
      var a = Math.atan2(p.y - e.y, p.x - e.x) + spread;
      world.spawnProjectile({
        x: e.x, y: e.y, dirX: Math.cos(a), dirY: Math.sin(a),
        speed: 8.2, dmg: Math.round(e.dmg * 0.9), r: 0.26, src: e.id, kind: 'javelin', pierce: true
      });
    }
    world.emit('bossJavelin', { x: e.x, y: e.y, count: n });
  } },
  charge: { warn: 0.8,
    tell: function (e, world, p) {
      /* 冲撞的通道用一条零伤害的扇形预警画出来：真正的伤害仍是撞上那一刻算，
       * 这条只是把"往哪儿跑"在地上说清楚。dmg 为 0 时 updateAoes 不会碰玩家。 */
      var dir = M.norm(p.x - e.x, p.y - e.y);
      world.spawnAoe({
        x: e.x, y: e.y, r: 9.5, arc: 0.44, angle: Math.atan2(dir.y, dir.x),
        warn: this.warn, active: 1.15, dmg: 0, kind: 'sweep', src: e.id
      });
    },
    run: function (e, world, p) {
      e.state = 'charging';
      e.stateT = 0;
      e.chargeDir = M.norm(p.x - e.x, p.y - e.y);
      e.chargeHit = false;
      e.tele = null;
      world.emit('bossChargeStart', { x: e.x, y: e.y, dirX: e.chargeDir.x, dirY: e.chargeDir.y });
    } },
  fan: { warn: 0.55, run: function (e, world, p) {
    /* 弹数按整圈撒，场地变大后 12 发的缝隙足够玩家原地穿过去 */
    var total = 16;
    for (var i = 0; i < total; i++) {
      var a = (i / total) * Math.PI * 2;
      world.spawnProjectile({
        x: e.x, y: e.y, dirX: Math.cos(a), dirY: Math.sin(a),
        speed: 5.4, dmg: Math.round(e.dmg * 0.6), r: 0.26, src: e.id, kind: 'qi'
      });
    }
    world.emit('bossFan', { x: e.x, y: e.y });
  } },
  /* 二阶段新招「棺椁」：围着玩家此刻的位置落三口尸气棺，逼他往真人这边移动。
   * 只加在 bossLu 的 phase>=1 轮换里，一阶段看不见这招，学了环还不用分神看圈。 */
  coffin: { warn: 0.7,
    tell: function (e, world, p) {
      for (var i = 0; i < 3; i++) {
        var a = (i / 3) * Math.PI * 2 + 0.5;
        world.spawnAoe({
          x: p.x + Math.cos(a) * 2.9, y: p.y + Math.sin(a) * 2.9, r: 1.9,
          warn: this.warn, active: 0.34, dmg: Math.round(e.dmg * 0.85), src: e.id
        });
      }
    },
    run: function (e, world, p) {
      world.emit('bossCoffin', { x: p.x, y: p.y, count: 3 });
    } }
};

function pickBossAttack(e) {
  var pool = e.attackQueue;
  if (!pool.length) return 'slam';
  var name = pool[e.attackIndex % pool.length];
  e.attackIndex++;
  /* 进入下一阶段后追加更凶的招式 */
  if (e.phase >= 1 && e.type === 'bossLu' && name === 'slam') name = 'ring';
  return name;
}

function updateBoss(e, dt, world) {
  var cfg = TYPES[e.type];
  var p = world.player;
  var ratio = e.hp / e.maxHp;
  var wanted = 0;
  for (var i = 0; i < cfg.phaseAt.length; i++) if (ratio <= cfg.phaseAt[i]) wanted = i + 1;
  if (wanted > e.phase) {
    e.phase = wanted;
    e.atkCd = Math.min(e.atkCd, 0.5);
    /* 棺椁是二阶段才入册的招式：一阶段要玩家专心读挥袂和环，
     * 三圈同时落地的判断留给他学会躲环之后。append 而不是替换，
     * 轮换表变长，主将的手感才不会在换阶段那一瞬变成另一只怪。 */
    if (e.type === 'bossLu' && e.attackQueue.indexOf('coffin') < 0) e.attackQueue.push('coffin');
    world.emit('bossPhase', { x: e.x, y: e.y, phase: e.phase, name: e.name });
    world.shakeScreen(12, 0.5);
  }

  /* 读条被打断：主将硬直一段明确的时间，玩家才有"我截下了这招"的奖励窗口，
   * 而不是只能看着预警原地收圈。门槛在 TYPES.interrupt，普攻够不着。 */
  if (e.state === 'stagger') {
    if (e.stateT >= e.staggerDur) {
      e.state = 'idle';
      e.stateT = 0;
      e.atkCd = Math.max(e.atkCd, cfg.atkCd * 0.5);
    }
    return;
  }

  if (e.state === 'charging') {
    var sp = 13.5 * (1 + e.phase * 0.15);
    e.x += e.chargeDir.x * sp * dt;
    e.y += e.chargeDir.y * sp * dt;
    world.arena.resolve(e);
    var dp = M.dist(e.x, e.y, p.x, p.y) - e.r - p.r;
    if (!e.chargeHit && dp <= 0.7) {
      e.chargeHit = true;
      world.hurtPlayer(Math.round(e.dmg * 1.15), e.x, e.y);
    }
    if (e.stateT >= 1.15 || (e.onWall && e.stateT > 0.25)) {
      e.state = 'recover';
      e.stateT = 0;
      e.atkCd = cfg.atkCd * 0.8;
      world.shakeScreen(10, 0.35);
      world.emit('bossChargeEnd', { x: e.x, y: e.y });
    }
    return;
  }

  if (e.state === 'windup') {
    var move = BOSS_MOVES[e.pending];
    if (e.stateT >= (move ? move.warn : 0.5)) {
      if (move) move.run(e, world, p);
      e.state = 'recover';
      e.stateT = 0;
      e.atkCd = cfg.atkCd * (e.phase >= 1 ? 0.78 : 1);
      e.tele = null;
    }
    return;
  }

  if (e.state === 'recover') {
    if (e.stateT >= 0.6) { e.state = 'idle'; e.stateT = 0; }
    return;
  }

  var d = M.dist(e.x, e.y, p.x, p.y);
  if (e.atkCd <= 0) {
    var name = pickBossAttack(e);
    var mv = BOSS_MOVES[name];
    if (!mv) mv = BOSS_MOVES.slam;
    e.pending = name;
    beginWindup(e, name);
    /* 预警和读条同时起步：tell 负责在地上落下这一招真正会打到的圈，
     * run 只在读条收口那一刻放声光／放弹，不再自己现圈现打。 */
    if (mv.tell) mv.tell(e, world, p);
    e.tele = { kind: name, x: e.x, y: e.y, warn: mv.warn, angle: Math.atan2(p.y - e.y, p.x - e.x) };
    if (name === 'slam' || name === 'storm') e.tele.tx = p.x, e.tele.ty = p.y;
    if (name === 'charge') e.tele = { kind: 'charge', x: e.x, y: e.y, warn: mv.warn, dirX: (p.x - e.x), dirY: (p.y - e.y) };
    world.emit('bossTelegraph', { id: e.id, name: name, x: e.x, y: e.y, warn: mv.warn, angle: e.tele.angle });
    return;
  }
  /* 冷却间隙缓慢压上，保留玩家走位空间 */
  if (d > 2.6) moveToward(e, p.x, p.y, e.speed * (1 + e.phase * 0.18), dt, world);
}

function updateEnemy(e, dt, world) {
  e.animT += dt;
  e.stateT += dt;
  if (e.atkCd > 0) e.atkCd -= dt;
  if (e.lungeCd > 0) e.lungeCd -= dt;
  if (e.summonT > 0) e.summonT -= dt;
  if (e.teleportT > 0) e.teleportT -= dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;

  if (e.state === 'spawn') {
    if (e.stateT >= (e.spawnWarn || 0.55)) {
      e.state = 'idle';
      e.stateT = 0;
      world.emit('materialize', { x: e.x, y: e.y });
    }
    return;
  }

  /* 击退位移始终生效 */
  if (e.vx || e.vy) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    var damp = Math.pow(e.boss ? 0.02 : 0.001, dt);
    e.vx *= damp;
    e.vy *= damp;
    if (Math.abs(e.vx) < 0.05) e.vx = 0;
    if (Math.abs(e.vy) < 0.05) e.vy = 0;
    world.arena.resolve(e);
  }

  if (e.stunT > 0) {
    e.stunT -= dt;
    return;
  }

  if (world.player.dead) {
    if (e.state !== 'idle' && e.state !== 'spawn') { e.state = 'idle'; e.stateT = 0; }
    return;
  }

  switch (e.ai) {
    case 'melee': updateMelee(e, dt, world); break;
    case 'runner': updateRunner(e, dt, world); break;
    case 'ranged': updateRanged(e, dt, world); break;
    case 'flier': updateFlier(e, dt, world); break;
    case 'brute': updateBrute(e, dt, world); break;
    case 'summoner': updateSummoner(e, dt, world); break;
    case 'boss': updateBoss(e, dt, world); break;
    default: break;
  }
}

module.exports = {
  TYPES: TYPES,
  BOSS_MOVES: BOSS_MOVES,
  createEnemy: createEnemy,
  updateEnemy: updateEnemy,
  moveToward: moveToward
};
