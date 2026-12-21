'use strict';
/* 场地几何：可行走区域、障碍（中心 + 世界尺度宽高）、出怪门。
 * 只负责空间查询与碰撞修正，不涉及任何玩法数值。 */

var M = {
  clamp: function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); },
  dist: function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); },
  dist2: function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },
  len: function (x, y) { return Math.sqrt(x * x + y * y); },
  norm: function (x, y) {
    var l = Math.sqrt(x * x + y * y);
    if (l < 1e-6) return { x: 0, y: 0 };
    return { x: x / l, y: y / l };
  },
  /* 线性同余随机：不依赖 Math.random，方便测试里固定种子复现 */
  rng: function (seed) {
    var s = (seed || 1) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
};

function createArena(spec) {
  spec = spec || {};
  var a = {
    w: spec.w || 15,
    h: spec.h || 12,
    pad: spec.pad === undefined ? 0.5 : spec.pad,
    obstacles: spec.obstacles || [],
    gates: spec.gates || [],
    theme: spec.theme || 'grave',
    name: spec.name || ''
  };

  a.obstacleRect = function (ob) {
    return { x0: ob.x - ob.w / 2, x1: ob.x + ob.w / 2, y0: ob.y - ob.h / 2, y1: ob.y + ob.h / 2 };
  };

  /* 点是否落在障碍矩形内（r 为实体半径，按膨胀后的矩形判断） */
  a.pointInObstacle = function (x, y, r) {
    for (var i = 0; i < a.obstacles.length; i++) {
      var ob = a.obstacles[i];
      if (ob.through) continue;
      var rc = a.obstacleRect(ob);
      if (x > rc.x0 - r && x < rc.x1 + r && y > rc.y0 - r && y < rc.y1 + r) return ob;
    }
    return null;
  };

  a.inBounds = function (x, y, r) {
    r = r || 0;
    return x >= a.pad + r && x <= a.w - a.pad - r && y >= a.pad + r && y <= a.h - a.pad - r;
  };

  a.walkable = function (x, y, r) {
    if (!a.inBounds(x, y, r)) return false;
    return !a.pointInObstacle(x, y, r || 0);
  };

  /* 把圆形实体推出障碍与边界，返回是否发生贴墙 */
  a.resolve = function (e) {
    var r = e.r || 0.4;
    var hit = false;
    for (var i = 0; i < a.obstacles.length; i++) {
      var ob = a.obstacles[i];
      if (ob.through) continue;
      var hw = ob.w / 2 + r, hh = ob.h / 2 + r;
      var dx = e.x - ob.x, dy = e.y - ob.y;
      var px = hw - Math.abs(dx), py = hh - Math.abs(dy);
      if (px > 0 && py > 0) {
        hit = true;
        if (px < py) e.x = ob.x + (dx < 0 ? -hw : hw);
        else e.y = ob.y + (dy < 0 ? -hh : hh);
      }
    }
    var lo = a.pad + r, hiX = a.w - a.pad - r, hiY = a.h - a.pad - r;
    if (e.x < lo) { e.x = lo; hit = true; }
    if (e.x > hiX) { e.x = hiX; hit = true; }
    if (e.y < lo) { e.y = lo; hit = true; }
    if (e.y > hiY) { e.y = hiY; hit = true; }
    e.onWall = hit;
    return hit;
  };

  /* 线段是否无遮挡（按步长采样，用于瞬移路径与远程视线） */
  a.lineClear = function (x1, y1, x2, y2, r) {
    var d = M.dist(x1, y1, x2, y2);
    var steps = Math.max(1, Math.ceil(d / 0.3));
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      if (!a.walkable(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r || 0.2)) return false;
    }
    return true;
  };

  /* 就近吸附到可行走点：以螺旋采样寻找落点 */
  a.nearestWalkable = function (x, y, r) {
    if (a.walkable(x, y, r)) return { x: x, y: y };
    for (var ring = 1; ring <= 12; ring++) {
      var rad = ring * 0.35;
      for (var k = 0; k < 12; k++) {
        var ang = (k / 12) * Math.PI * 2;
        var nx = M.clamp(x + Math.cos(ang) * rad, a.pad + r, a.w - a.pad - r);
        var ny = M.clamp(y + Math.sin(ang) * rad, a.pad + r, a.h - a.pad - r);
        if (a.walkable(nx, ny, r)) return { x: nx, y: ny };
      }
    }
    return { x: a.w / 2, y: a.h / 2 };
  };

  a.gate = function (index) {
    if (!a.gates.length) return { x: a.w / 2, y: a.h - 1 };
    var g = a.gates[index % a.gates.length];
    return { x: g.x, y: g.y };
  };

  /* 场地内随机可行走点（远离参考点至少 minDist） */
  a.randomPoint = function (rand, r, avoidX, avoidY, minDist) {
    for (var tries = 0; tries < 40; tries++) {
      var x = a.pad + r + rand() * (a.w - a.pad * 2 - r * 2);
      var y = a.pad + r + rand() * (a.h - a.pad * 2 - r * 2);
      if (!a.walkable(x, y, r)) continue;
      if (avoidX !== undefined && M.dist(x, y, avoidX, avoidY) < (minDist || 0)) continue;
      return { x: x, y: y };
    }
    return a.nearestWalkable(a.w / 2, a.h / 2, r);
  };

  return a;
}

module.exports = { createArena: createArena, M: M };
