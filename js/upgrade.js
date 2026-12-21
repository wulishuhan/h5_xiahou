'use strict';
/* 金币强化商店：把"只进不出"的金币变成核心循环。
 * 6 条升级线，每条有上限、费用等比递增；全部确定性数值（不碰随机、不碰墙钟，
 * 与项目"模拟层确定性"铁律一致）。等级存在 game.state.upgrades 里，
 * 随整体存档一起序列化，购币扣款由调用方（game.js）触发 saveProgress。
 *
 * 效果接线（全部在战斗开局/结算点读取，游戏内生效）：
 *   atk    → prepareArena 缓存进 g.mods.dmgScale，g.damageEnemy 统一放大玩家伤害
 *   hp     → prepareArena 创建玩家时加到 maxHp
 *   speed  → p.speedMul，combat.js 移动步长乘
 *   potion → g.mods.potionMul，updatePickups 回复瓶治疗乘
 *   gold   → g.mods.goldMul，斩杀金币结算乘
 *   roll   → p.rollCdMul，combat.js 翻滚 CD 乘（负向：越级越短） */

var UPGRADES = [
  { id: 'atk',    name: '刀锋淬毒', desc: '攻击伤害 +8%/级',  max: 8, base: 60, growth: 1.55 },
  { id: 'hp',     name: '铁骨丹',   desc: '生命上限 +14/级',  max: 8, base: 50, growth: 1.50 },
  { id: 'speed',  name: '疾风靴',   desc: '移动速度 +5%/级',  max: 5, base: 70, growth: 1.60 },
  { id: 'potion', name: '回春符',   desc: '回复瓶效果 +20%/级', max: 5, base: 45, growth: 1.50 },
  { id: 'gold',   name: '聚宝盆',   desc: '金币掉落 +15%/级', max: 5, base: 55, growth: 1.55 },
  { id: 'roll',   name: '燕返诀',   desc: '翻滚冷却 -8%/级',  max: 4, base: 80, growth: 1.60 }
];

var FLAT_HP_PER_LEVEL = 14;

function levelOf(state, id) {
  var up = state && state.upgrades;
  return (up && up[id]) || 0;
}

function costOf(id, lv) {
  for (var i = 0; i < UPGRADES.length; i++) {
    if (UPGRADES[i].id === id) {
      return Math.round(UPGRADES[i].base * Math.pow(UPGRADES[i].growth, lv));
    }
  }
  return 0;
}

function maxLevelOf(id) {
  for (var i = 0; i < UPGRADES.length; i++) {
    if (UPGRADES[i].id === id) return UPGRADES[i].max;
  }
  return 0;
}

/* 由等级表算战斗层需要的乘区。没有强化时全部返回中性值，
 * 保证老存档/零强化路径与未上线前行为完全一致。 */
function playerMods(levels) {
  var lv = levels || {};
  return {
    dmgScale:   1 + 0.08 * (lv.atk || 0),
    bonusHp:    FLAT_HP_PER_LEVEL * (lv.hp || 0),
    speedMul:   1 + 0.05 * (lv.speed || 0),
    potionMul:  1 + 0.20 * (lv.potion || 0),
    goldMul:    1 + 0.15 * (lv.gold || 0),
    rollCdMul:  Math.max(0.60, 1 - 0.08 * (lv.roll || 0))
  };
}

function totalLevels(state) {
  var sum = 0;
  for (var i = 0; i < UPGRADES.length; i++) sum += levelOf(state, UPGRADES[i].id);
  return sum;
}

/* 绑定到 game.state 的商店操作集。state.upgrades 为等级表，
 * 金币直接读写 state.gold；扣款/升级后由调用方 saveProgress。 */
function createUpgrades(state) {
  state.upgrades = state.upgrades || {};

  function canBuy(id) {
    var lv = levelOf(state, id);
    return lv < maxLevelOf(id) && state.gold >= costOf(id, lv);
  }

  function buy(id) {
    if (!canBuy(id)) return false;
    var lv = levelOf(state, id);
    state.gold -= costOf(id, lv);
    state.upgrades[id] = lv + 1;
    return true;
  }

  function mods() {
    return playerMods(state.upgrades);
  }

  function reset() {
    state.upgrades = {};
  }

  return {
    levelOf: levelOf.bind(null, state),
    costOf: function (id) { return costOf(id, levelOf(state, id)); },
    maxLevelOf: maxLevelOf,
    canBuy: canBuy,
    buy: buy,
    mods: mods,
    reset: reset,
    totalLevels: function () { return totalLevels(state); }
  };
}

exports.UPGRADES = UPGRADES;
exports.FLAT_HP_PER_LEVEL = FLAT_HP_PER_LEVEL;
exports.levelOf = levelOf;
exports.costOf = costOf;
exports.maxLevelOf = maxLevelOf;
exports.playerMods = playerMods;
exports.totalLevels = totalLevels;
exports.createUpgrades = createUpgrades;
