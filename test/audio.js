'use strict';
/* 音频层测试：用假的 WebAudio 验证合成链路——
 * 每个音效都要真的排出振荡器/噪声节点，参数合法；静音要完全哑火；BGM 调度不能追帧爆音。 */

var path = require('path');
var AudioMod = require(path.join(__dirname, '..', 'js', 'audio.js'));
var problems = [];
var ops = [];

function check(label, cond, extra) {
  if (cond) console.log('  ✓ ' + label);
  else { console.log('  ✗ ' + label + (extra ? ' — ' + extra : '')); problems.push(label); }
}

function createFakeAudioContext() {
  var C = {
    currentTime: 0,
    sampleRate: 48000,
    state: 'suspended',
    destination: { name: 'dest' },
    resumed: 0,
    resume: function () { C.state = 'running'; C.resumed++; return Promise.resolve(); }
  };
  C.createGain = function () {
    var g = { gain: param(1), connects: [] };
    g.connect = function (n) { g.connects.push(n); ops.push('gain'); };
    return g;
  };
  C.createOscillator = function () {
    var o = {
      type: 'sine',
      frequency: param(440),
      detune: param(0),
      started: 0, stopped: 0, stopAt: 0
    };
    o.connect = function () { ops.push('osc'); };
    o.start = function (t) { o.started++; o.startAt = t; };
    o.stop = function (t) { o.stopped++; o.stopAt = t; };
    ops.push('create-osc');
    return o;
  };
  C.createBiquadFilter = function () {
    var f = { type: 'lowpass', Q: param(1), frequency: param(1000) };
    f.connect = function () { ops.push('filter'); };
    return f;
  };
  C.createBuffer = function (ch, len, rate) {
    if (!(len > 0)) problems.push('createBuffer 长度为 0');
    return { length: len, sampleRate: rate, getChannelData: function () { return new Float32Array(len); } };
  };
  C.createBufferSource = function () {
    var s = { buffer: null };
    s.connect = function () { ops.push('bufsrc'); };
    s.start = function () { ops.push('src-start'); };
    return s;
  };
  return C;

  function param(v) {
    return {
      value: v,
      _log: [],
      setValueAtTime: function (x, t) { assertNum(x, t); this._log.push(['set', x, t]); this.value = x; },
      linearRampToValueAtTime: function (x, t) { assertNum(x, t); this._log.push(['lin', x, t]); },
      exponentialRampToValueAtTime: function (x, t) {
        assertNum(x, t);
        if (x === 0) problems.push('exponentialRamp 目标为 0（WebAudio 会抛）');
        this._log.push(['exp', x, t]);
      }
    };
  }
  function assertNum(x, t) {
    if (typeof x !== 'number' || !isFinite(x)) problems.push('非法音频参数值 ' + x);
    if (typeof t !== 'number' || !isFinite(t) || t < 0) problems.push('非法音频时间 ' + t);
  }
}

function withWx(ctxFactory, fn) {
  var prevWx = global.wx, prevWin = global.window;
  var prevIv = global.setInterval, prevClear = global.clearInterval;
  global.setInterval = function (cb, ms) { allTimers.push(cb); return allTimers.length; };
  global.clearInterval = function () {};
  global.wx = { createWebAudioContext: ctxFactory };
  delete global.window;
  try { fn(allTimers); } finally {
    global.wx = prevWx;
    global.window = prevWin;
    global.setInterval = prevIv;
    global.clearInterval = prevClear;
  }
  return allTimers;
}

var allTimers = [];

console.log('== audio 合成层 ==');

var ctx1 = createFakeAudioContext();
withWx(function () { return ctx1; }, function () {
  var a = AudioMod.createAudio({});
  check('无音频上下文前不会初始化', a.state().ready === false);
  check('ensure 使用 wx.createWebAudioContext', a.ensure() === true && a.state().ready === true);
  a.ensure();
  a.resume();
  check('resume 只在 suspended 时调用', ctx1.resumed === 1);

  /* 全量音效 */
  var names = Object.keys(a.sfx);
  for (var i = 0; i < names.length; i++) {
    var before = ops.length;
    a.sfx[names[i]](1);
    if (ops.length === before) problems.push('音效无输出: ' + names[i]);
  }
  check('全部 ' + names.length + ' 个音效都有节点输出', true);

  /* 事件流 */
  var evNames = ['swing', 'hit', 'kill', 'reap', 'chargedStart', 'chargeReady', 'spin', 'roll', 'blink',
    'ultBoom', 'playerHurt', 'playerDead', 'energyFull', 'pickup', 'bossPhase', 'bossStorm', 'bruteSlam',
    'waveStart', 'waveCleared', 'win', 'lose', 'pointMark', 'ui', 'scene', 'comboBreak', 'unknownType'];
  var events = evNames.map(function (t) {
    return { type: t, data: { step: 2, crit: true, armorClipped: true, elite: true, boss: true, killed: 2, index: 1, kind: 'heal', name: 'rules', scene: 'title', combo: 20 } };
  });
  var beforeEv = ops.length;
  a.onEvents(events);
  check('事件流触发音效', ops.length > beforeEv, (ops.length - beforeEv) + ' 个节点');

  /* 静音 */
  a.setMuted(true);
  var mutedBase = ops.length;
  a.onEvents(events);
  a.sfx.win();
  check('静音后完全哑火', ops.length === mutedBase);
  a.setMuted(false);
  check('取消静音可恢复', a.state().muted === false);

  /* BGM 调度 */
  a.setScene('battle');
  check('battle 场景已登记', a.state().scene === 'battle');
  var tick = allTimers[allTimers.length - 1];
  check('BGM 使用 lookahead 定时器', typeof tick === 'function');
  var scheduled = 0;
  for (var s = 0; s < 200; s++) {
    var base = ops.length;
    ctx1.currentTime += 0.02;
    tick();
    scheduled += ops.length - base;
  }
  /* 126 BPM 十六分 = 8.4 拍/秒，4 秒应排出 30+ 个拍点、上百个节点 */
  check('battle BGM 持续排音', scheduled > 100 && a.state().step > 0, scheduled + ' 节点, step=' + a.state().step);

  /* 掉到后台再回来：currentTime 大幅跳变时不能一次性排爆 */
  a.setScene('menu');
  ctx1.currentTime += 40;
  var burstBase = ops.length;
  tick();
  var jump = ops.length - burstBase;
  check('时间轴跳变后只补 lookahead 内的拍点', jump < 40, String(jump));

  a.setScene('boss');
  var bossBase = ops.length;
  for (var b = 0; b < 60; b++) { ctx1.currentTime += 0.02; tick(); }
  check('boss 场景独立排音', ops.length > bossBase);

  a.stop();
  check('stop 清空场景', a.state().scene === null);
});

/* 浏览器分支：没有 wx 时走 window.AudioContext */
var ctx2 = createFakeAudioContext();
withWx(null, function () {
  global.wx = undefined;
  global.window = { AudioContext: function () { return ctx2; } };
  var a2 = AudioMod.createAudio({ muted: true });
  check('浏览器分支可建上下文', a2.ensure() === true);
  a2.setMuted(false);
  var n = ops.length;
  a2.sfx.hit(true);
  check('静音存档位恢复后能出声', ops.length > n);
});

/* 无音频环境：所有调用安全降级 */
withWx(null, function () {
  global.wx = undefined;
  global.window = {};
  var a3 = AudioMod.createAudio({});
  check('无 WebAudio 时 ensure 返回 false', a3.ensure() === false);
  a3.setScene('battle');
  a3.onEvents([{ type: 'kill', data: {} }]);
  a3.sfx.win();
  a3.toggleMuted();
  check('无音频环境下不抛异常', a3.state().ready === false);
});

if (problems.length) {
  console.log('\n✗ 音频层问题:');
  var seen = {};
  problems.forEach(function (p) { if (!seen[p]) { seen[p] = 1; console.log('  - ' + p); } });
  process.exit(1);
}
console.log('\n✓ audio 回归全部通过');
