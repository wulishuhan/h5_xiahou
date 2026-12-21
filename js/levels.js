'use strict';
/* 故事模式八关：场地几何 + 波次编排 + 引导文案。
 * 关卡只描述"有什么"，具体缩放与出怪节奏由 game.js 的波次管理器执行。
 *
 * 剧情背景：唐末五代十国。主角李存孝，河东晋王麾下飞虎军第十三太保，
 * 使一杆禹王镏金镗；对手是替乱世收尸的「剥骨真人」卢让——他把每一场胜仗
 * 都当成一次收割，用阵亡者的尸身补自己的兵额。八章从晋阳官道走到洛阳城门。
 * 场地尺寸、波次数量、兵种配比都不随文案改动：难度回归必须逐字对齐。 */

function ob(x, y, w, h, tall, kind) {
  return { x: x, y: y, w: w, h: h, tall: tall === undefined ? 1.1 : tall, kind: kind || 'stone' };
}
/* 布景件：through 让 arena.js 的两次碰撞扫描跳过它，只出现在画面里。
 * 场地按 tier 放大 1.85~2.35 倍（2026-12-10 用户反馈地图太小，整体上调约 20%）之后，原稿一关两三件布景铺不满这么大的广场，
 * 开局镜头所及全是空地，看着像下棋的棋盘而不是战场。
 * 这些零碎补的是视觉密度，不进判定、不改出怪路径、不消耗随机数，
 * 难度回归的逐字节结果不受影响——所以低矮（tall 0.4~0.9），踩过去不穿模。 */
function dec(x, y, w, h, tall, kind) {
  var o = ob(x, y, w, h, tall, kind);
  o.through = true;
  return o;
}
function gate(x, y, kind) {
  return { x: x, y: y, kind: kind || 'portal' };
}
function wave(label, spawns) {
  return { label: label, spawns: spawns };
}
function grp(type, count, gateIndex, opt) {
  var s = { type: type, count: count, gate: gateIndex };
  if (opt) {
    if (opt.stagger) s.stagger = opt.stagger;
    if (opt.delay) s.delay = opt.delay;
    if (opt.warn) s.warn = opt.warn;
    if (opt.mark) s.mark = true;
    if (opt.hp) s.hp = opt.hp;
  }
  return s;
}

/* 关卡目标：不写 goal 就是默认的"歼灭全部波次"。
 * 目标只改"怎么算赢"，不改场地尺寸、波次数量和兵种配比——
 * 但会改通关用时，所以所在章的 par 要跟着难度回归重算（3/6/7 章已按 40 次实测挪过）。
 *   survive  { time, quota }       撑到时辰即撤，波次打完继续循环；quota 是三星的斩首线
 *   hold     { at, r, time }       站在圈里累计够久（at 按原稿场地坐标书写、随场地放大；r 是格，不放大）
 *   assassin { markName }          场上带红记的规格一倒就过关，杂兵不必清完
 * 三种目标都自带一条评价细则：到点即胜的章没有"快"可言，第三颗星改看守得稳不稳、砍得多不多。 */

var STORY = [
  /* par 是"满星用时线"（秒），不是剧情时长：数值取会躲预警的机器人（test/levels.js）
   * 的平均通关用时 ×1.25 左右——机器人走位是贴着最优解的，人手玩不出那个效率，
   * 但也不能松到白送。改完关卡波次要重跑一次难度回归，par 跟着挪。 */
  {
    id: 1,
    name: '阴兵借道',
    brief: '乾宁三年的雾是从河底爬上来的。晋阳以南的官道上，一夜没回的巡骑，第二夜自己走了回来，排着队。',
    hint: '点按地面即可移动，靠近亡灵会自动出镗。',
    par: 26,
    tier: 1,
    start: { x: 4, y: 8 },
    arena: {
      w: 14, h: 11, theme: 'road',
      obstacles: [ob(7, 5.5, 1.4, 1.4, 1.3, 'stone')],
      gates: [gate(12.5, 2.5), gate(12.5, 8.5), gate(7, 1.4)]
    },
    waves: [
      wave('残兵', [grp('corpse', 4, 0, { stagger: 0.4 })]),
      wave('续阵', [grp('corpse', 5, 1, { stagger: 0.35 }), grp('corpse', 2, 2, { delay: 1.6 })]),
      wave('合围', [grp('corpse', 6, 0, { stagger: 0.3 }), grp('runner', 2, 2, { delay: 2.2 })])
    ]
  },
  {
    id: 2,
    par: 42,
    name: '白骨露野',
    brief: '白骨露于野，千里无鸡鸣。有人刨开新坟说要收粮，粮没收到，倒把刨坟的人收了进去。',
    hint: '按住不放可蓄力，松手施放旋镗连斩，清场效率远高于普攻。',
    tier: 1,
    start: { x: 3.5, y: 9 },
    arena: {
      w: 15, h: 12, theme: 'field',
      obstacles: [ob(5, 4, 1.2, 1.2, 1.1, 'skull'), ob(10, 4.5, 1.2, 1.2, 1.1, 'skull'), ob(7.5, 8.5, 1.6, 1.1, 0.8, 'coffin')],
      gates: [gate(13.5, 2), gate(13.5, 10), gate(2, 2), gate(7.5, 11)]
    },
    waves: [
      wave('前哨', [grp('corpse', 5, 0, { stagger: 0.35 }), grp('corpse', 3, 2, { delay: 1.2 })]),
      wave('疾奔', [grp('runner', 5, 1, { stagger: 0.3 })]),
      wave('骨海', [grp('corpse', 6, 3, { stagger: 0.28 }), grp('runner', 4, 0, { delay: 2 })]),
      wave('围杀', [grp('runner', 6, 2, { stagger: 0.25 }), grp('corpse', 5, 1, { delay: 1.5 })])
    ]
  },
  {
    id: 3,
    par: 121,
    name: '枯骨回声',
    brief: '太行山道的林子里有人在敲骨为节，节奏整齐得不像活人——因为它们确实不是。要停下这个声音，就得站进它们盯着的那块空地，等着它们来。',
    hint: '本章要死守山口：站进地上的白圈才开始计时，离开就断。双击翻滚可闪避投掷，别为了追残兵跑出圈外。',
    tier: 2,
    goal: { type: 'hold', at: { x: 9, y: 6 }, r: 1.7, time: 22, label: '死守山口' },
    start: { x: 3, y: 6 },
    arena: {
      w: 16, h: 12, theme: 'forest',
      obstacles: [
        ob(6, 3, 1.3, 1.3, 1.6, 'tree'), ob(6, 9, 1.3, 1.3, 1.6, 'tree'),
        ob(11, 6, 1.3, 1.3, 1.6, 'tree'), ob(9, 3.5, 2.2, 1.1, 1.0, 'wall'),
        ob(9, 8.5, 2.2, 1.1, 1.0, 'wall')
      ],
      gates: [gate(14, 2), gate(14, 10), gate(8, 1.2), gate(8, 10.8), gate(2, 1.5)]
    },
    waves: [
      wave('林袭', [grp('corpse', 5, 0, { stagger: 0.3 }), grp('thrower', 2, 2, { delay: 1.4 })]),
      wave('矢雨', [grp('thrower', 4, 1, { stagger: 0.5 }), grp('runner', 4, 3, { delay: 1.8 })]),
      wave('交叉', [grp('thrower', 3, 2), grp('thrower', 3, 4, { delay: 1 }), grp('corpse', 6, 0, { delay: 2 })]),
      wave('根葬', [grp('runner', 6, 3, { stagger: 0.25 }), grp('thrower', 4, 1, { delay: 2.2 }), grp('corpse', 5, 2, { delay: 3.4 })])
    ]
  },
  {
    id: 4,
    par: 32,
    name: '尸将·张浚',
    brief: '他替朝廷收了一辈子尸：每场仗打完点一遍名，把名字刻在木牌上埋进土里。如今他自己的名字也被人刻了上去。',
    hint: '地面出现圆形预警即主将落雷/震地，滑动手势可瞬移拉开距离并斩杀小怪。',
    tier: 2,
    start: { x: 4, y: 10 },
    boss: 'bossZhang',
    arena: {
      w: 15, h: 13, theme: 'temple',
      obstacles: [ob(4, 4, 1.5, 1.5, 2.0, 'pillar'), ob(11, 4, 1.5, 1.5, 2.0, 'pillar'),
        ob(4, 9.5, 1.5, 1.5, 2.0, 'pillar'), ob(11, 9.5, 1.5, 1.5, 2.0, 'pillar')],
      gates: [gate(2, 2), gate(13, 2), gate(7.5, 1.4)]
    },
    waves: [
      wave('开场', [grp('corpse', 3, 0, { stagger: 0.4 }), grp('corpse', 3, 1, { stagger: 0.4, delay: 1.2 })]),
      wave('点将', [grp('bossZhang', 1, 2, { delay: 1.4, warn: 1.5 })])
    ]
  },
  {
    id: 5,
    par: 90,
    name: '幽骑列阵',
    brief: '一支亡于战阵的骑兵在原地反复冲锋。它们的将军仍记得号令，却忘了战争早已结束。',
    hint: '骨卫正面有护甲减免，绕背或用旋镗、瞬移可破。',
    tier: 3,
    start: { x: 3, y: 6 },
    arena: {
      w: 17, h: 12, theme: 'camp',
      obstacles: [ob(8, 2.6, 3.2, 1.0, 0.9, 'wall'), ob(8, 9.4, 3.2, 1.0, 0.9, 'wall'),
        ob(13.5, 6, 1.2, 1.2, 1.2, 'banner')],
      gates: [gate(15.5, 1.6), gate(15.5, 10.4), gate(1.6, 1.6), gate(1.6, 10.4), gate(9, 1.2)]
    },
    waves: [
      wave('列阵', [grp('corpse', 6, 0, { stagger: 0.3 }), grp('brute', 1, 4, { delay: 1.8, warn: 1.2 })]),
      wave('陷阵', [grp('brute', 2, 1, { stagger: 1.2, warn: 1.0 }), grp('runner', 5, 2, { delay: 2 })]),
      wave('折旗', [grp('thrower', 5, 3, { stagger: 0.5 }), grp('brute', 2, 4, { stagger: 1.4, delay: 1.6, warn: 1.0 })]),
      wave('溃围', [grp('runner', 7, 0, { stagger: 0.22 }), grp('brute', 2, 1, { delay: 2.2, warn: 1.0 }), grp('corpse', 6, 3, { delay: 3 }), grp('thrower', 3, 2, { stagger: 0.5, delay: 4.4 }), grp('thrower', 4, 0, { stagger: 0.45, delay: 6.2 })])
    ]
  },
  {
    id: 6,
    par: 50,
    name: '招魂之祭',
    brief: '汴州城外立起一座新坛，上面还有人念名字，一个接一个。念到谁，谁就从土里坐起来。要止住这场祭，只有一件事可做：走到念名字的人面前。',
    hint: '本章只斩一人：头顶红记的大祭使一倒，祭就断了。瞬移穿过它会重创它——杂兵杀不杀得完无所谓。',
    tier: 3,
    goal: { type: 'assassin', label: '斩大祭使', markName: '大祭使' },
    start: { x: 7.5, y: 10.5 },
    arena: {
      w: 15, h: 12, theme: 'altar',
      obstacles: [ob(7.5, 5.5, 2.4, 2.4, 1.5, 'altar'), ob(3, 3, 1.1, 1.1, 1.0, 'stone'), ob(12, 3, 1.1, 1.1, 1.0, 'stone')],
      gates: [gate(1.8, 1.8), gate(13.2, 1.8), gate(1.8, 10.2), gate(13.2, 10.2)]
    },
    waves: [
      wave('引魂', [grp('corpse', 5, 0, { stagger: 0.3 }), grp('wraith', 2, 1, { delay: 1.5, warn: 0.9 })]),
      wave('祭礼', [grp('summoner', 1, 2, { warn: 1.3 }), grp('runner', 4, 3, { delay: 1.6, stagger: 0.3 }), grp('wraith', 2, 1, { delay: 3.2, stagger: 0.6, warn: 0.9 })]),
      wave('双祭', [grp('summoner', 1, 0, { warn: 1.6, mark: true, hp: 2.4 }), grp('summoner', 1, 2, { delay: 1.0, warn: 1.2 }), grp('wraith', 3, 1, { stagger: 0.7, delay: 1.6, warn: 0.9 })]),
      wave('断祭', [grp('brute', 2, 2, { stagger: 1.2, warn: 1.0 }), grp('thrower', 4, 3, { stagger: 0.4, delay: 1.8 }), grp('wraith', 2, 0, { stagger: 0.8, delay: 3.4, warn: 0.9 })]),
      wave('满席', [grp('summoner', 2, 1, { stagger: 1.1, warn: 1.2 }), grp('thrower', 4, 3, { stagger: 0.6, delay: 1.2 }), grp('wraith', 5, 0, { stagger: 0.5, delay: 1.5, warn: 0.9 }), grp('runner', 5, 3, { delay: 2.6 }), grp('brute', 2, 2, { stagger: 1.2, delay: 4.2, warn: 1.0 })])
    ]
  },
  {
    id: 7,
    par: 89,
    name: '万骨坑',
    brief: '自黄巢以来，骨积成丘。存孝这一路踩过许多骨头，这一回，是骨头开始踩他。坑底没有尽头，能做的只有撑到雾散。',
    hint: '本章不求歼灭：撑够时辰即可撤出坑底，灵气满格时滑动即为大招「飞虎裂车」。',
    tier: 4,
    goal: { type: 'survive', time: 66, quota: 70, label: '撑过骨潮' },
    start: { x: 8.5, y: 11 },
    arena: {
      w: 17, h: 13, theme: 'pit',
      obstacles: [ob(5, 4.5, 1.4, 1.4, 1.0, 'skull'), ob(12, 4.5, 1.4, 1.4, 1.0, 'skull'),
        ob(8.5, 2.5, 1.4, 1.4, 1.0, 'skull'), ob(5, 9.5, 1.4, 1.4, 1.0, 'skull'), ob(12, 9.5, 1.4, 1.4, 1.0, 'skull')],
      gates: [gate(1.6, 1.6), gate(15.4, 1.6), gate(1.6, 11.4), gate(15.4, 11.4), gate(8.5, 1.2), gate(8.5, 12)]
    },
    waves: [
      wave('初掘', [grp('corpse', 8, 0, { stagger: 0.25 }), grp('corpse', 6, 1, { stagger: 0.25, delay: 1.5 })]),
      wave('掘进', [grp('runner', 6, 2, { stagger: 0.25 }), grp('thrower', 4, 3, { stagger: 0.4, delay: 1.4 })]),
      wave('骨潮', [grp('corpse', 8, 4, { stagger: 0.22 }), grp('brute', 2, 5, { stagger: 1.2, delay: 1.8, warn: 1.0 })]),
      wave('魂涌', [grp('wraith', 4, 1, { stagger: 0.5, warn: 0.8 }), grp('summoner', 2, 3, { stagger: 1.0, delay: 1.5, warn: 1.1 })]),
      wave('四面', [grp('runner', 5, 0, { stagger: 0.24 }), grp('brute', 2, 1, { stagger: 1.0, delay: 1.6, warn: 1.0 }), grp('thrower', 4, 2, { stagger: 0.35, delay: 2.4 })]),
      wave('坑底', [grp('corpse', 7, 4, { stagger: 0.2 }), grp('wraith', 4, 5, { stagger: 0.6, delay: 2, warn: 0.8 }), grp('summoner', 2, 0, { stagger: 1.1, delay: 2.8, warn: 1.1 })])
    ]
  },
  {
    id: 8,
    par: 63,
    name: '剥骨真人',
    brief: '他把每一场胜仗都当成一次收割。二十年的死人凑够了数，剩下的事只是挑一个还活着的名字，也写进册子里。',
    hint: '真人的挥袂要向外绕、突进要侧移、震地环要跳出环外；瞬移无法斩杀主将。',
    tier: 4,
    start: { x: 4, y: 11 },
    boss: 'bossLu',
    arena: {
      w: 16, h: 13, theme: 'gate',
      obstacles: [ob(3.2, 4.2, 1.4, 1.4, 1.8, 'pillar'), ob(12.8, 4.2, 1.4, 1.4, 1.8, 'pillar'),
        ob(8, 6.5, 2.0, 1.2, 1.0, 'rubble')],
      gates: [gate(1.6, 1.6), gate(14.4, 1.6), gate(8, 1.2), gate(1.6, 11.4), gate(14.4, 11.4)]
    },
    waves: [
      wave('门外', [grp('runner', 5, 0, { stagger: 0.28 }), grp('corpse', 5, 1, { stagger: 0.3, delay: 1.2 })]),
      wave('护军', [grp('brute', 2, 3, { stagger: 1.1, warn: 1.0 }), grp('thrower', 3, 4, { stagger: 0.5, delay: 1.5 })]),
      /* 主将不带兵就不叫最终章：真人本身的手感是"读招—躲—回头砍"，
       * 光他一个人，机器人永远有整场时间从容绕背。招魂使和骨卫压在后段进场，
       * 是把"躲预警"和"清场"这两件事叠到同一个时间窗里——原版的最终战也靠这几只杂兵逼走位。 */
      wave('真人', [grp('bossLu', 1, 2, { delay: 1.6, warn: 2.0 }),
        grp('summoner', 2, 3, { delay: 7.0, stagger: 1.2, warn: 1.3 }),
        grp('brute', 2, 1, { delay: 13.0, stagger: 1.4, warn: 1.1 })])
    ]
  }
];

/* 战场整体放大：作者坐标按原尺寸书写，这里统一换算到大场地。
 * 只缩放位置，障碍footprint仍是"格"，所以石头不会跟着变大。
 * 按 tier 递增：教学章要紧凑好读，后期章才铺成大战场——
 * 一刀切的倍率会让第一章变成六只怪散着走半天也碰不上面的空场。 */
var ARENA_SCALE_BY_TIER = { 1: 1.85, 2: 2.0, 3: 2.15, 4: 2.35 };

function arenaScale(tier) { return ARENA_SCALE_BY_TIER[tier] || 1.85; }

function round1(v) { return Math.round(v * 10) / 10; }

function scaleArena(a, tier) {
  var AS = arenaScale(tier);
  a.w = round1(a.w * AS);
  a.h = round1(a.h * AS);
  for (var i = 0; i < a.obstacles.length; i++) {
    var ob2 = a.obstacles[i];
    ob2.x = round1(ob2.x * AS);
    ob2.y = round1(ob2.y * AS);
  }
  for (var j = 0; j < a.gates.length; j++) {
    a.gates[j].x = round1(a.gates[j].x * AS);
    a.gates[j].y = round1(a.gates[j].y * AS);
  }
  return a;
}

/* 场地按 tier 放大 1.85~2.35 倍（2026-12-10 用户反馈地图太小，整体上调约 20%），机器人多了闪避纵深；
 * 出怪量逐章补压（机器人回归实测校准），BOSS 章要留出可通关的余量。 */
var SWARM_BY_LEVEL = { 1: 1.9, 2: 1.95, 3: 1.8, 4: 1.7, 5: 2.15, 6: 2.05, 7: 2.35, 8: 1.9 };
/* 单章压力系数：以“预警可躲”为主的章节（第5章骨卫阵）光加数量不会造成代价，直接抬伤害与耐久 */
var PRESSURE_BY_LEVEL = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1.3, 6: 1.05, 7: 1, 8: 1 };
var SWARM_BY_TIER = { 1: 1.5, 2: 1.7, 3: 2.05, 4: 2.25 };

function scaleWaves(waves, level, tier) {
  var k = SWARM_BY_LEVEL[level] || SWARM_BY_TIER[tier] || 1.6;
  for (var i = 0; i < waves.length; i++) {
    var sp = waves[i].spawns;
    for (var j = 0; j < sp.length; j++) {
      if (sp[j].count > 1) sp[j].count = Math.max(2, Math.round(sp[j].count * k));
    }
  }
  return waves;
}

/* 每章的布景清单，坐标和 obstacles 一样按原稿场地尺寸书写，一起过 scaleArena。
 * 只用箱体件（碎石/骨头/棺材/石头）：render.js 里 tree 和 banner 的高度是写死的
 * （树 ~2.5 格、旗杆再往上 2.2 格），压 tall 压不下去，摆进来就是一根穿过单位的杆子。
 * 低件最高 0.9，加上 through 不参与碰撞，踩过去是"跨过一堆骨头"而不是穿模。
 * 位置避开出生点、门和已有障碍，让镜头扫过去密度均匀。 */
var DECOR = {
  1: [dec(2.2, 3.0, 1.3, 1.0, 0.5, 'rubble'), dec(10.6, 5.6, 1.2, 1.2, 0.6, 'skull'),
    dec(5.6, 1.9, 1.0, 0.9, 0.45, 'coffin'), dec(9.2, 8.4, 1.1, 0.9, 0.8, 'rubble'),
    dec(3.0, 9.8, 1.1, 1.1, 0.5, 'stone'), dec(12.4, 9.8, 1.2, 1.0, 0.4, 'rubble')],
  2: [dec(2.4, 6.2, 1.2, 1.0, 0.5, 'coffin'), dec(8.2, 1.6, 1.1, 1.1, 0.6, 'skull'),
    dec(12.4, 6.6, 1.3, 1.3, 0.55, 'rubble'), dec(5.8, 10.4, 1.0, 0.9, 0.45, 'stone'),
    dec(10.8, 9.6, 1.0, 1.0, 0.5, 'coffin'), dec(3.6, 3.2, 1.1, 1.0, 0.45, 'rubble')],
  3: [dec(2.8, 3.2, 1.2, 1.2, 0.6, 'rubble'), dec(13.6, 3.6, 1.2, 1.2, 0.55, 'stone'),
    dec(12.8, 10.0, 1.3, 1.1, 0.5, 'skull'), dec(4.4, 10.6, 1.0, 1.0, 0.5, 'coffin'),
    dec(7.4, 6.2, 1.1, 1.1, 0.6, 'stone'), dec(1.9, 8.8, 1.1, 1.0, 0.45, 'skull'),
    dec(14.4, 7.2, 1.1, 0.9, 0.4, 'rubble')],
  4: [dec(7.5, 6.6, 1.3, 1.3, 0.6, 'rubble'), dec(2.2, 6.6, 1.1, 1.1, 0.5, 'stone'),
    dec(13.0, 6.8, 1.1, 1.1, 0.5, 'stone'), dec(7.5, 11.6, 1.5, 1.0, 0.5, 'altar'),
    dec(13.2, 11.4, 1.0, 1.0, 0.55, 'skull'), dec(1.9, 11.6, 1.0, 0.9, 0.5, 'coffin')],
  5: [dec(4.8, 2.0, 1.2, 1.0, 0.5, 'coffin'), dec(4.6, 10.0, 1.2, 1.0, 0.5, 'coffin'),
    dec(11.4, 3.6, 1.3, 1.1, 0.55, 'rubble'), dec(11.8, 8.4, 1.2, 1.2, 0.5, 'skull'),
    dec(15.6, 6.2, 1.1, 1.1, 0.45, 'stone'), dec(1.7, 5.0, 1.0, 1.0, 0.45, 'stone'),
    dec(6.6, 6.0, 1.2, 1.2, 0.6, 'rubble')],
  6: [dec(5.4, 8.2, 1.1, 1.1, 0.5, 'skull'), dec(9.8, 8.4, 1.1, 1.1, 0.5, 'skull'),
    dec(2.6, 6.2, 1.2, 1.0, 0.45, 'coffin'), dec(12.6, 6.4, 1.2, 1.0, 0.45, 'coffin'),
    dec(7.5, 1.8, 1.3, 1.1, 0.55, 'rubble'), dec(4.8, 4.4, 1.0, 1.0, 0.5, 'stone'),
    dec(10.4, 4.6, 1.0, 1.0, 0.5, 'stone')],
  7: [dec(2.6, 6.6, 1.3, 1.3, 0.6, 'rubble'), dec(14.6, 6.4, 1.3, 1.3, 0.6, 'rubble'),
    dec(8.5, 7.0, 1.4, 1.2, 0.5, 'skull'), dec(3.2, 11.2, 1.1, 1.1, 0.55, 'coffin'),
    dec(13.8, 11.4, 1.1, 1.1, 0.55, 'coffin'), dec(6.4, 1.9, 1.0, 1.0, 0.5, 'stone'),
    dec(10.8, 2.0, 1.0, 1.0, 0.5, 'stone')],
  8: [dec(6.2, 3.0, 1.1, 1.1, 0.55, 'stone'), dec(10.0, 2.8, 1.0, 1.0, 0.5, 'skull'),
    dec(2.4, 7.4, 1.2, 1.1, 0.6, 'coffin'), dec(13.8, 7.6, 1.2, 1.1, 0.6, 'coffin'),
    dec(8.2, 10.6, 1.4, 1.2, 0.5, 'rubble'), dec(5.6, 12.4, 1.0, 1.0, 0.45, 'skull'),
    dec(11.4, 12.2, 1.0, 1.0, 0.45, 'stone')]
};

for (var si = 0; si < STORY.length; si++) {
  var dl = DECOR[STORY[si].id];
  if (dl) STORY[si].arena.obstacles = STORY[si].arena.obstacles.concat(dl);
  scaleArena(STORY[si].arena, STORY[si].tier);
  scaleWaves(STORY[si].waves, STORY[si].id, STORY[si].tier);
  STORY[si].start.x = round1(STORY[si].start.x * arenaScale(STORY[si].tier));
  STORY[si].start.y = round1(STORY[si].start.y * arenaScale(STORY[si].tier));
  /* 守点圈的中心和出生点一样是场地坐标，必须跟着放大，否则圈会留在原稿那一小块地上。
   * 半径不跟着放大：它是"格"，和障碍 footprint 同理；镜头只看得见五格多宽，
   * 跟着倍率涨到 3 格的圈会顶出屏幕，玩家反而量不出自己在不在里面。 */
  if (STORY[si].goal && STORY[si].goal.at) {
    var gz = STORY[si].goal;
    gz.at = { x: round1(gz.at.x * arenaScale(STORY[si].tier)), y: round1(gz.at.y * arenaScale(STORY[si].tier)) };
  }
}

/* 亡灵在故事关卡中的强度缩放：随关卡推进，血量与伤害稳步抬升。
 * 场地放大后亡灵要多跑一段路，速度与伤害补偿在这里，而不是靠堆数量。 */
function scaleOf(level, tier) {
  var t = (level - 1) * 0.09;
  var p = PRESSURE_BY_LEVEL[level] || 1;
  return {
    hp: (1 + t + (tier || 0) * 0.04) * p,
    dmg: (1 + t * 0.95) * p,
    speed: Math.min(1.34, 1 + t * 0.26)
  };
}

module.exports = {
  STORY: STORY,
  LEVEL_COUNT: STORY.length,
  scaleOf: scaleOf,
  levelAt: function (index) {
    for (var i = 0; i < STORY.length; i++) if (STORY[i].id === index) return STORY[i];
    return STORY[0];
  }
};
