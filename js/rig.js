'use strict';
/* 纸片骨架（cutout rig）：一张 8 槽位零件图集 + 体型档位 + 姿态函数。
 *
 * 零件来自 .tmp_shots/pack.html 的 packRig()：AI 拆解图 → 连通域切片 →
 * 按固定槽位塞进 384x576 图集。槽位尺寸与锚点两边共用，改一边要改另一边。
 *
 * 约定：
 * - 局部坐标原点在脚底，+x 是面朝方向，向上为负 y（画布本来就是 y 向下）。
 * - 角度一律"前摆为正"：手臂往前甩是正数。上锚件（四肢、披风、武器）用 -a 转，
 *   下锚件（躯干、头）用 +a 转，两个方向的"往前"才一致。
 * - 图集里 240 像素等于一个身高，所以零件在屏幕上的大小 = 槽位像素 * H / 240。
 * - 体型走 PROFILES：tall 是写实八头身（8 种亡灵），chibi 是三头身 Q 版（主角）。
 *   关节高度按各自图集实际切出的零件尺寸反推，不是解剖理想值。
 * - 三头身另配一张 8 方向头板块图集（packHeads()，和零件图集同构）：
 *   头太大，横向压扁会把脸投歪，所以头按朝向取画好的那一张、不参与投影。
 */

var CELL_W = 96, CELL_H = 288, REF = 240;

/* 槽位：图集里的位置 + 关节锚点（槽内像素坐标） */
var SLOTS = [
  { col: 0, row: 0, ax: 48, ay: 250 },  /* head  颈 */
  { col: 1, row: 0, ax: 48, ay: 246 },  /* torso 腰 */
  { col: 2, row: 0, ax: 48, ay: 40 },   /* armB  肩 */
  { col: 3, row: 0, ax: 48, ay: 40 },   /* armF  肩 */
  { col: 0, row: 1, ax: 48, ay: 40 },   /* legB  胯 */
  { col: 1, row: 1, ax: 48, ay: 40 },   /* legF  胯 */
  { col: 2, row: 1, ax: 48, ay: 176 },  /* weapon 握点 */
  { col: 3, row: 1, ax: 48, ay: 36 }    /* cape  肩 */
];
var HEAD = 0, TORSO = 1, ARMB = 2, ARMF = 3, LEGB = 4, LEGF = 5, WEAP = 6, CAPE = 7;

/* 关节在身高里的位置（占 H 的比例，从脚底往上量）。
 * 前后肢分开一点横向偏移，纸片人才有层次，不会叠成一条竖线。
 * 这些数不能凭解剖理想值填：切片出来零件实际多长，关节就得挂多高，
 * 否则腿够不着地、头浮在天上。chibi 一档是 packRig() 实测反推的——
 * 腿 84 → 胯在 0.35，躯干 103 从胯往上挂、包围盒顶到 0.604。
 * 颈点 0.546 不是躯干顶：头板块的锚点是**画的底边**，而下巴下面还压着 13 px 的
 * 护喉，把锚点摆到躯干顶上等于让护喉悬在领口上方 13 px，整颗头飘起来。
 * 压到 0.546 才是下巴落在领口、护喉咬进毛领里。肩点 0.522 再低一档，
 * 零件包围盒上沿是两侧肩甲，颈点压在肩甲顶上同样等于把下巴顶到空中。
 * 肩点横向偏移不能超过甲片在转身后的实际轮廓：躯干拧 0.5 弧度时肩点自己
 * 就横移了三十几像素，再把挂点推到 0.2 身高外，胳膊成了飘在体侧的断肢。
 * 0.145/0.13 是"肩甲藏在躯干里、小臂甩得出轮廓"的那一档。
 * poseScale：三头身撑不起写实的躯干幅度。躯干一拧 0.66，肩点滑出轮廓、
 * 胯部甲片错位，Q 版看着像散架。力度靠整体前倾和四肢走位表达，
 * 所以只收躯干/头/重心这一组会带动别人关节的角度。
 * 改体型要同时改 .tmp_shots/pack.html 的 RIG_SIZE / RIG_FRAC。 */
var PROFILES = {
  tall: {
    hip: 0.46, sh: 0.775, neck: 0.785, armLen: 80 / REF,
    armFX: 0.1, armBX: -0.055, legFX: 0.038, legBX: -0.032,
    capeX: -0.06, turnMin: 0.52, restWeap: 0, poseScale: 1
  },
  chibi: {
    hip: 0.35, sh: 0.522, neck: 0.546, armLen: 74 / REF,
    armFX: 0.145, armBX: -0.13, legFX: 0.065, legBX: -0.06,
    capeX: -0.1, turnMin: 0.58, restWeap: -1.2, poseScale: 0.72
  }
};

var DRAW_ORDER = [CAPE, LEGB, ARMB, TORSO, LEGF, HEAD, ARMF, WEAP];
/* 背对镜头时披风必须压在胸甲上面，否则看到的是一具挂着腰带扣的背影。
 * 没有方向头板块时还得让披风盖过那张只会朝前画的脸——AI 只画了一张正脸，
 * 不遮就是一具面朝远方却盯着你的纸片人；有板块时后脑勺本来就没有脸，
 * 披风老老实实压在背上、头压在披风上面就行。 */
var BACK_ORDER = [LEGB, ARMB, TORSO, LEGF, HEAD, CAPE, ARMF, WEAP];
var BACK_PLATE_ORDER = [LEGB, ARMB, TORSO, LEGF, CAPE, HEAD, ARMF, WEAP];

function bones() {
  return {
    torso: 0, head: 0, armB: 0, armF: 0, legB: 0, legF: 0, weapon: 0, cape: 0,
    hipX: 0, hipY: 0, lean: 0, crouch: 0, orbit: 0, pivot: 0
  };
}

function lerp(a, b, k) { return a + (b - a) * k; }
function ease(k) { return k * k * (3 - 2 * k); }
function swing(k, amp) { return Math.sin(k * Math.PI) * amp; }

/* ---------- 姿态 ---------- */
/* 待机：呼吸带动躯干和武器，四肢轻微反向摆动 */
function poseIdle(b, t) {
  var s = Math.sin(t * 1.9);
  b.torso = 0.022 * s + 0.03;
  b.head = -0.03 * s;
  b.armB = 0.06 * s;
  b.armF = -0.05 * s;
  b.weapon = 0.75 + 0.06 * s;
  b.cape = 0.05 * s;
  b.hipY = 0.006 * s;
  return b;
}

/* 主将招式打完之后不能直接切 poseRecover：那个姿势的起点是扑击的收尾角
 * （手臂在前、重心在前），而举杖收在头顶、横扫收在身侧，两者之间会硬跳一帧。
 * 让招式自己把姿势收回待机：p 超过 1 之后就是收势段，逐骨混回 idle。 */
var BOSS_STATES = {
  bossRaise: 1, bossThrust: 1, bossStomp: 1, bossSweep: 1, bossCock: 1, bossCharge: 1, bossStagger: 1
};
function settleToIdle(b, p, t) {
  if (p <= 1) return b;
  var q = ease(Math.min(1, (p - 1) / 0.6));
  var rest = bones();
  poseIdle(rest, t || 0);
  for (var k in rest) b[k] = lerp(b[k], rest[k], q);
  return b;
}

/* 行走：腿反相、臂反相、躯干前倾，披风拖在身后 */
function poseWalk(b, t, cadence) {
  var p = t * cadence * Math.PI * 2;
  var sw = Math.sin(p);
  b.legF = 0.44 * sw;
  b.legB = -0.44 * sw;
  b.armF = -0.26 * sw;
  b.armB = 0.30 * sw;
  b.weapon = 0.72 + 0.10 * sw;
  b.torso = 0.075 + 0.02 * Math.sin(p * 2);
  b.head = -0.03;
  b.hipY = 0.016 * Math.abs(Math.sin(p)) - 0.008;
  b.cape = -0.14 - 0.1 * sw;
  return b;
}

/* 起手：往后蓄，落点在 p=1 */
function poseWindup(b, p, amp) {
  var k = ease(p) * (amp === undefined ? 1 : amp);
  b.armF = -1.35 * k;
  b.armB = -0.5 * k;
  b.weapon = -0.95 * k;
  b.torso = -0.3 * k + 0.03;
  b.head = 0.16 * k;
  b.legB = -0.22 * k;
  b.legF = 0.16 * k;
  b.hipY = -0.02 * k;
  b.cape = -0.3 * k;
  return b;
}

/* 扑击：从后摆甩到前伸，重心前移 */
function poseLunge(b, p, amp) {
  var k = ease(Math.min(1, p * 1.7)) * (amp === undefined ? 1 : amp);
  b.armF = lerp(-1.35, 1.15, k);
  b.armB = lerp(-0.5, 0.55, k);
  b.weapon = lerp(-0.95, 0.5, k);
  b.torso = lerp(-0.3, 0.42, k);
  b.head = lerp(0.16, -0.12, k);
  b.legB = lerp(-0.22, -0.5, k);
  b.legF = lerp(0.16, 0.52, k);
  b.hipX = 0.06 * k;
  b.cape = lerp(-0.3, 0.24, k);
  return b;
}

/* 收势：从扑击末端弹回待机，带一点过冲 */
function poseRecover(b, p) {
  var k = 1 - ease(p);
  b.armF = 1.15 * k;
  b.armB = 0.55 * k;
  b.weapon = 0.5 * k - 0.1;
  b.torso = 0.42 * k + 0.03;
  b.legB = -0.5 * k;
  b.legF = 0.52 * k;
  b.hipX = 0.06 * k;
  b.cape = 0.24 * k;
  return b;
}

/* 施法：双臂举到头顶，披风和袍角被气托起来 */
function poseCast(b, p) {
  var k = Math.sin(ease(p) * Math.PI);
  b.armF = -1.9 * k;
  b.armB = -1.6 * k;
  b.weapon = -1.5 * k - 0.1;
  b.torso = -0.14 * k + 0.03;
  b.head = -0.2 * k;
  b.hipY = 0.03 * k;
  b.cape = -0.55 * k;
  b.legB = -0.1 * k;
  b.legF = 0.12 * k;
  return b;
}

/* 出土：从蹲伏里站起来 */
function poseSpawn(b, p) {
  var k = 1 - ease(p);
  b.crouch = 0.42 * k;
  b.hipY = -0.16 * k;
  b.torso = 0.5 * k;
  b.head = 0.4 * k;
  b.armF = -0.5 * k;
  b.armB = -0.4 * k;
  b.legB = 0.5 * k;
  b.legF = 0.55 * k;
  b.weapon = -0.4 * k;
  return b;
}

/* 倒地：绕脚底往后翻，越到后面越贴地。
 * 躯干几乎不跟着转——领口是挂在躯干上的，躯干一拧甲片就离开颈点，
 * 头成了掉在旁边的一张脸。后翻的幅度全给 lean，头单独软下去就够了。 */
function poseDead(b, p) {
  var k = ease(Math.min(1, p * 1.5));
  b.lean = -1.35 * k;
  b.hipY = -0.1 * k;
  b.torso = 0.12 * k;
  b.head = 0.34 * k;
  b.armF = -1.0 * k;
  b.armB = -0.8 * k;
  b.legF = 0.5 * k;
  b.legB = 0.3 * k;
  b.weapon = -0.7 * k;
  b.cape = 0.5 * k;
  return b;
}

/* 主将之死：脱力下跪 + 魂魄离体，甲胄在原地塌下去。
 * 杂兵是一帧就散的对象，倒下只等于"少了一个"；主将是整章的对手，
 * 身子得留在场上把这段演完，否则攒了八章的那一下斩杀没有分量。
 * 全程不动 lean：lean 是绕脚底的整体旋转，一到大角度躯干就拧过去，
 * 领口挂不住头，头成了掉在旁边的一张脸（poseDead 的注释里踩过同一个坑），
 * 腿还会朝天甩——那是布娃娃故障，不是人死了。
 * 塌下去的量分给 crouch + hipY：胯的站姿高度 0.46H，跪到底约 0.22H，
 * 所以 crouch 0.34（压 0.17H）加 hipY -0.08（压 0.08H）就到地面了，再多陷进砖里。
 * 兵器一路压到身前地面（0.75 → 1.5），像脱手拄不住。 */
function poseBossDie(b, p) {
  var k = ease(p);
  b.torso = 0.42 * k + 0.03;
  b.head = 0.55 * k;
  b.armF = lerp(-0.05, 0.5, k);
  b.armB = lerp(0.06, 0.4, k);
  b.weapon = lerp(0.75, 1.5, k);
  b.crouch = 0.34 * k;
  b.hipY = -0.08 * k;
  b.hipX = 0.05 * k;
  b.legF = 0.55 * k;
  b.legB = 0.3 * k;
  b.cape = 0.7 * k;
  /* 最后两成是"咽气"的余势：塌到底之后再往前沉一点点，
   * 不然整段是一条匀速曲线，看着像降落的电梯而不是断了气。 */
  if (p > 0.8) {
    var s = ease((p - 0.8) / 0.2);
    b.torso += 0.1 * s; b.head += 0.14 * s; b.cape += 0.16 * s;
    b.hipY -= 0.02 * s;
  }
  return b;
}

/* 重踏：先蓄到头顶，再连人带武器砸下去 */
function poseSlam(b, p) {
  if (p < 0.6) {
    var k = ease(p / 0.6);
    poseCharge(b, k);
    b.armF = lerp(b.armF, -2.3, k * 0.8);
    b.armB = lerp(b.armB, -1.8, k * 0.8);
    b.weapon = lerp(b.weapon, -2.0, k * 0.8);
    b.hipY = 0.08 * k;
  } else {
    var q = ease((p - 0.6) / 0.4);
    b.armF = lerp(-2.3, 0.5, q);
    b.armB = lerp(-1.8, 0.35, q);
    b.weapon = lerp(-2.0, 0.9, q);
    b.torso = lerp(-0.26, 0.62, q) + 0.03;
    b.head = lerp(0.2, -0.24, q);
    b.hipY = lerp(0.08, -0.14, q);
    b.legB = lerp(-0.34, -0.55, q);
    b.legF = lerp(0.3, 0.6, q);
    b.cape = lerp(-0.34, 0.5, q);
  }
  return b;
}

/* 飘浮：腿往后拖，身体上下浮，不迈腿 */
function poseFloat(b, t) {
  var s = Math.sin(t * 2.6);
  b.legB = -0.34 + 0.1 * s;
  b.legF = -0.2 + 0.12 * s;
  b.armB = 0.3 + 0.14 * s;
  b.armF = -0.34 - 0.1 * s;
  b.weapon = -0.5 + 0.2 * s;
  b.torso = 0.05;
  b.head = -0.06;
  b.hipY = 0.02 * s;
  b.cape = -0.4 + 0.16 * s;
  return b;
}

/* ---------- 李存孝 ---------- */
/* 三段镗按 combat.js 的 SWINGS 名字演，不是随便三个挥砍：
 * 0 横扫（大弧、平走）、1 回马枪（拧身回刺、枪尾先走）、2 撩挑（沉到脚背再挑过头顶）。
 * 三段的区别主要在躯干转向和武器的起落高度，只看手臂是看不出台词的。 */
function poseSwing(b, step, p) {
  var k = ease(Math.min(1, p * 1.35));
  if (step === 0) {
    /* 横扫：腰先反拧把枪甩到身后，再顺着拧回来的整平弧扫出去 */
    b.torso = lerp(-0.62, 0.46, k);
    b.armF = lerp(-1.15, 0.95, k);
    b.armB = lerp(-0.7, 0.35, k);
    b.weapon = lerp(-1.45, 1.6, k);
    b.head = lerp(0.2, -0.12, k);
    b.hipX = lerp(-0.03, 0.08, k);
    b.legB = -0.46 * k;
    b.legF = 0.44 * k;
    b.cape = lerp(-0.24, 0.5, k);
  } else if (step === 1) {
    /* 回马枪：身子朝反方向拧过去，头回看，枪从肩后直线捅出去——
     * 这一式的看点是"背对着你刺"，躯干不拧就只是又一次挥砍。 */
    b.torso = lerp(0.5, -0.66, k);
    b.armF = lerp(1.05, -0.5, k);
    b.armB = lerp(0.2, -1.0, k);
    b.weapon = lerp(0.55, -1.72, k);
    b.head = lerp(-0.16, 0.34, k);
    b.hipX = lerp(0.06, -0.07, k);
    b.legB = lerp(0.3, -0.2, k);
    b.legF = lerp(-0.3, 0.24, k);
    b.cape = lerp(0.42, -0.2, k);
  } else {
    /* 撩挑：起手枪头压到后脚背，腰先折下去，再整条弧线挑过头顶，
     * 收尾人是仰的、枪在头顶上方——和前两式的平走、直刺完全不同。 */
    b.torso = lerp(0.66, -0.5, k);
    b.crouch = 0.2 * (1 - k);
    b.armF = lerp(-1.5, 1.35, k);
    b.armB = lerp(-0.9, 0.6, k);
    b.weapon = lerp(1.95, -2.3, k);
    b.head = lerp(0.3, -0.26, k);
    b.hipX = lerp(-0.05, 0.1, k);
    b.legB = lerp(0.42, -0.55, k);
    b.legF = lerp(-0.5, 0.6, k);
    b.cape = lerp(0.15, -0.62, k);
  }
  return b;
}

/* 旋斩：武器绕躯干中心公转（orbit），手臂只是扶着，纸片人横向压窄由调用方做 */
function poseSpin(b, ang) {
  b.orbit = ang;
  b.armF = Math.sin(ang) * 0.9 - 0.2;
  b.armB = -Math.sin(ang) * 0.7;
  b.weapon = 0;
  b.torso = 0.06 + Math.sin(ang) * 0.05;
  b.hipY = 0.02 + Math.abs(Math.sin(ang)) * 0.02;
  b.legF = 0.22;
  b.legB = -0.26;
  b.cape = Math.sin(ang) * 0.3 - 0.1;
  return b;
}

/* 蓄力：压低、枪头拖到身后 */
function poseCharge(b, r) {
  b.crouch = 0.16 * r;
  b.hipY = -0.05 * r;
  b.torso = -0.26 * r + 0.03;
  b.head = 0.2 * r;
  b.armF = -1.5 * r;
  b.armB = -0.7 * r;
  b.weapon = -1.15 * r;
  b.legB = -0.34 * r;
  b.legF = 0.3 * r;
  b.cape = -0.34 * r;
  return b;
}

/* ---------- 主将招式 ---------- */
/* 主将的预警比普通亡灵长一倍，姿态必须撑满整段时间，否则玩家在预警圈里
 * 看到的是一具"抬了一下手"就定住的人——招式区别全丢在脸上了。
 * 四个姿势各管一类：举杖（引雷/召魂）、戳刺（掷骨/扇弹）、跺地（震地环/落雷）、
 * 横扫（挥袂）。玩家靠剪影就能判断这一下是砸下来还是扫过来。 */

/* 举杖引雷：双臂和杖一路抬到头顶，躯干后仰、脚下站开。
 * 用单调上升的 ease，不用 poseCast 那种 sin 拱形——拱形会在预警中段就放下来，
 * 主将的杖要一直举到落雷那一刻才收。 */
function poseBossRaise(b, p) {
  var k = ease(p);
  var tr = Math.sin(p * 26) * 0.022 * k;   /* 蓄满前的颤抖，越到后面越明显 */
  b.armF = -2.5 * k + tr;
  b.armB = -2.15 * k;
  b.weapon = lerp(0.75, -2.3, k) + tr;
  b.torso = -0.24 * k + 0.03;
  b.head = -0.24 * k;
  b.hipY = 0.055 * k;
  b.cape = -0.8 * k;
  b.legB = -0.2 * k;
  b.legF = 0.22 * k;
  return b;
}

/* 掷骨杖/扇形弹：先压后抡，杖尖转向玩家，前腿跨出去 */
function poseBossThrust(b, p) {
  var k = ease(Math.min(1, p * 1.25));
  b.armF = lerp(-0.35, -1.55, k);
  b.armB = lerp(0.1, -1.15, k);
  b.weapon = lerp(0.75, -0.62, k);
  b.torso = lerp(0.03, -0.16, k);
  b.head = 0.1 * k;
  b.legB = -0.44 * k;
  b.legF = 0.4 * k;
  b.hipX = 0.05 * k;
  b.hipY = -0.02 * k;
  b.cape = -0.45 * k;
  return b;
}

/* 震地/落雷圈：举到最高，再单腿跺下去，落地那一下躯干前压、膝盖吃弯 */
function poseBossStomp(b, p) {
  if (p < 0.62) {
    var k = ease(p / 0.62);
    b.armF = -1.9 * k;
    b.armB = -1.5 * k;
    b.weapon = lerp(0.75, -1.75, k);
    b.torso = -0.28 * k + 0.03;
    b.head = -0.18 * k;
    b.legB = -0.72 * k;
    b.hipY = 0.07 * k;
    b.cape = -0.55 * k;
  } else {
    var q = ease((p - 0.62) / 0.38);
    b.armF = lerp(-1.9, 0.85, q);
    b.armB = lerp(-1.5, 0.6, q);
    b.weapon = lerp(-1.75, 1.15, q);
    b.torso = lerp(-0.28, 0.55, q) + 0.03;
    b.head = lerp(-0.18, -0.3, q);
    b.legB = lerp(-0.72, 0.1, q);
    b.legF = 0.2 * q;
    b.hipY = lerp(0.07, -0.09, q);
    b.crouch = 0.12 * q;
    b.cape = lerp(-0.55, 0.35, q);
  }
  return b;
}

/* 挥袂横扫：宽袖从身后抡到身前，躯干跟着拧、披风反向甩。
 * 纸片人没法真的绕竖轴转，所以"拧"靠手臂和躯干的面内转角凑，
 * 不用 pivot——那是翻滚的旋转中心偏移，不是朝向。 */
function poseBossSweep(b, p) {
  var k = ease(p);
  b.armF = lerp(-1.25, 1.6, k);
  b.armB = lerp(-0.55, 1.05, k);
  b.weapon = lerp(-1.35, 1.45, k);
  b.torso = lerp(-0.22, 0.34, k) + 0.03;
  b.head = lerp(0.24, -0.22, k);
  b.lean = lerp(-0.1, 0.16, k);
  b.hipX = lerp(-0.04, 0.08, k);
  b.cape = lerp(-0.6, 0.75, k);
  b.legB = -0.3 * (1 - k) + 0.12 * k;
  b.legF = 0.18 * k;
  return b;
}

/* 突进：身子压向前方、兵器拖在身后，腿高频倒换。
 * 之前 charging 直接复用骨卫的 poseSlam，看着像主将一边冲锋一边举双手。 */
function poseBossCharge(b, t) {
  b.torso = 0.55;
  b.head = -0.3;
  b.armF = -1.3;
  b.armB = -0.9;
  b.weapon = -1.5;
  b.lean = 0.3;
  b.crouch = 0.2;
  b.hipX = 0.1;
  b.cape = 0.9;
  var s = Math.sin((t || 0) * 30);
  b.legF = 0.6 * s;
  b.legB = -0.6 * s;
  b.hipY = -0.03 + Math.abs(s) * 0.03;
  return b;
}

/* 读条被打断：势已经抬到一半，被这一下硬卸掉——上身往后趔、兵器歪向外侧压到地面，
 * 全身带一层衰减的抖。只画"僵住"和卡顿分不出来，抖完还要 settleToIdle 接回站姿。 */
function poseBossStagger(b, p, t) {
  var k = ease(Math.min(1, p * 2.2));
  var sh = Math.sin((t || 0) * 34) * 0.075 * (1 - p);
  b.torso = lerp(0.03, -0.34, k) + sh;
  b.head = 0.22 * k - sh * 1.4;
  b.armF = lerp(-0.05, -1.05, k) + sh;
  b.armB = lerp(0.06, 0.72, k);
  b.weapon = lerp(0.75, 1.32, k) + sh * 1.6;
  b.hipX = -0.07 * k;
  b.hipY = -0.05 * k;
  b.crouch = 0.16 * k;
  b.legB = -0.3 * k;
  b.legF = 0.34 * k;
  b.cape = 0.5 * k - sh;
  return b;
}

/* 翻滚：缩成甲球绕胯滚。整团收得住的前提是"每一件都往重心靠"：
 * 躯干只弯一点点——躯干一拧领口就横移，三头身的头又大，翻到半圈头会掉在球外；
 * 颈口的缝隙交给低头盖住，下巴埋进胸口比拧腰稳得多。
 * 手臂往前搭但角度要小：手臂是一根直杆，手只能在肩周围一圈 0.31 身高上走，
 * 摆到 0.95 弧度手就甩到轮廓外，看着像球上伸出来的三根触角。小角度垂在胯前才是抱紧。
 * 膝盖照旧抬到胸口，披风贴在背上（它一翻起来就是一把红刷子），兵器斜抱在身前。 */
function poseRoll(b, p) {
  b.lean = p * Math.PI * 2;
  b.pivot = 0.4;
  b.crouch = 0.34;
  b.torso = 0.3;
  b.head = 0.62;
  b.armF = 0.34;
  b.armB = 0.22;
  b.legF = 2.1;
  b.legB = 1.85;
  b.weapon = 0.42;
  b.cape = 0.1;
  return b;
}

/* 瞬移：身体绷成一条线，枪尖朝前 */
function poseBlink(b, p) {
  var k = 1 - p;
  b.torso = 0.5 * k;
  b.head = -0.1;
  b.armF = 1.35 * k;
  b.armB = -1.0 * k;
  b.weapon = 1.2 * k;
  b.legF = 0.7 * k;
  b.legB = -0.75 * k;
  b.hipY = 0.03 * k;
  b.cape = 0.85 * k;
  return b;
}

/* 大招：举过头顶再劈下去 */
function poseUlt(b, p) {
  if (p < 0.45) {
    var k = ease(p / 0.45);
    b.armF = lerp(0, -2.5, k);
    b.armB = lerp(0, -1.9, k);
    b.weapon = lerp(0, -2.3, k);
    b.torso = lerp(0.03, -0.5, k);
    b.head = 0.25 * k;
    b.hipY = 0.06 * k;
    b.cape = -0.5 * k;
  } else {
    var q = ease((p - 0.45) / 0.55);
    b.armF = lerp(-2.5, 1.15, q);
    b.armB = lerp(-1.9, 0.3, q);
    b.weapon = lerp(-2.3, 0.9, q);
    b.torso = lerp(-0.5, 0.6, q);
    b.head = lerp(0.25, -0.2, q);
    b.hipY = lerp(0.06, -0.08, q);
    b.legB = -0.5 * q;
    b.legF = 0.55 * q;
    b.cape = lerp(-0.5, 0.6, q);
  }
  return b;
}

/* 受击：往后一顿，0.12 秒衰减 */
function poseHurt(b, k) {
  b.torso -= 0.3 * k;
  b.head -= 0.25 * k;
  b.armF -= 0.4 * k;
  b.armB -= 0.3 * k;
  b.weapon -= 0.35 * k;
  b.hipX -= 0.03 * k;
  b.cape -= 0.3 * k;
  return b;
}

/* ---------- 起停 / 架势 / 处决 ----------
 * 这四个是给"连贯"补的洞。骨架原本只有招式，没有招式的对岸：
 * 走路是从零直接跳到满步频，收招是从最后一刀的角度瞬间切回呼吸待机，
 * 斩首之后手上没有任何后续。玩家说的"一顿一顿"，一顿的就是这些边界。
 * 三段都带 relax 尾巴，让姿态自己交还给下一个状态，补间层只负责抹平。 */

/* 起跑：后腿蹬直、前膝提起、身子先倒下去，枪还在身后没跟上 */
function poseBurst(b, p) {
  var k = ease(Math.min(1, p * 1.5));
  var relax = 1 - ease(Math.max(0, (p - 0.6) / 0.4));
  b.lean = 0.18 * k * relax;
  b.torso = 0.3 * k * relax + 0.03;
  b.head = -0.1 * k;
  b.armF = -0.55 * k * relax;
  b.armB = 0.72 * k * relax;
  b.weapon = -0.5 * k;
  b.legB = -0.72 * k * relax;
  b.legF = 0.62 * k * relax;
  b.hipX = 0.04 * k * relax;
  b.hipY = -0.03 * k * relax;
  b.cape = -0.75 * k;
  return b;
}

/* 急停：胯先冲出去、上身落后、膝盖顶住，披风和枪被惯性甩在身后。
 * 这一段的差别全在躯干和胯的相对位置——只改手臂的话看着还是站着。
 * 枪角 rot = -(armF*0.75 + weapon)，取正的 weapon 让枪尖往后倒，
 * 才是"冲过头被拖住"，而不是又举回头顶。 */
function poseBrake(b, p) {
  var k = ease(Math.min(1, p * 1.4));
  var relax = 1 - ease(Math.max(0, (p - 0.5) / 0.5));
  var a = k * relax;
  b.crouch = 0.15 * a;
  b.lean = -0.1 * a;
  b.torso = -0.3 * a + 0.03;
  b.head = 0.2 * a;
  b.hipX = 0.1 * a;
  b.legF = 0.55 * a;
  b.legB = -0.4 * a;
  b.armF = -0.6 * a;
  b.armB = -0.3 * a;
  b.weapon = 0.95 * a + 0.75 * (1 - a);
  b.cape = 0.8 * a;
  return b;
}

/* 临战架势：连招打完不松劲。膝弯、重心压低、双脚打开，
 * 枪斜压在肩前、枪尖朝前上方——竖在脸正前方就是一杆旗，不是架势。
 * 呼吸比待机浅、比走路快。 */
function poseGuard(b, t) {
  var s = Math.sin(t * 2.7);
  var q = Math.sin(t * 1.35);
  b.crouch = 0.075;
  b.torso = 0.2 + 0.02 * s;
  b.head = -0.07 + 0.03 * q;
  b.armF = -0.45 + 0.05 * s;
  b.armB = -0.1 + 0.04 * s;
  b.weapon = -0.25 + 0.1 * q;
  b.legF = 0.26;
  b.legB = -0.3;
  b.hipX = -0.012 * s;
  b.hipY = 0.004 * s;
  b.cape = -0.2 + 0.07 * q;
  return b;
}

/* 处决：斩首之后手上那一下要落地——高举、劈到底、压住。
 * 这里直接给枪的屏幕转角 rot 再反解 weapon，因为画面上看到的是合角：
 * 武器 rot = -(armF*0.75 + weapon)，所以 weapon = -rot - armF*0.75。
 * 不这么写的话两段各自插值，合出来是一趟 8 字绕环而不是一个劈砍。
 * 约定：rot 顺时针为正（画布 y 向下），枪尖朝前下方是正、朝后上方是负。 */
function poseExec(b, p) {
  var rot, arm;
  if (p < 0.32) {
    var k = ease(p / 0.32);
    rot = lerp(1.4, -1.9, k);          /* 从前下方抬起，收到脑后上方 */
    arm = lerp(0.6, -1.2, k);
    b.hipY = 0.06 * k;
    b.cape = -0.35 * k;
    b.head = 0.2 * k;
  } else {
    var q = ease((p - 0.32) / 0.68);
    rot = lerp(-1.9, 1.9, q);          /* 一记劈到底，枪尖压进身前地面 */
    arm = lerp(-1.2, 0.95, q);
    b.hipY = lerp(0.06, -0.1, q);
    b.crouch = 0.14 * q;
    b.legF = 0.34 * q;
    b.legB = -0.46 * q;
    b.cape = lerp(-0.35, 0.5, q);
    b.head = lerp(0.2, -0.18, q);
  }
  b.armF = arm;
  b.armB = arm * 0.45 - 0.1;
  b.weapon = -rot - arm * 0.75;
  b.torso = rot * 0.22 + 0.03;
  return b;
}

/* ---------- 关节求解 ---------- */
/* 每个兵种的动作性格。同一套 windup/lunge 谁都演得出，但八种亡灵演成
 * 同一种动作就等于没有骨架——这里按兵种给起手幅度、重心和肢体偏置。
 * amp 乘在起手/扑击幅度上，crouch/lean 是常驻体态，arm 抬手臂基准角。 */
var KIND_STYLE = {
  corpse:   { amp: 1.0,  crouch: 0.0,  lean: 0.0,   arm: 0.0,   torso: 0.0,   swing: 1.0 },
  runner:   { amp: 0.72, crouch: 0.16, lean: 0.16,  arm: -0.28, torso: 0.1,   swing: 1.35 },
  thrower:  { amp: 1.15, crouch: 0.0,  lean: -0.04, arm: 0.34,  torso: -0.06, swing: 0.8 },
  wraith:   { amp: 0.85, crouch: 0.0,  lean: -0.06, arm: -0.5,  torso: -0.1,  swing: 0.6 },
  brute:    { amp: 1.35, crouch: 0.1,  lean: 0.05,  arm: 0.12,  torso: 0.06,  swing: 0.7 },
  summoner: { amp: 0.9,  crouch: 0.0,  lean: -0.1,  arm: 0.5,   torso: -0.12, swing: 0.55 },
  bossZhang:{ amp: 1.2,  crouch: 0.0,  lean: -0.08, arm: 0.24,  torso: -0.08, swing: 0.75 },
  bossLu:   { amp: 1.3,  crouch: 0.04, lean: 0.06,  arm: 0.1,   torso: 0.04,  swing: 1.1 }
};

/* 起手/扑击/施法之后按兵种再修一遍：幅度、常驻体态和出手高度。 */
function applyKind(b, kind, state, p) {
  var s = KIND_STYLE[kind];
  if (!s) return b;
  var moving = state === 'windup' || state === 'lunge' || state === 'slam' ||
    state === 'cast' || state === 'charging' ||
    state === 'bossRaise' || state === 'bossThrust' ||
    state === 'bossStomp' || state === 'bossSweep' || state === 'bossCharge' ||
    state === 'bossCock';
  b.armF += s.arm;
  b.armB += s.arm * 0.6;
  b.torso += s.torso;
  b.crouch += s.crouch;
  b.lean += s.lean * (moving ? 1 : 0.35);
  if (moving) {
    b.armF *= s.amp; b.armB *= s.amp; b.weapon *= s.amp;
    b.torso *= s.amp; b.cape *= s.amp;
  }
  /* 疾尸的步频已经由 cadence 提过，这里再给它一个更趴的腿相位 */
  if (kind === 'runner') { b.legF *= 1.2; b.legB *= 1.2; }
  if (kind === 'brute') { b.hipY -= 0.02; }
  return b;
}

function createRig() {
  var rig = {};

  /* 取关节的屏幕位置（相对脚底，y 向下）。躯干有倾角时，肩颈跟着一起转。
   * 注意不含 b.lean：整体倾倒由画布旋转负责，这里再算一次就成双重叠加，
   * 翻滚时四肢会离躯干越甩越远。 */
  function joints(H, b, P) {
    /* crouch 是把胯往下压，不是往上抬 */
    var hipY = -H * (P.hip + b.hipY) + H * b.crouch * 0.5;
    var hx = H * b.hipX;
    /* 肩点跟着躯干的真实转角走，不然躯干前倾时胳膊会脱离肩膀 */
    var t = b.torso;
    var rise = H * (P.sh - P.hip);
    var sx = hx + Math.sin(t) * rise;
    var sy = hipY - Math.cos(t) * rise;
    return {
      hip: [hx, hipY],
      shoulder: [sx, sy],
      neck: [sx + Math.sin(t) * H * 0.025, sy - H * (P.neck - P.sh)],
      armF: [sx + H * P.armFX, sy],
      armB: [sx + H * P.armBX, sy],
      legF: [hx + H * P.legFX, hipY],
      legB: [hx + H * P.legBX, hipY]
    };
  }

  /* 手的位置：肩 + 手臂方向。武器挂在手上，所以要在手臂旋转之后再算。 */
  function handOf(j, H, b, P) {
    var a = -b.armF;                    /* 上锚件：画布角 = -前摆角 */
    var len = H * P.armLen;
    return [j.armF[0] + Math.sin(a) * len * -1, j.armF[1] + Math.cos(a) * len];
  }

  rig.bones = bones;

  /* o: { ctx, atlas, heads, headSlot, profile, cx, cy, h, turn, flip, back, b, alpha }
   * turn 是屏幕朝向角的正对分量（sin）：±1 正对或背对镜头、该看到整副肩宽，
   * 接近 0 是纯侧面、躯干要压窄。flip 才是左右翻面（cos<0），
   * 两者不能混成一个数——早先拿 cos 既当压窄又当翻面，结果正对被压成侧影、
   * 侧面反而满宽，八张朝向里身体根本不转。
   * back 单独给，因为背对要换图层顺序（披风盖住胸甲），不是翻面能解决的。
   * heads/headSlot：画好的 8 方向头板块；三头身的头占身高四成，
   * 把侧脸横向压扁成正脸会歪，所以有板块时头不参与投影。 */
  rig.draw = function (o) {
    var ctx = o.ctx, atlas = o.atlas, b = o.b;
    var H = o.h;
    if (!atlas || !(H > 0)) return false;
    var P = PROFILES[o.profile] || PROFILES.tall;
    var headIm = o.headSlot === undefined || o.headSlot === null ? null : o.heads;
    var s = H / REF;
    var j = joints(H, b, P);
    var hand = handOf(j, H, b, P);
    var turn = o.turn === undefined ? 1 : o.turn;
    var flip = !!o.flip;
    var back = !!o.back;
    ctx.save();
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    ctx.translate(o.cx, o.cy);
    /* 转身：横向压窄再翻面，纸片人就绕着身子转了一圈；
     * 旋斩时武器跟着压成椭圆，正好是枪花侧看的形状。 */
    var mag = Math.max(P.turnMin, Math.abs(turn));
    ctx.scale(flip ? -mag : mag, 1);
    if (b.pivot) {
      /* 翻滚绕胯转，不绕脚底：绕脚底是徒手翻，绕胯才是缩成一团滚 */
      ctx.translate(0, -b.pivot * H);
      ctx.rotate(b.lean);
      ctx.translate(0, b.pivot * H);
    } else ctx.rotate(b.lean);
    var order = back ? (headIm ? BACK_PLATE_ORDER : BACK_ORDER) : DRAW_ORDER;
    for (var i = 0; i < order.length; i++) {
      var idx = order[i], slot = SLOTS[idx];
      var px, py, rot, cs = 1, csx = 1;
      if (idx === WEAP) {
        if (b.orbit) {
          /* 旋斩：武器绕躯干中心公转，不再跟着手走 */
          px = j.shoulder[0]; py = j.shoulder[1] - H * 0.06;
          rot = -b.orbit;
        } else {
          px = hand[0]; py = hand[1];
          rot = -(b.armF * 0.75 + b.weapon);
        }
      } else if (idx === CAPE) {
        px = j.shoulder[0] + H * (back && !headIm ? -P.capeX : P.capeX);
        /* 背对时披风横向撑开：整具骨架已经被压窄，披风跟着压就成了
         * 贴在背上的红毛巾，撑开一点才是罩住两肩的斗篷。
         * 没有头板块时还要再抬一档盖住那张只会朝前画的脸。 */
        py = j.shoulder[1] - (back && !headIm ? H * 0.07 : 0);
        rot = -b.cape;
        if (back) { cs = 1.06; csx = 1.34; }
        /* 侧身时披风要比身体收得更狠：骨架的压窄是"转身"，披风是贴在背上的
         * 一片布，它的宽度本来就沿着身体前后方向，转到侧面该收成一条边。
         * 不单独压的话披风和躯干一样宽，侧面就只剩一面红旗、看不见人。 */
        else csx = 0.42 + 0.58 * Math.abs(turn);
      } else if (idx === HEAD) {
        px = j.neck[0]; py = j.neck[1]; rot = b.head;
      } else if (idx === TORSO) {
        px = j.hip[0]; py = j.hip[1]; rot = b.torso;
      } else if (idx === ARMF) {
        px = j.armF[0]; py = j.armF[1]; rot = -b.armF;
      } else if (idx === ARMB) {
        px = j.armB[0]; py = j.armB[1]; rot = -b.armB;
      } else if (idx === LEGF) {
        px = j.legF[0]; py = j.legF[1]; rot = -b.legF;
      } else {
        px = j.legB[0]; py = j.legB[1]; rot = -b.legB;
      }
      var col = slot.col, row = slot.row, hsx = 1;
      if (idx === HEAD && headIm) {
        col = o.headSlot % 4; row = (o.headSlot / 4) | 0;
        /* 头板块图集和零件图集同构：4x2 格、96x288、颈点还在同一个 ay。
         * 板块是按朝向画好的，横向压扁和左右翻面都已经在画里了，
         * 所以这里把外层刚做过的两步一起退掉——但只退到 0.88，不是全退。
         * 实测八张板块的墨迹宽度 67~83 几乎一样（AI 没画侧面收窄），而躯干
         * 从正面 90 压到侧面 52：全退掉的话头从身宽的 87% 涨到 150%，
         * 一转侧身脑袋就鼓出来一圈。留 12% 的压窄是"球头侧面略薄"，
         * 侧面头身比落在 1.3，才是 Q 版该有的那颗头。 */
        hsx = (flip ? -1 : 1) * (0.88 + 0.12 * Math.abs(turn)) / mag;
      }
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      if (hsx !== 1) ctx.scale(hsx, 1);
      if (cs !== 1 || csx !== 1) ctx.scale(cs * csx, cs);
      ctx.drawImage(headIm && idx === HEAD ? headIm : atlas,
        col * CELL_W, row * CELL_H, CELL_W, CELL_H,
        -slot.ax * s, -slot.ay * s, CELL_W * s, CELL_H * s);
      ctx.restore();
    }
    ctx.restore();
    return true;
  };

  /* 屏幕朝向角 → { turn, flip, back }。ang 是 screenAngle 的结果：
   * 0 = 朝屏幕右，π = 朝左，+π/2 = 朝屏幕下方（面对镜头），-π/2 = 朝上（背对）。
   * turn 取 sin：正对/背对镜头时最宽（±1），纯侧面时为 0，交给档位压窄。
   * flip 取 cos 的符号：朝屏幕左才翻面。两者各管各的，不能合成一个数。 */
  rig.facing = function (ang) {
    return { turn: Math.sin(ang), flip: Math.cos(ang) < 0, back: Math.sin(ang) < -0.25 };
  };

  /* 屏幕朝向角 → 头板块的 0..7 分桶。板块按 π/2 → 0 → -π/2 → ±π 顺次排，
   * 也就是 ang_k = π/2 - k·π/4，反解取整再折回 0..7。
   * 顺序和 pack.html 里 8 头图的 4x2 网格一致：
   * 0 正 / 1 右前 / 2 右侧 / 3 右后 / 4 背 / 5 左后 / 6 左侧 / 7 左前。 */
  rig.headBucket = function (ang) {
    var k = Math.round((Math.PI / 2 - ang) / (Math.PI / 4));
    return ((k % 8) + 8) % 8;
  };

  /* 姿态派发：状态名 + 相位 → bones。渲染层只认这套名字。 */
  rig.pose = function (state, p, opt) {
    opt = opt || {};
    var b = bones();
    if (state === 'spawn') poseSpawn(b, p);
    else if (state === 'dead') poseDead(b, p);
    else if (state === 'bossDie') poseBossDie(b, p);
    else if (state === 'windup') poseWindup(b, p, opt.amp);
    else if (state === 'lunge') poseLunge(b, p, opt.amp);
    else if (state === 'recover') poseRecover(b, p);
    else if (state === 'cast') poseCast(b, p);
    else if (state === 'slam') poseSlam(b, p);
    else if (state === 'bossRaise') poseBossRaise(b, p);
    else if (state === 'bossThrust') poseBossThrust(b, p);
    else if (state === 'bossStomp') poseBossStomp(b, p);
    else if (state === 'bossSweep') poseBossSweep(b, p);
    else if (state === 'bossCharge') poseBossCharge(b, opt.t);
    else if (state === 'bossStagger') poseBossStagger(b, p, opt.t);
    /* 突进的预警段：还没冲，只是把身子压下去、兵器拖到身后。
     * 直接套 poseBossCharge 的话，读条时主将已经在原地跑了。 */
    else if (state === 'bossCock') poseCharge(b, ease(p));
    else if (state === 'float') poseFloat(b, opt.t || 0);
    else if (state === 'charging') poseCharge(b, opt.charge || 0);
    else if (state === 'attack') poseSwing(b, opt.step || 0, p);
    else if (state === 'charged') poseSpin(b, opt.spin || 0);
    else if (state === 'roll') poseRoll(b, p);
    else if (state === 'blink') poseBlink(b, p);
    else if (state === 'ult') poseUlt(b, p);
    else if (state === 'burst') poseBurst(b, p);
    else if (state === 'brake') poseBrake(b, p);
    else if (state === 'guard') poseGuard(b, opt.t || 0);
    else if (state === 'exec') poseExec(b, p);
    else if (state === 'walk') poseWalk(b, opt.t || 0, opt.cadence || 1.5);
    else poseIdle(b, opt.t || 0);
    if (BOSS_STATES[state]) settleToIdle(b, p, opt.t);
    /* 躯干/头/重心收档，放在招式之后、搁枪之前。
     * 只收绕躯干中心转的那几件：躯干一拧，肩点和领口是跟着它走的，
     * 幅度过大肩点就滑出甲片轮廓。四肢和武器挂在肩/胯/手上，
     * 旋转原点在零件自己的关节帽里，甩多大都不会脱开，不该一起收——
     * 一起收的结果是三头身挥不动枪，等于把动作又还回去了。
     * lean/pivot/crouch/orbit 也不收：翻滚整圈和旋斩整圈是位移量，不是姿态量。 */
    var pr = PROFILES[opt.profile];
    if (pr && pr.poseScale && pr.poseScale !== 1) {
      var sc = pr.poseScale;
      b.torso *= sc; b.head *= sc; b.hipX *= sc;
    }
    /* 收势时兵器搁在哪儿是体型决定的：写实档的待机枪角压在腰侧刚好，
     * 三头身的头占了身高三分之一，同一角度戟刃就横在脸上。只调静态站桩，
     * 出招的武器角是招式本身，不该被体型挪走。 */
    if (pr && pr.restWeap && (state === 'walk' || state === 'idle' || state === 'float')) {
      b.weapon += pr.restWeap;
    }
    if (opt.kind) applyKind(b, opt.kind, state, p);
    if (opt.hurt > 0) poseHurt(b, opt.hurt);
    return b;
  };

  /* 逐骨混两个姿态，用于状态切换的补间窗口。
   * orbit 不参与：那是旋斩的累计公转角，从上一姿态的 0 混到当前圈的 6.28
   * 会让枪绕着身子倒着转一整圈。 */
  rig.mix = function (from, to, k) {
    if (!(k > 0) || !from) return to;
    if (k >= 1) return to;
    var o = {};
    for (var key in to) {
      var v = to[key];
      o[key] = (key !== 'orbit' && typeof from[key] === 'number') ? from[key] + (v - from[key]) * k : v;
    }
    return o;
  };

  rig.REF = REF;
  return rig;
}

module.exports = { createRig: createRig, SLOTS: SLOTS, PROFILES: PROFILES, CELL_W: CELL_W, CELL_H: CELL_H, REF: REF };
