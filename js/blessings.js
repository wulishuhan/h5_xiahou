'use strict';
/* 局内祝福：极限模式的肉鸽构筑层。
 * 每清一波从牌堆里三选一，当局生效、死亡清空——与金币强化商店（永久数值）
 * 完全解耦，两者在战斗内叠乘但互不污染存档。
 *
 * 确定性：pick3 只吃调用方传入的种子随机（g.rand），不碰 Math.random，
 * 与项目"模拟层确定性"铁律一致。稀有度权重随波次漂移：
 * 前几波以普通为主，波次越深稀有/史诗越常见——构筑的爽点留给熬过前期的人。 */

var RAR_NAMES = ['普通', '稀有', '史诗'];
var RAR_COLORS = ['#c9d4cf', '#6fb1e8', '#d8a24a'];

var BLESSINGS = [
  /* ---- 普通：稳收益，谁来都不亏 ---- */
  { id: 'sharp',  name: '锐金咒',   rar: 0, apply: 'dmg',    v: 0.10, desc: '攻击伤害 +10%' },
  { id: 'tough',  name: '铁壁咒',   rar: 0, apply: 'taken',  v: 0.08, desc: '受到伤害 -8%' },
  { id: 'swift',  name: '神行咒',   rar: 0, apply: 'speed',  v: 0.08, desc: '移动速度 +8%' },
  { id: 'earth',  name: '息壤咒',   rar: 0, apply: 'hp',     v: 25,   desc: '生命上限 +25 并回复' },
  /* ---- 稀有：改手感，玩起来有明显的"顺" ---- */
  { id: 'leech',  name: '血饕咒',   rar: 1, apply: 'heal',   v: 3,    desc: '击杀回复 3 血' },
  { id: 'gap',    name: '裂空咒',   rar: 1, apply: 'blink',  v: 0.25, desc: '瞬移冷却 -25%' },
  { id: 'swallow', name: '燕风咒',  rar: 1, apply: 'roll',   v: 0.20, desc: '翻滚冷却 -20%' },
  { id: 'qi',     name: '聚灵咒',   rar: 1, apply: 'energy', v: 0.25, desc: '灵气获取 +25%' },
  /* ---- 史诗：改数值上限，一波一波滚雪球 ---- */
  { id: 'sweep',  name: '横扫八方', rar: 2, apply: 'sweep',  v: 0.35, desc: '横扫范围 +35%' },
  { id: 'titan',  name: '天威坠',   rar: 2, apply: 'ult',    v: 0.40, desc: '大招伤害 +40%' },
  { id: 'chain',  name: '连斩诀',   rar: 2, apply: 'chain',  v: 0.9,  desc: '连击窗口 +0.9 秒' }
];

function rarityWeights(wave) {
  var w = wave || 0;
  return [
    Math.max(20, 62 - w * 3),   /* 普通：随波次走低，下限不消失 */
    18 + w * 1.5,               /* 稀有：稳步上涨 */
    2 + w * 1.6                 /* 史诗：从第 1 波起就有一线机会 */
  ];
}

function rollRarity(rng, wave) {
  var ws = rarityWeights(wave);
  var total = ws[0] + ws[1] + ws[2];
  var r = rng() * total;
  if (r < ws[0]) return 0;
  if (r < ws[0] + ws[1]) return 1;
  return 2;
}

/* 三张不重复的祝福牌。sameRarity 撞满时退到任意剩余牌，
 * 保证任何时候都能凑齐三张可选。 */
function pick3(rng, wave) {
  var picked = [];
  var used = {};
  for (var i = 0; i < 3; i++) {
    var rar = rollRarity(rng, wave);
    var pool = [];
    var j, b;
    for (j = 0; j < BLESSINGS.length; j++) {
      b = BLESSINGS[j];
      if (!used[b.id] && b.rar === rar) pool.push(b);
    }
    if (pool.length === 0) {
      for (j = 0; j < BLESSINGS.length; j++) {
        b = BLESSINGS[j];
        if (!used[b.id]) pool.push(b);
      }
    }
    if (pool.length === 0) break;
    b = pool[Math.floor(rng() * pool.length) % pool.length];
    used[b.id] = 1;
    picked.push(b);
  }
  return picked;
}

/* 战斗内乘区的中性初值：零祝福时所有路径行为与未上线前一致 */
function freshMods() {
  return {
    dmgMul: 1,
    takenMul: 1,
    energyMul: 1,
    healKill: 0
  };
}

exports.BLESSINGS = BLESSINGS;
exports.RAR_NAMES = RAR_NAMES;
exports.RAR_COLORS = RAR_COLORS;
exports.rarityWeights = rarityWeights;
exports.pick3 = pick3;
exports.freshMods = freshMods;
