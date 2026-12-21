'use strict';
/* 勾玉：对齐原作的装身具体系——击杀精英/主将概率掉落，随机词条、随机稀有度，
 * 战前背包里点选三枚上阵，词条在战斗开局折进与商店强化同一个乘区组。
 *
 * 与商店强化的关系：商店是"花了钱就稳定成长"，勾玉是"打出来什么用什么"
 * 的战利品层；两层的数值在 prepareArena 叠进同一个 mods，战斗内不再区分。
 * 背包上限 12 枚，满了再捡自动分解成金币——掉落永远有反馈，只是形态变了。 */

var M = require('./arena.js').M;

var RAR_NAMES = ['一勾', '二勾', '三勾'];
var RAR_COLORS = ['#b8c4bc', '#6fb1e8', '#d8a24a'];
var BAG_CAP = 12;
var WORN_CAP = 3;

/* 词条池：全部挂到现有战斗乘区上，不新增模拟路径 */
var AFFIXES = [
  { k: 'dmg',      name: '锐锋', desc: '攻击伤害',   per: 5,  fmt: '+{v}%' },
  { k: 'hp',       name: '坚甲', desc: '生命上限',   per: 20, fmt: '+{v}' },
  { k: 'speed',    name: '神行', desc: '移动速度',   per: 3,  fmt: '+{v}%' },
  { k: 'potion',   name: '回春', desc: '回复效果',   per: 10, fmt: '+{v}%' },
  { k: 'gold',     name: '饕金', desc: '金币掉落',   per: 10, fmt: '+{v}%' },
  { k: 'rollCd',   name: '燕返', desc: '翻滚冷却',   per: 4,  fmt: '-{v}%' },
  { k: 'blinkDmg', name: '裂空', desc: '瞬移斩杀',   per: 8,  fmt: '+{v}%' }
];

/* 生成一枚勾玉：星级 1~3（星级越高词条越多、数值越满），
 * 词条从池子里不重复抽取。rng 必须是调用方注入的种子随机。 */
function roll(rng) {
  var r = rng();
  var rar = r < 0.6 ? 0 : (r < 0.9 ? 1 : 2);
  var n = rar + 1;
  var pool = AFFIXES.slice();
  var affixes = [];
  for (var i = 0; i < n; i++) {
    var idx = Math.floor(rng() * pool.length) % pool.length;
    var a = pool.splice(idx, 1)[0];
    /* 星级越大词条越接近满值：v = per × 星 × (0.85~1.0 抖动) */
    var v = Math.round(a.per * (rar + 1) * (0.85 + rng() * 0.15));
    affixes.push({ k: a.k, v: v });
  }
  return { rar: rar, affixes: affixes };
}

function affixName(k) {
  for (var i = 0; i < AFFIXES.length; i++) {
    if (AFFIXES[i].k === k) return AFFIXES[i];
  }
  return null;
}

/* 词条的可读文本：'锐锋 +8%' */
function affixText(a) {
  var def = affixName(a.k);
  if (!def) return '';
  return def.name + ' ' + def.fmt.replace('{v}', a.v);
}

/* 上阵勾玉折成战斗乘区增量：全部中性起步，没装备就零作用 */
function wornMods(wornList) {
  var m = {
    dmg: 0, hp: 0, speed: 0, potion: 0, gold: 0, rollCd: 0, blinkDmg: 0
  };
  var list = wornList || [];
  for (var i = 0; i < list.length; i++) {
    var mg = list[i];
    if (!mg) continue;
    for (var j = 0; j < mg.affixes.length; j++) {
      var a = mg.affixes[j];
      if (m[a.k] !== undefined) m[a.k] += a.v;
    }
  }
  return m;
}

/* 绑定到 state.magatama 的操作集：背包 / 上阵 / 分解 */
function createCollection(state) {
  var bag = state.magatama = state.magatama || { seq: 0, bag: [], worn: [] };
  bag.bag = bag.bag || [];
  bag.worn = bag.worn || [];

  function nextUid() {
    bag.seq = (bag.seq || 0) + 1;
    return bag.seq;
  }

  /* 战斗里捡起一枚：背包有空位直接进包，满了折金币（返回金币数，0 表示入包） */
  function acquire(rng) {
    var gem = roll(rng);
    gem.uid = nextUid();
    if (bag.bag.length >= BAG_CAP) {
      var salv = salvageValue(gem);
      return { gem: null, gold: salv };
    }
    bag.bag.push(gem);
    /* 新勾玉若还有上阵空位自动上阵：拾取即变强，不用打完再去翻包 */
    if (bag.worn.length < WORN_CAP) bag.worn.push(gem.uid);
    return { gem: gem, gold: 0 };
  }

  function salvageValue(gem) {
    /* 一星 30 文起步，词条每个再加 20 文，三星满词条 130 文 */
    return 30 + gem.rar * 20 + gem.affixes.length * 20;
  }

  function salvage(uid) {
    for (var i = 0; i < bag.bag.length; i++) {
      if (bag.bag[i].uid === uid) {
        var gem = bag.bag[i];
        bag.bag.splice(i, 1);
        var w = bag.worn.indexOf(uid);
        if (w >= 0) bag.worn.splice(w, 1);
        return salvageValue(gem);
      }
    }
    return 0;
  }

  /* 点选切换：上阵 ↔ 背包。上阵满员时点背包格 = 与最早上阵的那枚换防 */
  function toggle(uid) {
    var w = bag.worn.indexOf(uid);
    if (w >= 0) {
      bag.worn.splice(w, 1);
      return true;
    }
    if (bag.worn.length >= WORN_CAP) bag.worn.shift();
    bag.worn.push(uid);
    return true;
  }

  function wornGems() {
    var out = [];
    for (var i = 0; i < bag.worn.length; i++) {
      for (var j = 0; j < bag.bag.length; j++) {
        if (bag.bag[j].uid === bag.worn[i]) { out.push(bag.bag[j]); break; }
      }
    }
    return out;
  }

  return {
    acquire: acquire,
    salvage: salvage,
    salvageValue: salvageValue,
    toggle: toggle,
    wornGems: wornGems,
    wornMods: function () { return wornMods(wornGems()); }
  };
}

exports.RAR_NAMES = RAR_NAMES;
exports.RAR_COLORS = RAR_COLORS;
exports.BAG_CAP = BAG_CAP;
exports.WORN_CAP = WORN_CAP;
exports.AFFIXES = AFFIXES;
exports.roll = roll;
exports.affixName = affixName;
exports.affixText = affixText;
exports.wornMods = wornMods;
exports.createCollection = createCollection;
void M;
