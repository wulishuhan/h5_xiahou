'use strict';
/* 测试用的最小 DOM/Canvas 替身：既给渲染回归用，也给打包冒烟测试用。
 * 重点是校验而不是记录——非有限坐标、undefined 颜色、脏文本都会被抓出来。 */

var problems = [];

function fail(msg) {
  problems.push(msg);
  if (process.env.STRICT) throw new Error(msg);
}

var METHODS = ['clearRect', 'fillRect', 'strokeRect', 'save', 'restore', 'beginPath', 'closePath',
  'moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'arc', 'arcTo', 'ellipse', 'rect',
  'fill', 'stroke', 'clip', 'setLineDash', 'setTransform', 'transform', 'resetTransform',
  'translate', 'rotate', 'scale', 'drawImage', 'createPattern',
  'fillText', 'strokeText', 'createLinearGradient', 'createRadialGradient', 'measureText'];

function gradient() {
  return {
    addColorStop: function (stop, color) {
      checkNum('gradient.stop', stop);
      checkColor('gradient.color', color);
    }
  };
}

function checkNum(name, v) {
  if (typeof v !== 'number' || !isFinite(v)) fail('非有限数值 ' + name + ' = ' + v);
}

function checkColor(name, v) {
  if (v === undefined || v === null) fail(name + ' 为 undefined');
  else if (typeof v === 'string' && /undefined|NaN/.test(v)) fail(name + ' 含脏值: ' + v);
}

function createMockCtx(opts) {
  opts = opts || {};
  var stats = { ops: 0, texts: 0 };
  var ctx = {};
  METHODS.forEach(function (name) {
    ctx[name] = function () {
      stats.ops++;
      var args = Array.prototype.slice.call(arguments);
      for (var i = 0; i < args.length; i++) {
        if (typeof args[i] === 'number') checkNum(name + '[' + i + ']', args[i]);
      }
      if (/Text$/.test(name)) {
        stats.texts++;
        if (typeof args[0] !== 'string' || /undefined|NaN/.test(args[0])) fail('文本脏值: ' + args[0]);
      }
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return gradient();
      if (name === 'measureText') return { width: 10 };
      return undefined;
    };
  });

  var styles = { lineWidth: 1, globalAlpha: 1, shadowBlur: 0 };
  ['fillStyle', 'strokeStyle', 'shadowColor'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { checkColor(k, v); styles[k] = v; }
    });
  });
  ['lineWidth', 'globalAlpha', 'shadowBlur'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { checkNum(k, v); styles[k] = v; }
    });
  });
  ['font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin', 'globalCompositeOperation'].forEach(function (k) {
    Object.defineProperty(ctx, k, {
      get: function () { return styles[k]; },
      set: function (v) { if (typeof v !== 'string') fail(k + ' 不是字符串'); styles[k] = v; }
    });
  });
  ctx.canvas = { width: opts.width || 375, height: opts.height || 667 };
  ctx.__stats = stats;
  return ctx;
}

function createMockCanvas(opts) {
  opts = opts || {};
  var ctx = createMockCtx(opts);
  return {
    width: opts.width || 375,
    height: opts.height || 667,
    style: {},
    getContext: function () { return ctx; },
    addEventListener: function (type, fn) { (this._h[type] = this._h[type] || []).push(fn); },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: this.width, height: this.height }; },
    _h: {},
    _ctx: ctx
  };
}

function createStorage() {
  var raw = {};
  return {
    raw: raw,
    getItem: function (k) { return raw[k] === undefined ? null : raw[k]; },
    setItem: function (k, v) { raw[k] = String(v); },
    removeItem: function (k) { delete raw[k]; }
  };
}

module.exports = {
  createMockCtx: createMockCtx,
  createMockCanvas: createMockCanvas,
  createStorage: createStorage,
  problems: problems,
  fail: fail
};
