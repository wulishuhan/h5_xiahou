'use strict';
/* 难度回归：用一个"会躲预警"的自动驾驶机器人把每一章打一遍。
 * 机器人策略接近熟练玩家：躲圆形/扇形预警、被围时蓄力旋斩、灵气满放大招、
 * 用瞬移切后排；同时保留反应延迟和少量失误，避免把难度测成"零风险"。
 * 约定：机器人自己带一份随机数，绝不消耗 g.rand，否则会改变掉落与出怪序列。 */

var path = require('path');
var GameMod = require(path.join(__dirname, '..', 'js', 'game.js'));
var IsoMod = require(path.join(__dirname, '..', 'js', 'iso.js'));
var CombatMod = require(path.join(__dirname, '..', 'js', 'combat.js'));
var ArenaMod = require(path.join(__dirname, '..', 'js', 'arena.js'));
var LevelsMod = require(path.join(__dirname, '..', 'js', 'levels.js'));
var M = ArenaMod.M;

var DT = 1 / 60;
/* 胜率是 1/TRIALS 的阶梯：6 次时只有 0/17/33/50% 几档，
 * 一场比赛的波动就能翻转整条曲线，测到的更像种子运气而不是难度。
 * 一次完整模拟只要 0.2s，所以默认取 40 次把台阶降到 2.5%。
 * 20 次时最终章和万骨坑的余血差会互相翻越，判定测的是种子运气而不是难度。 */
var TRIALS = parseInt(process.env.TRIALS || '40', 10);
var MAX_T = parseFloat(process.env.MAXT || '210');

function memStorage() {
  var raw = {};
  return {
    get: function (k) { return raw[k]; },
    set: function (k, v) { raw[k] = v; },
    remove: function (k) { delete raw[k]; }
  };
}

/* ---------------- 威胁评估 ---------------- */
function pointSegDist(px, py, x0, y0, x1, y1) {
  return CombatMod.pointSegDist(px, py, x0, y0, x1, y1);
}

function collectThreats(g, p) {
  var out = [];
  var i;
  for (i = 0; i < g.aoes.length; i++) {
    var a = g.aoes[i];
    if (a.t >= a.warn) continue;                 /* 已经落地，躲不掉也不该再躲 */
    var eta = a.warn - a.t;
    if (eta > 1.6) continue;
    /* 零伤害指示件（主将突进的那条通道）自己不打人，但把"往哪儿跑"提前 0.8s 画在地上。
     * 按直线攻击处理：侧向让开就行，别照着扇形那条逻辑往主将怀里绕。 */
    if (!a.dmg) {
      if (a.kind === 'sweep' && a.arc && a.arc < 0.8 && M.dist(p.x, p.y, a.x, a.y) < (a.r || 9)) {
        out.push({ x: a.x, y: a.y, r: 1.6, eta: eta, kind: 'charge',
          dirX: Math.cos(a.angle), dirY: Math.sin(a.angle) });
      }
      continue;
    }
    if (a.kind === 'sweep') {
      var d0 = M.dist(p.x, p.y, a.x, a.y);
      if (d0 > (a.r || 3.4) + 0.6) continue;
      var ang = Math.atan2(p.y - a.y, p.x - a.x);
      var da = Math.abs(((ang - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (da > (a.arc || 1.8) * 0.5 + 0.25) continue;
      out.push({ x: a.x, y: a.y, r: a.r || 3.4, eta: eta, kind: 'sweep', angle: a.angle, arc: a.arc || 1.8 });
    } else if (a.kind === 'ring') {
      var dr = M.dist(p.x, p.y, a.x, a.y);
      var r1 = a.r1 || 6;
      /* 冲击环向外扩散：站在圈内要跑出去，已在环外就别往里凑 */
      out.push({ x: a.x, y: a.y, r: r1, eta: eta, kind: 'ring', inner: dr < r1 * 0.6 });
    } else {
      var d = M.dist(p.x, p.y, a.x, a.y);
      if (d <= (a.r || 1.6) + 0.85) out.push({ x: a.x, y: a.y, r: a.r || 1.6, eta: eta, kind: 'circle' });
    }
  }
  for (i = 0; i < g.projectiles.length; i++) {
    var pr = g.projectiles[i];
    if (!pr.dmg) continue;
    var fut = { x: pr.x + pr.vx * 0.32, y: pr.y + pr.vy * 0.32 };
    var dd = pointSegDist(p.x, p.y, pr.x, pr.y, fut.x, fut.y);
    if (dd < pr.r + 0.75) {
      out.push({ x: pr.x, y: pr.y, r: 1.2, eta: 0.35, kind: 'shot', dirX: pr.vx, dirY: pr.vy });
    }
  }
  /* 主将冲锋 / 突进中的亡灵 */
  for (i = 0; i < g.enemies.length; i++) {
    var e = g.enemies[i];
    if (!e.alive) continue;
    if (e.state === 'charging' && e.chargeDir) {
      var far = { x: e.x + e.chargeDir.x * 7, y: e.y + e.chargeDir.y * 7 };
      if (pointSegDist(p.x, p.y, e.x, e.y, far.x, far.y) < e.r + 1.15) {
        out.push({ x: e.x, y: e.y, r: 1.6, eta: 0.4, kind: 'charge', dirX: e.chargeDir.x, dirY: e.chargeDir.y });
      }
    } else if (e.ai === 'brute' && e.state === 'windup' && e.markX !== undefined) {
      if (M.dist(p.x, p.y, e.markX, e.markY) < 2.6) {
        out.push({ x: e.markX, y: e.markY, r: 2.6, eta: 0.5, kind: 'circle' });
      }
    } else if (e.ai === 'runner' && e.state === 'lunge') {
      if (M.dist(p.x, p.y, e.x, e.y) < 2.0) {
        out.push({ x: e.x, y: e.y, r: 1.5, eta: 0.25, kind: 'lunge', dirX: e.lungeDir.x, dirY: e.lungeDir.y });
      }
    }
  }
  return out;
}

/* 逃生方向：远离威胁的合成向量。近身型威胁（主将挥戟、骨卫重踏）只让半步，
 * 并且优先侧向——真的逃到攻击范围外，就等于自己放弃输出。 */
function escapeDir(g, p, threats) {
  var vx = 0, vy = 0;
  for (var i = 0; i < threats.length; i++) {
    var th = threats[i];
    if (th.kind === 'charge' || th.kind === 'shot' || th.kind === 'lunge') {
      /* 直线攻击：往侧向让，别顺着它跑 */
      var side = { x: -th.dirY, y: th.dirX };
      var d = M.dist(p.x, p.y, th.x, th.y);
      var sgn = ((p.x - th.x) * side.x + (p.y - th.y) * side.y) >= 0 ? 1 : -1;
      vx += side.x * sgn * (2.4 / Math.max(0.8, d));
      vy += side.y * sgn * (2.4 / Math.max(0.8, d));
      vx += (p.x - th.x) / Math.max(0.8, d) * 0.8;
      vy += (p.y - th.y) / Math.max(0.8, d) * 0.8;
      continue;
    }
    if (th.kind === 'sweep') {
      /* 扇形：往扇形背面绕，绕过去正好贴脸 */
      var back = { x: th.x - Math.cos(th.angle) * 1.6, y: th.y - Math.sin(th.angle) * 1.6 };
      vx += (back.x - p.x) * 1.4; vy += (back.y - p.y) * 1.4;
      continue;
    }
    var dd = Math.max(0.5, M.dist(p.x, p.y, th.x, th.y));
    var w = (th.r + 1.6 - dd) / (th.r + 1.6);
    vx += (p.x - th.x) / dd * w * 2.2;
    vy += (p.y - th.y) / dd * w * 2.2;
  }
  var n = M.norm(vx, vy);
  if (!n.x && !n.y) return null;
  return n;
}

/* 威胁是否只能靠拉开距离躲开（震地环 / 大范围落圈） */
function mustLeave(threats) {
  for (var i = 0; i < threats.length; i++) {
    if (threats[i].kind === 'ring') return true;
    if (threats[i].kind === 'circle' && threats[i].r >= 2.4) return true;
  }
  return false;
}

/* ---------------- 机器人 ---------------- */
function botStep(ctx, g) {
  var p = g.player;
  if (!p || p.dead || g.outcome) return;
  var st = ctx;
  st.react -= DT;
  st.held += DT;

  var threats = collectThreats(g, p);
  var nearest = null, nd = 1e9;
  var close = 0;
  for (var i = 0; i < g.enemies.length; i++) {
    var e = g.enemies[i];
    if (!e.alive) continue;
    /* 点杀章：红记那只要优先——玩家为了那一刀会穿过人堆，机器人也得会 */
    var d = M.dist(p.x, p.y, e.x, e.y) - e.r - (e.mark ? 2.4 : 0);
    if (d < nd) { nd = d; nearest = e; }
    if (d < 2.1) close++;
  }
  if (!nearest) {
    p.moveTarget = null;
    return;
  }

  /* 1. 保命：预警 / 逼近的攻击。翻滚有 0.3s 无敌但会打断出镗，
   *    所以只在"来不及走开"时交，且留一点冷却，免得机器人一路翻滚把输出耗光。 */
  if (threats.length && st.react <= 0) {
    st.react = 0.12 + (1 - st.skill) * 0.2;
    var greedy = st.hpFrac() > 0.6 && st.rand() < (1 - st.skill) * 0.5;   /* 血多就贪刀，真人常这么翻车 */
    if (st.rand() > 0.1 + (1 - st.skill) * 0.55 && !greedy) {
      var esc = escapeDir(g, p, threats) || { x: p.face.x, y: p.face.y };
      var leave = mustLeave(threats);
      var urgent = threats[0].eta < 0.45 || M.dist(p.x, p.y, threats[0].x, threats[0].y) < threats[0].r * 0.7;
      if (urgent && p.rollCd <= 0 && st.clock - st.lastRoll > 0.6) {
        st.lastRoll = st.clock;
        CombatMod.doRoll(p, g, esc.x, esc.y);
        st.rolls++;
        if (leave) return;
      } else if (!p.charging) {
        var reach = leave ? 2.6 : 1.4;
        var land = g.arena.nearestWalkable(p.x + esc.x * reach, p.y + esc.y * reach, p.r + 0.1);
        p.moveTarget = { x: land.x, y: land.y };
        st.moves++;
      }
      if (p.charging) { p.charging = false; p.chargeT = 0; }
      if (leave) return;
    }
  }

  /* 1.8 守点章：出了圈先回位。进度断在那里，比少砍两刀贵——
   * 但不许它为了回位送进预警（保命段排在前面已经先手处理掉了威胁）。 */
  if (g.goal && g.goal.type === 'hold' && g.goalT < g.goal.time) {
    var home = g.goal.at;
    if (M.dist(p.x, p.y, home.x, home.y) > g.goal.r * 0.62) {
      var lh = g.arena.nearestWalkable(home.x, home.y, p.r + 0.05);
      p.moveTarget = { x: lh.x, y: lh.y };
      st.homes++;
      return;
    }
  }

  /* 1.5 顺路捡：残血找回复，缺蓝找灵气——真人玩家不会让掉落烂在地上 */
  var wantHeal = p.hp < p.maxHp * 0.8;
  var wantEnergy = p.energy < CombatMod.ULT.cost * 0.7;
  var drop = null, dd2 = 1e9;
  for (var m = 0; m < g.pickups.length; m++) {
    var it = g.pickups[m];
    var need = it.kind === 'heal' ? wantHeal : wantEnergy;
    if (!need) continue;
    var pd = M.dist(p.x, p.y, it.x, it.y);
    if (pd < dd2) { dd2 = pd; drop = it; }
  }
  if (drop && dd2 < 7 && !threats.length) {
    var land2 = g.arena.nearestWalkable(drop.x, drop.y, p.r);
    p.moveTarget = { x: land2.x, y: land2.y };
    st.pickups++;
    return;
  }

  /* 2. 灵气满：主将现身或三只以上扎堆时放大招 */
  if (p.energy >= CombatMod.ULT.cost && st.held > 0.35) {
    var boss = null;
    for (var b = 0; b < g.enemies.length; b++) if (g.enemies[b].boss) boss = g.enemies[b];
    var inRange = boss ? M.dist(p.x, p.y, boss.x, boss.y) < CombatMod.ULT.radius * 0.8 : close >= 3;
    if (inRange) {
      CombatMod.doUlt(p, g);
      st.ults++;
      st.held = 0;
      return;
    }
  }

  /* 3. 被围或单挑主将：蓄力旋斩（长按 0.7s 再松手）。
   *    旋斩 3 圈 ×56 比三段枪更划算，所以缠斗时也敢用。 */
  var bossNear = nearest.boss && nd < CombatMod.CHARGED.range * 0.7;
  if ((close >= 3 || bossNear) && !p.charging && p.state !== 'charged' && st.held > 0.5) {
    p.charging = true;
    p.chargeT = 0;
    p.chargeAnnounced = false;
    p.chargeRatio = 0;
    st.charges++;
    return;
  }
  if (p.charging) {
    if (p.chargeT >= CombatMod.TUNE.chargeMs) {
      p.charging = false;
      CombatMod.startCharged(p, g, M.clamp(p.chargeT / CombatMod.TUNE.chargeMs, 0, 1));
      st.held = 0;
    }
    return;
  }

  /* 4. 距离拉开：瞬移贴上去（对主将也有 110 点，是追刀的主要手段） */
  if (nd > 3.2 && p.blinkCd <= 0 && p.hp > p.maxHp * 0.35 && st.rand() < 0.6) {
    CombatMod.doBlink(p, g, nearest.x, nearest.y);
    st.blinks++;
    return;
  }

  /* 5. 常规：贴脸输出，沿途自动出镗 */
  if (nd > CombatMod.SWINGS[p.swingStep].range * 0.72 || p.state === 'idle') {
    var tx = nearest.x - (p.x - nearest.x) * 0.15;
    var ty = nearest.y - (p.y - nearest.y) * 0.15;
    var l2 = g.arena.nearestWalkable(tx, ty, p.r);
    if (!p.moveTarget || M.dist(p.moveTarget.x, p.moveTarget.y, l2.x, l2.y) > 0.6) {
      p.moveTarget = { x: l2.x, y: l2.y };
    }
  }
}

function runTrial(levelIndex, seed, mode, probe) {
  var g = GameMod.createGame(memStorage(), { seed: seed, viewW: 375, viewH: 667 });
  var iso = IsoMod.createIso({ viewW: 375, viewH: 667 });
  g.setView(iso, { viewW: 375, viewH: 667, safeTop: 24, safeBottom: 20, capsuleBottom: 76 });
  if (mode === 'endless') g.startEndless();
  else g.startStory(levelIndex);

  /* 每个种子配一个"手速"：完全理性的最优解测不出真实难度，
   * 玩家水平有上下浮动，胜率曲线才有意义。 */
  var botRng = M.rng(seed * 977 + 13);
  var st = {
    rand: botRng,
    skill: 0.5 + botRng() * 0.48,
    react: 0, held: 0, clock: 0, lastRoll: -9,
    rolls: 0, blinks: 0, ults: 0, charges: 0, moves: 0, pickups: 0, homes: 0,
    dmgBy: {}, hitBy: {}, dealt: 0, hpCurve: [], byKind: {}, bossDmg: 0,
    game: g,
    hpFrac: function () { return g.player ? g.player.hp / g.player.maxHp : 0; }
  };
  /* PROBE=关号 时挂上掉血来源统计，用来定位到底是哪类亡灵在杀人 */
  if (probe) {
    var rawHurt = g.hurtPlayer;
    g.hurtPlayer = function (dmg, sx, sy) {
      var before = g.player ? g.player.hp : 0;
      var r = rawHurt(dmg, sx, sy);
      if (r && g.player) {
        var k = nearestKind(g, sx, sy);
        var got = before - g.player.hp;
        st.dmgBy[k] = (st.dmgBy[k] || 0) + got;
        st.hitBy[k] = (st.hitBy[k] || 0) + 1;
      }
      return r;
    };
    var rawDmg = g.damageEnemy;
    g.damageEnemy = function (e, dmg, opt) {
      var applied = rawDmg(e, dmg, opt);
      st.dealt += applied || 0;
      st.hitCount = (st.hitCount || 0) + 1;
      st.maxHit = Math.max(st.maxHit || 0, applied || 0);
      var kk = (opt && opt.kind) || 'swing';
      st.byKind[kk] = (st.byKind[kk] || 0) + (applied || 0);
      if (e && e.boss) st.bossDmg += applied || 0;
      return applied;
    };
  }
  var t = 0;
  while (!g.outcome && t < MAX_T) {
    botStep(st, g);
    /* 清波弹出的祝福三选一：测试 AI 不会点牌，代它随机选一张，
     * 否则模拟冻结在选牌场上，极限模式永远撑不到下一波 */
    if (g.blessPick) g.activate('bless:' + Math.floor(g.rand() * 3) % 3);
    g.tick(DT);
    g.consumeFx();
    st.clock += DT;
    t += DT;
    if (probe && st.hpCurve.length < Math.floor(t)) {
      st.hpCurve.push(g.player ? Math.round(g.player.hp / g.player.maxHp * 100) : 0);
    }
  }
  var p = g.player;
  return {
    win: g.outcome === 'win',
    timeout: !g.outcome,
    hp: p ? p.hp / p.maxHp : 0,
    time: t,
    kills: g.kills,
    combo: g.bestCombo,
    score: g.score,
    wave: g.waveIndex + 1,
    inFrac: g.time > 0 ? g.goalInT / g.time : 0,
    rolls: st.rolls, blinks: st.blinks, ults: st.ults, charges: st.charges,
    dmgBy: st.dmgBy, hitBy: st.hitBy, dealt: st.dealt, hpCurve: st.hpCurve, seed: seed,
    byKind: st.byKind, hits: st.hitCount, maxHit: st.maxHit,
    bossLeft: (function () {
      for (var i = 0; i < g.enemies.length; i++) {
        if (g.enemies[i].boss && g.enemies[i].alive) return Math.round(g.enemies[i].hp) + '/' + Math.round(g.enemies[i].maxHp);
      }
      return '已击杀';
    })()
  };
}

function nearestKind(g, sx, sy) {
  if (sx === undefined) return '未知';
  var best = null, bd = 1e9;
  for (var i = 0; i < g.enemies.length; i++) {
    var e = g.enemies[i];
    var d = M.dist(sx, sy, e.x, e.y) - e.r;
    if (d < bd) { bd = d; best = e; }
  }
  return best ? (best.boss ? 'BOSS:' + best.type : best.type) : '未知';
}

/* ---------------- 探针模式：PROBE=关号 node test/levels.js ---------------- */
if (process.env.PROBE) {
  var plv = parseInt(process.env.PROBE, 10);
  console.log('== 第 ' + plv + ' 章 掉血来源拆解 ==');
  for (var ps = 0; ps < 3; ps++) {
    var pr = runTrial(plv, 1000 + plv * 31 + ps * 7, null, true);
    console.log('\n--- 种子 ' + pr.seed + '：' + (pr.win ? '通关' : (pr.timeout ? '超时' : '阵亡')) +
      '  用时 ' + pr.time.toFixed(1) + 's  余血 ' + (pr.hp * 100).toFixed(0) + '%  波次 ' + pr.wave +
      '  圈内占比 ' + (pr.inFrac * 100).toFixed(0) + '%');
    Object.keys(pr.dmgBy).sort(function (a, b) { return pr.dmgBy[b] - pr.dmgBy[a]; }).forEach(function (k) {
      console.log('    ' + pad(k, 16) + pad(String(pr.dmgBy[k]), 7) + pr.hitBy[k] + ' 次');
    });
    console.log('    输出 ' + pr.dealt.toFixed(0) + '/' + pr.hits + ' 次  单次最高 ' + pr.maxHit +
      '  击杀 ' + pr.kills + '  连击 ' + pr.combo + '  翻滚 ' + pr.rolls + '  瞬移 ' + pr.blinks +
      '  大招 ' + pr.ults + '  蓄力 ' + pr.charges + '  主将余血 ' + pr.bossLeft);
    var kinds = Object.keys(pr.byKind);
    kinds.sort(function (a, b) { return pr.byKind[b] - pr.byKind[a]; });
    var parts = [];
    for (var ki = 0; ki < kinds.length; ki++) parts.push(kinds[ki] + ' ' + Math.round(pr.byKind[kinds[ki]]));
    console.log('    伤害构成: ' + parts.join(' | '));
    console.log('    血量%: ' + pr.hpCurve.join(' '));
  }
  process.exit(0);
}

function pct(n) { return Math.round(n * 100) + '%'; }
function avg(arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return arr.length ? s / arr.length : 0; }

console.log('== 剧情章节难度回归（会躲预警的机器人，' + TRIALS + ' 次/关）==\n');
console.log('章  名称              胜率   均余血  均用时  均连击  均斩首  大招/次');
console.log('----------------------------------------------------------------');

var rows = [];
for (var lv = 1; lv <= LevelsMod.LEVEL_COUNT; lv++) {
  var res = [];
  for (var s = 0; s < TRIALS; s++) res.push(runTrial(lv, 1000 + lv * 31 + s * 7));
  var info = LevelsMod.levelAt(lv);
  var winRate = res.filter(function (r) { return r.win; }).length / res.length;
  var row = {
    lv: lv, name: info.name, winRate: winRate,
    hp: avg(res.map(function (r) { return r.hp; })),
    time: avg(res.map(function (r) { return r.time; })),
    combo: avg(res.map(function (r) { return r.combo; })),
    kills: avg(res.map(function (r) { return r.kills; })),
    ults: avg(res.map(function (r) { return r.ults; })),
    timeout: res.filter(function (r) { return r.timeout; }).length
  };
  rows.push(row);
  console.log(
    pad(row.lv + '', 3) + pad(row.name, 18) + pad(pct(row.winRate), 7) +
    pad(pct(row.hp), 8) + pad(row.time.toFixed(1) + 's', 8) +
    pad(row.combo.toFixed(1), 8) + pad(row.kills.toFixed(1), 8) + pad(row.ults.toFixed(2), 8) +
    (row.timeout ? '（' + row.timeout + ' 次超时）' : '')
  );
}

function pad(str, n) {
  var s = String(str);
  var w = 0;
  for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 2 : 1;
  var out = s;
  while (w < n) { out += ' '; w++; }
  return out;
}

/* -------- 断言 -------- */
var problems = [];
function expect(cond, msg) { if (!cond) problems.push(msg); }

var early = rows.slice(0, 4), late = rows.slice(4);
early.forEach(function (r) {
  /* 前四章是教学：容错要高。第一章是纯教学，允许无伤；从第二章起要开始见血 */
  expect(r.winRate >= 0.8, '第 ' + r.lv + ' 章「' + r.name + '」机器人胜率过低 (' + pct(r.winRate) + ')，前四章是教学内容');
  if (r.lv > 1) {
    expect(r.winRate < 1 || r.hp < 0.92, '第 ' + r.lv + ' 章「' + r.name + '」完全没有代价 (' + pct(r.winRate) + ' / 余血 ' + pct(r.hp) + ')');
  }
});
late.forEach(function (r) {
  expect(r.winRate >= 0.34, '第 ' + r.lv + ' 章「' + r.name + '」几乎不可通关 (' + pct(r.winRate) + ')');
  /* 全胜本身不算问题，代价要有：要么偶尔阵亡，要么被打掉三成血 */
  expect(r.winRate < 1 || r.hp < 0.75, '第 ' + r.lv + ' 章「' + r.name + '」赢得太轻松 (' + pct(r.winRate) + ' / 余血 ' + pct(r.hp) + ')');
});
expect(rows[7].winRate <= rows[6].winRate + 0.17, '最终章的通过率不应高于万骨坑');
expect(rows[7].hp < rows[6].hp, '最终章应当比万骨坑更凶，而不是更松');
expect(rows[0].time < rows[6].time, '章节时长应当随推进变长，而不是第 1 章最磨');

/* -------- 极限模式 -------- */
console.log('\n== 极限模式（240s 上限）==');
var endlessRows = [];
for (var es = 0; es < 3; es++) {
  var r2 = runTrial(1, 5000 + es * 17, 'endless');
  endlessRows.push(r2);
  console.log('  种子 ' + (5000 + es * 17) + '：撑到第 ' + r2.wave + ' 波，斩首 ' + r2.kills +
    '，最高连击 ' + r2.combo + '，得分 ' + r2.score + '，' + (r2.win ? '通关' : (r2.timeout ? '未死（超时截断）' : '阵亡')));
}
expect(avg(endlessRows.map(function (x) { return x.wave; })) >= 4, '极限模式撑不到第 4 波，前期压力太大');

console.log('');
if (problems.length) {
  console.log('✗ 难度曲线问题:');
  problems.forEach(function (x) { console.log('  - ' + x); });
  process.exit(1);
}
console.log('✓ 难度曲线通过：前四章可学，后四章有压力，BOSS 需要真打');
