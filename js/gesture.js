'use strict';
/* 触屏手势识别：把原始 touch 序列翻译成玩法事件。
 * 原作《亡灵杀手：李存孝》的四板斧全部来自这里——
 *   点按 → 移动到该点（沿途自动攻击）
 *   长按 → 蓄力，松手释放蓄力连斩
 *   双击 → 翻滚
 *   滑动 → 瞬移（能量满时改为大招）
 * 事件用屏幕逻辑坐标表达，由 game.js 负责换算成世界坐标。 */

function createGesture(opts) {
  opts = opts || {};
  var g = {
    longPressMs: opts.longPressMs || 340,
    doubleTapMs: opts.doubleTapMs || 300,
    doubleTapDist: opts.doubleTapDist || 90,
    swipeMinPx: opts.swipeMinPx || 42,
    tapDriftPx: opts.tapDriftPx || 26,
    now: opts.now || function () { return Date.now(); }
  };

  var st = {
    down: false,
    x0: 0, y0: 0,
    x: 0, y: 0,
    t0: 0,
    drift: 0,
    swiped: false,
    holding: false,
    holdFired: false,
    lastTapT: -1e9,
    lastTapX: 0,
    lastTapY: 0,
    queue: []
  };

  function push(evt) {
    st.queue.push(evt);
    return evt;
  }

  g.begin = function (x, y, t) {
    var now = t === undefined ? g.now() : t;
    st.down = true;
    st.x0 = st.x = x;
    st.y0 = st.y = y;
    st.t0 = now;
    st.drift = 0;
    st.swiped = false;
    st.holding = true;
    st.holdFired = false;
  };

  g.move = function (x, y, t) {
    if (!st.down) return;
    var now = t === undefined ? g.now() : t;
    st.x = x;
    st.y = y;
    var d = Math.sqrt((x - st.x0) * (x - st.x0) + (y - st.y0) * (y - st.y0));
    if (d > st.drift) st.drift = d;
    if (d >= g.swipeMinPx) {
      st.swiped = true;
      /* 已经起手的蓄力要收掉，否则玩家会以为还在充能 */
      if (st.holdFired) {
        st.holdFired = false;
        push({ type: 'holdCancel' });
      }
    }
    void now;
  };

  g.end = function (x, y, t) {
    if (!st.down) return;
    var now = t === undefined ? g.now() : t;
    var heldMs = now - st.t0;
    st.x = x;
    st.y = y;
    st.down = false;
    st.holding = false;

    if (st.swiped) {
      var dx = x - st.x0, dy = y - st.y0;
      var dl = Math.sqrt(dx * dx + dy * dy) || 1;
      push({ type: 'swipe', x0: st.x0, y0: st.y0, x: x, y: y, dist: dl, ms: heldMs, dirX: dx / dl, dirY: dy / dl });
    } else if (st.holdFired) {
      push({ type: 'release', x: x, y: y, heldMs: heldMs });
    } else if (st.drift <= g.swipeMinPx) {
      var sinceLast = now - st.lastTapT;
      var near = Math.sqrt((x - st.lastTapX) * (x - st.lastTapX) + (y - st.lastTapY) * (y - st.lastTapY)) < g.doubleTapDist;
      if (sinceLast <= g.doubleTapMs && near) {
        var ddx = x - st.lastTapX, ddy = y - st.lastTapY;
        var ddl = Math.sqrt(ddx * ddx + ddy * ddy);
        if (ddl < 6) { ddx = 1; ddy = 0; ddl = 1; }
        push({ type: 'doubleTap', x: x, y: y, dirX: ddx / ddl, dirY: ddy / ddl, x1: st.lastTapX, y1: st.lastTapY });
        st.lastTapT = -1e9;
      } else {
        push({ type: 'tap', x: x, y: y });
        st.lastTapT = now;
        st.lastTapX = x;
        st.lastTapY = y;
      }
    }
    st.swiped = false;
    st.holdFired = false;
    st.drift = 0;
  };

  g.cancel = function () {
    if (!st.down) return;
    st.down = false;
    st.holding = false;
    if (st.holdFired) push({ type: 'holdCancel' });
    st.holdFired = false;
    st.swiped = false;
  };

  /* 每帧调用：负责"按住不放 → 起手的蓄力"这类需要时间推进的判定 */
  g.update = function (t) {
    var now = t === undefined ? g.now() : t;
    if (st.down && !st.holdFired && !st.swiped && (now - st.t0) >= g.longPressMs) {
      st.holdFired = true;
      push({ type: 'hold', x: st.x, y: st.y, heldMs: now - st.t0 });
    }
    return st.queue;
  };

  /* 取走当前队列（渲染层与玩法层共用一个队列，取完即清） */
  g.drain = function (t) {
    g.update(t);
    var q = st.queue.slice();
    st.queue.length = 0;
    return q;
  };

  g.pressed = function () { return st.down; };
  g.heldMs = function (t) {
    var now = t === undefined ? g.now() : t;
    return st.down ? now - st.t0 : 0;
  };
  g.charging = function () { return st.down && st.holdFired && !st.swiped; };
  g.pointer = function () { return { x: st.x, y: st.y }; };
  g.reset = function () {
    st.down = false;
    st.holding = false;
    st.holdFired = false;
    st.swiped = false;
    st.drift = 0;
    st.lastTapT = -1e9;
    st.queue.length = 0;
  };

  return g;
}

module.exports = { createGesture: createGesture };
