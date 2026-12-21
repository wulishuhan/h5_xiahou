'use strict';
/* 极限模式：无限波次 + 最高分存档。
 * 波次内容由公式生成，保证每一波都比上一波更凶，且不会因随机数出现断崖式难度。 */

var ARENA = {
  w: 17, h: 13, theme: 'endless',
  obstacles: [
    { x: 5, y: 4, w: 1.4, h: 1.4, tall: 1.2, kind: 'skull' },
    { x: 12, y: 4, w: 1.4, h: 1.4, tall: 1.2, kind: 'skull' },
    { x: 8.5, y: 6.5, w: 2.2, h: 2.2, tall: 1.6, kind: 'altar' },
    { x: 5, y: 9.5, w: 1.4, h: 1.4, tall: 1.2, kind: 'stone' },
    { x: 12, y: 9.5, w: 1.4, h: 1.4, tall: 1.2, kind: 'stone' }
  ],
  gates: [
    { x: 1.6, y: 1.6 }, { x: 15.4, y: 1.6 }, { x: 1.6, y: 11.4 },
    { x: 15.4, y: 11.4 }, { x: 8.5, y: 1.2 }, { x: 8.5, y: 12 }
  ]
};

/* 与故事模式同步放大战场：位置换算，障碍 footprint 保持"格" */
(function scaleArena(a, k) {
  function r1(v) { return Math.round(v * 10) / 10; }
  a.w = r1(a.w * k); a.h = r1(a.h * k);
  for (var i = 0; i < a.obstacles.length; i++) {
    a.obstacles[i].x = r1(a.obstacles[i].x * k);
    a.obstacles[i].y = r1(a.obstacles[i].y * k);
  }
  for (var j = 0; j < a.gates.length; j++) {
    a.gates[j].x = r1(a.gates[j].x * k);
    a.gates[j].y = r1(a.gates[j].y * k);
  }
})(ARENA, 1.75);

var UNLOCK = [
  { wave: 1, type: 'corpse', weight: 5 },
  { wave: 2, type: 'runner', weight: 4 },
  { wave: 4, type: 'thrower', weight: 3 },
  { wave: 6, type: 'wraith', weight: 2.5 },
  { wave: 5, type: 'brute', weight: 2 },
  { wave: 9, type: 'summoner', weight: 1.6 }
];

var KEY = 'xiahou_endless_v1';

function createEndless(storage) {
  var st = { best: 0, bestWave: 0, bestCombo: 0, runs: 0, totalKills: 0 };

  function load() {
    try {
      var raw = storage.get(KEY);
      if (raw && typeof raw === 'object') {
        st.best = raw.best || 0;
        st.bestWave = raw.bestWave || 0;
        st.bestCombo = raw.bestCombo || 0;
        st.runs = raw.runs || 0;
        st.totalKills = raw.totalKills || 0;
      }
    } catch (err) {
      console.error('[UndeadSlayer] endless load error', err);
    }
    return st;
  }

  function save() {
    try { storage.set(KEY, st); } catch (err) { console.error('[UndeadSlayer] endless save error', err); }
  }

  /* 难度缩放：血量线性增长且不封顶，伤害与速度设上限避免瞬间秒杀 */
  function scaleOf(wave) {
    return {
      hp: 1 + (wave - 1) * 0.16,
      dmg: Math.min(2.3, 1 + (wave - 1) * 0.055),
      speed: Math.min(1.3, 1 + (wave - 1) * 0.018)
    };
  }

  function availableTypes(wave) {
    var list = [];
    for (var i = 0; i < UNLOCK.length; i++) {
      if (wave >= UNLOCK[i].wave) list.push(UNLOCK[i]);
    }
    return list;
  }

  /* 生成第 wave 波：返回与故事关卡相同的 spawns 结构 */
  function nextWave(wave, rand) {
    rand = rand || Math.random;
    var pool = availableTypes(wave);
    var budget = Math.min(16, 3 + Math.floor(wave * 1.15));
    var spawns = [];
    var gates = ARENA.gates.length;
    var used = {};
    var remaining = budget;
    var guard = 0;
    while (remaining > 0 && guard < 40) {
      guard++;
      var total = 0;
      for (var i = 0; i < pool.length; i++) total += pool[i].weight;
      var pick = rand() * total;
      var chosen = pool[0];
      for (var j = 0; j < pool.length; j++) {
        pick -= pool[j].weight;
        if (pick <= 0) { chosen = pool[j]; break; }
      }
      var isElite = chosen.type === 'brute' || chosen.type === 'summoner';
      var count = isElite ? Math.min(3, 1 + Math.floor(wave / 7)) : Math.min(remaining, 2 + Math.floor(rand() * 3));
      count = Math.max(1, Math.min(count, remaining));
      var g = Math.floor(rand() * gates);
      if (used[g] && rand() < 0.6) g = (g + 1 + Math.floor(rand() * (gates - 1))) % gates;
      used[g] = true;
      spawns.push({
        type: chosen.type, count: count, gate: g,
        stagger: isElite ? 1.0 : 0.28,
        delay: spawns.length ? 0.9 + rand() * 1.4 : 0,
        warn: isElite ? 1.0 : (chosen.type === 'wraith' ? 0.8 : 0.5)
      });
      remaining -= count;
    }
    /* 每逢 10 波安排一次主将试炼，用缩放后的张角作为阶段考核 */
    if (wave % 10 === 0) {
      spawns.push({ type: wave >= 30 ? 'bossLu' : 'bossZhang', count: 1, gate: Math.floor(gates / 2), delay: 2.2, warn: 2.0, bossScale: 0.42 });
    }
    return {
      label: '第 ' + wave + ' 波',
      spawns: spawns,
      scale: scaleOf(wave)
    };
  }

  function submit(result) {
    st.runs++;
    st.totalKills += (result.kills || 0);
    var improved = false;
    if ((result.score || 0) > st.best) { st.best = result.score; improved = true; }
    if ((result.wave || 0) > st.bestWave) st.bestWave = result.wave;
    if ((result.bestCombo || 0) > st.bestCombo) st.bestCombo = result.bestCombo;
    save();
    return { newBest: improved, best: st.best, bestWave: st.bestWave };
  }

  load();

  return {
    state: st,
    arena: ARENA,
    scaleOf: scaleOf,
    nextWave: nextWave,
    availableTypes: availableTypes,
    submit: submit,
    reset: function () {
      st.best = 0; st.bestWave = 0; st.bestCombo = 0; st.runs = 0; st.totalKills = 0;
      save();
    }
  };
}

module.exports = { createEndless: createEndless, ARENA: ARENA };
