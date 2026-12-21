'use strict';
/* WebAudio 现场合成音效：不引任何音频文件（包体限制 + 双端一致）。
 * 微信用 wx.createWebAudioContext，浏览器用 AudioContext，接口差异都吃掉在这里。
 * 对外只暴露 createAudio()：setScene / onEvents / setMuted 三个入口，平台层不需要懂声音细节。 */

function midiFreq(n) { return 440 * Math.pow(2, (n - 69) / 12); }

function getAudioContextCtor() {
  if (typeof wx !== 'undefined' && wx && typeof wx.createWebAudioContext === 'function') {
    return function () { return wx.createWebAudioContext(); };
  }
  if (typeof window !== 'undefined' && window) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (C) return function () { return new C(); };
  }
  return null;
}

function createAudio(opts) {
  opts = opts || {};
  var A = {
    ctx: null,
    master: null,
    bgmBus: null,
    muted: !!opts.muted,
    ready: false,
    scene: null,
    step: 0,
    nextT: 0,
    timer: null,
    lastNoise: 0
  };

  /* ---------------- 基础设施 ---------------- */
  function ensure() {
    if (A.ready) return true;
    var Ctor = getAudioContextCtor();
    if (!Ctor) return false;
    try {
      A.ctx = Ctor();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.42;
      A.master.connect(A.ctx.destination);
      A.bgmBus = A.ctx.createGain();
      A.bgmBus.gain.value = 0.5;
      A.bgmBus.connect(A.master);
      A.ready = true;
    } catch (e) {
      A.ctx = null;
      A.ready = false;
    }
    return A.ready;
  }

  function resume() {
    if (!A.ctx) return;
    try {
      if (typeof A.ctx.resume === 'function' && A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) {}
  }

  function live() { return A.ready && !A.muted && A.ctx; }

  function tone(freq, dur, type, vol, delay, slideTo, bus) {
    if (!live()) return;
    try {
      var t0 = A.ctx.currentTime + (delay || 0);
      var o = A.ctx.createOscillator();
      var g = A.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol == null ? 0.22 : vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(bus || A.master);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  function noise(dur, from, to, vol, q, type, bus, delay) {
    if (!live()) return;
    try {
      var t0 = A.ctx.currentTime + (delay || 0);
      var len = Math.max(32, Math.floor(A.ctx.sampleRate * dur));
      var buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = A.ctx.createBufferSource();
      src.buffer = buf;
      var f = A.ctx.createBiquadFilter();
      f.type = type || 'bandpass';
      f.Q.value = q || 1.2;
      f.frequency.setValueAtTime(Math.max(40, from), t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
      var g = A.ctx.createGain();
      g.gain.setValueAtTime(vol == null ? 0.2 : vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(bus || A.master);
      src.start(t0);
    } catch (e) {}
  }

  /* 打击类音效容易在连斩时叠成爆音，同类音做一个最小间隔 */
  function gate(key, ms) {
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (A['_' + key] && now - A['_' + key] < ms) return false;
    A['_' + key] = now;
    return true;
  }

  /* ---------------- 音效表 ---------------- */
  var sfx = {
    tap: function () { tone(430, 0.06, 'triangle', 0.1, 0, 300); },
    swing: function (step) {
      var f = [880, 1180, 690][step] || 900;
      noise(0.13, f, f * 0.35, 0.13, 1.6);
      tone(f * 0.5, 0.1, 'triangle', 0.07, 0, f * 0.28);
    },
    hit: function (crit) {
      if (!gate('hit', 40)) return;
      noise(0.1, crit ? 2400 : 1400, 300, crit ? 0.2 : 0.15, 1.1);
      tone(crit ? 210 : 165, 0.1, 'square', 0.1, 0, crit ? 120 : 90);
    },
    armor: function () { noise(0.14, 3200, 1600, 0.14, 3.5); tone(1560, 0.09, 'square', 0.05); },
    /* 截断主将读条：一记金属错音 + 迅速下坠，要听得出"这招没打成"而不是又砍了一下 */
    interrupt: function () {
      noise(0.2, 2600, 700, 0.18, 2.4);
      tone(1046, 0.16, 'square', 0.11, 0, 320);
      tone(1568, 0.1, 'triangle', 0.07, 0.03, 784);
    },
    reap: function () {
      tone(1180, 0.3, 'sine', 0.13, 0, 240);
      noise(0.22, 900, 2600, 0.07, 2);
    },
    chargedStart: function () { tone(110, 0.5, 'sawtooth', 0.14, 0, 330); },
    chargeReady: function () { tone(1320, 0.14, 'triangle', 0.14, 0, 1760); tone(660, 0.16, 'sine', 0.1, 0.02); },
    spin: function (i) {
      noise(0.16, 1600 + i * 400, 500, 0.14, 1.4);
      tone(300 + i * 60, 0.12, 'square', 0.08, 0, 180);
    },
    roll: function () { noise(0.22, 700, 180, 0.14, 0.8, 'lowpass'); },
    blink: function (killed) {
      noise(0.26, 3200, 260, 0.18, 1.1);
      tone(1560, 0.22, 'sine', 0.1, 0, 220);
      if (killed > 0) tone(220, 0.3, 'triangle', 0.12, 0.04, 110);
    },
    ult: function () {
      tone(70, 0.9, 'sawtooth', 0.24, 0, 42);
      noise(0.6, 320, 4200, 0.2, 0.7);
      [392, 466, 587, 784].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.1, 0.05 + i * 0.05); });
    },
    kill: function (elite, boss) {
      if (boss) { sfx.bossDie(); return; }
      noise(elite ? 0.34 : 0.18, elite ? 900 : 1400, 200, elite ? 0.2 : 0.13, 1);
      tone(elite ? 130 : 180, elite ? 0.3 : 0.14, 'square', 0.1, 0, 70);
      if (elite) tone(880, 0.2, 'sine', 0.07, 0.05, 440);
    },
    hurt: function () {
      noise(0.2, 600, 140, 0.2, 0.9, 'lowpass');
      tone(150, 0.2, 'sawtooth', 0.14, 0, 80);
    },
    dead: function () {
      tone(110, 1.3, 'sine', 0.2, 0, 55);
      tone(55, 1.6, 'triangle', 0.16, 0.08, 40);
      noise(0.9, 500, 90, 0.12, 0.6, 'lowpass');
    },
    heal: function () { [523, 659, 784].forEach(function (f, i) { tone(f, 0.16, 'sine', 0.12, i * 0.05); }); },
    energy: function () { tone(760, 0.12, 'triangle', 0.11, 0, 1140); },
    energyFull: function () {
      [784, 988, 1176, 1568].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.13, i * 0.07); });
    },
    combo: function (n) {
      var base = n >= 40 ? 1046 : (n >= 20 ? 880 : 740);
      tone(base, 0.12, 'triangle', 0.1, 0, base * 1.3);
    },
    wave: function () {
      /* 号角：两个五度叠音 + 气声 */
      tone(220, 0.42, 'sawtooth', 0.13, 0, 233);
      tone(330, 0.4, 'triangle', 0.09, 0.02);
      noise(0.3, 500, 1200, 0.06, 1);
    },
    cleared: function () { noise(0.3, 2200, 900, 0.12, 2); tone(131, 0.4, 'triangle', 0.1); },
    bossRoar: function () {
      tone(92, 0.8, 'sawtooth', 0.2, 0, 62);
      tone(138, 0.7, 'square', 0.08, 0.05, 96);
      noise(0.7, 380, 120, 0.14, 0.7, 'lowpass');
    },
    bossPhase: function () {
      [196, 233, 277, 311].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.12, i * 0.06); });
      noise(0.5, 260, 1800, 0.12, 1);
    },
    bossDie: function () {
      tone(65, 1.6, 'sawtooth', 0.22, 0, 40);
      noise(1.2, 1800, 90, 0.2, 0.7, 'lowpass');
      [392, 466, 587, 698, 784].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.1, 0.25 + i * 0.1); });
    },
    thunder: function () { noise(0.35, 2600, 300, 0.14, 0.8); tone(90, 0.3, 'sine', 0.1, 0, 60); },
    open: function () { tone(392, 0.08, 'triangle', 0.16); tone(523, 0.1, 'triangle', 0.16, 0.05); },
    close: function () { tone(523, 0.08, 'triangle', 0.16); tone(370, 0.12, 'triangle', 0.16, 0.05); },
    back: function () { tone(330, 0.09, 'triangle', 0.14, 0, 260); },
    locked: function () { tone(180, 0.14, 'square', 0.12, 0, 150); tone(160, 0.14, 'square', 0.1, 0.1, 130); },
    win: function () {
      [294, 349, 440, 523, 587, 880].forEach(function (f, i) {
        tone(f, 0.24, 'triangle', 0.16, i * 0.11);
        tone(f * 0.5, 0.3, 'sine', 0.08, i * 0.11);
      });
    },
    lose: function () {
      [440, 392, 349, 294, 220].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.14, i * 0.16); });
      tone(110, 1.2, 'sine', 0.12, 0.3, 82);
    }
  };

  /* ---------------- 事件流 → 音效 ---------------- */
  function onEvents(events) {
    if (!A.ready && events.length) { if (!ensure()) return; }
    if (A.muted) return;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i], d = ev.data || {};
      switch (ev.type) {
        case 'swing': sfx.swing(d.step); break;
        case 'hit': if (d.armorClipped) sfx.armor(); else sfx.hit(d.crit); break;
        case 'reap': sfx.reap(); break;
        case 'kill': sfx.kill(d.elite, d.boss); if (d.boss) sfx.bossRoar(); break;
        case 'chargedStart': sfx.chargedStart(); break;
        case 'chargeReady': sfx.chargeReady(); break;
        case 'spin': sfx.spin(d.index || 0); break;
        case 'roll': sfx.roll(); break;
        case 'blink': sfx.blink(d.killed); break;
        case 'ultBoom': sfx.ult(); break;
        case 'playerHurt': sfx.hurt(); break;
        case 'playerDead': sfx.dead(); break;
        case 'energyFull': sfx.energyFull(); break;
        case 'comboBreak': break;
        case 'pickup': if (d.kind === 'heal') sfx.heal(); else sfx.energy(); break;
        case 'bossPhase': sfx.bossPhase(); break;
        case 'bossInterrupt': if (gate('interrupt', 120)) sfx.interrupt(); break;
        case 'bossStorm': case 'bossBolt': if (gate('thunder', 90)) sfx.thunder(); break;
        case 'bruteSlam': case 'bossSlam': if (gate('slam', 90)) sfx.thunder(); break;
        case 'waveStart': if (d.boss) sfx.bossRoar(); else sfx.wave(); break;
        case 'waveCleared': sfx.cleared(); break;
        case 'win': sfx.win(); break;
        case 'lose': sfx.lose(); break;
        case 'pointMark': sfx.tap(); break;
        case 'ui':
          var n = d.name;
          if (n === 'rules' || n === 'start' || n === 'open' || n === 'begin') sfx.open();
          else if (n === 'pause') sfx.open();
          else if (n === 'resume') sfx.close();
          else if (n === 'locked' || n === 'noEnergy') sfx.locked();
          else sfx.back();
          break;
        case 'scene': if (d.scene === 'title') sfx.back(); break;
        default: break;
      }
      if (d.combo && (d.combo === 10 || d.combo === 20 || d.combo === 40 || d.combo === 60)) sfx.combo(d.combo);
    }
  }

  /* ---------------- 背景音乐 ----------------
     menu：45 BPM 氛围铺底（低音 pad + 稀疏五声琶音），像军帐外的夜风。
     battle：126 BPM，D 弗里吉亚进行曲（太鼓 + 木质反拍 + 贝斯固定音型）。
     boss：140 BPM，加入持续震音低音与更密的金鼓。
     调度用 lookahead，与帧率解耦，掉帧不会缺拍。 */
  var SCALE = [50, 51, 53, 55, 57, 60, 62, 65, 67, 69];   /* D 弗里吉亚五声扩展 */
  var BATTLE_BASS = [38, -1, -1, 38, -1, -1, 43, -1, 38, -1, 41, -1, 38, -1, 45, 43];
  var MELODY = [69, -1, 67, -1, 65, -1, -1, 62, 60, -1, 62, -1, 65, -1, -1, -1];
  var BOSS_BASS = [38, 38, -1, 38, 39, -1, 38, 38, -1, 38, 44, -1, 38, 43, -1, 41];

  function bgmOsc(freq, t0, dur, type, vol, detune) {
    if (!live()) return;
    try {
      var o = A.ctx.createOscillator();
      var g = A.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (detune) o.detune.setValueAtTime(detune, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.25, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(A.bgmBus);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  /* 太鼓：低频下滑，做出「咚」的胸腔震动 */
  function drum(t0, f0, f1, dur, vol) {
    if (!live()) return;
    try {
      var o = A.ctx.createOscillator();
      var g = A.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(28, f1), t0 + dur * 0.7);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(A.bgmBus);
      o.start(t0);
      o.stop(t0 + dur + 0.04);
    } catch (e) {}
  }

  function drumStick(t0, vol) {
    if (!live()) return;
    try {
      var len = Math.max(32, Math.floor(A.ctx.sampleRate * 0.06));
      var buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = A.ctx.createBufferSource();
      src.buffer = buf;
      var f = A.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(2600, t0);
      var g = A.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      src.connect(f); f.connect(g); g.connect(A.bgmBus);
      src.start(t0);
    } catch (e) {}
  }

  function scheduleBattle(step, t) {
    var s = step % 16;
    var bar = Math.floor(step / 16) % 4;
    var boss = A.scene === 'boss';
    if (boss) {
      if (BOSS_BASS[s] > 0) drum(t, 130, 46, 0.16, 0.34);
      if (s % 4 === 2) drumStick(t, 0.07);
      if (s === 0) {
        bgmOsc(midiFreq(38), t, 0.42, 'sawtooth', 0.05, -8);
        bgmOsc(midiFreq(38), t, 0.42, 'sawtooth', 0.05, 9);
      }
    } else {
      if (s === 0 || s === 8) drum(t, 140, 48, 0.18, 0.3);
      if (s === 4 || s === 12) drumStick(t, 0.1);
      if (s % 4 === 2) drumStick(t, 0.04);
    }
    var bass = boss ? BOSS_BASS : BATTLE_BASS;
    if (bass[s] > 0) {
      bgmOsc(midiFreq(bass[s]), t, 0.16, 'triangle', 0.2);
      bgmOsc(midiFreq(bass[s]), t, 0.12, 'sawtooth', 0.045);
    }
    /* 旋律只在第 2、4 小节进，避免一直吵 */
    if ((bar === 1 || bar === 3) && MELODY[s] > 0) {
      bgmOsc(midiFreq(MELODY[s]), t, 0.2, 'triangle', 0.075);
    }
  }

  function scheduleMenu(step, t) {
    var s = step % 8;
    var bar = Math.floor(step / 8) % 4;
    if (s === 0) {
      var root = midiFreq(SCALE[bar * 2 % SCALE.length] - 12);
      bgmOsc(root, t, 2.4, 'sine', 0.075);
      bgmOsc(root * 1.5, t, 2.2, 'sine', 0.03);
      drum(t, 120, 44, 0.4, bar === 0 ? 0.2 : 0.1);
    }
    if (s % 2 === 1) {
      var n = SCALE[(step * 3) % SCALE.length] + 12;
      bgmOsc(midiFreq(n), t, 0.7, 'triangle', 0.045);
    }
  }

  function tick() {
    if (!A.ready || !A.scene) return;
    try {
      /* 切后台再回来 currentTime 已跳走：把相位拉回当下，防止一次性排爆音 */
      if (A.nextT < A.ctx.currentTime - 0.05) A.nextT = A.ctx.currentTime + 0.1;
      var battle = A.scene === 'battle' || A.scene === 'boss';
      var bpm = A.scene === 'boss' ? 140 : (A.scene === 'battle' ? 126 : 45);
      var division = battle ? 4 : 2;
      var stepDur = 60 / bpm / division;
      var loop = battle ? 64 : 32;
      var sched = battle ? scheduleBattle : scheduleMenu;
      var guard = 0;
      while (A.nextT < A.ctx.currentTime + 0.15 && guard++ < 64) {
        sched(A.step, A.nextT);
        A.step = (A.step + 1) % loop;
        A.nextT += stepDur;
      }
    } catch (e) {}
  }

  function setScene(scene) {
    if (A.scene === scene) return;
    A.scene = scene;
    A.step = 0;
    if (!ensure()) return;
    resume();
    try { A.nextT = A.ctx.currentTime + 0.1; } catch (e) {}
    if (!A.timer && typeof setInterval === 'function') {
      A.timer = setInterval(tick, 40);
    }
  }

  function setMuted(m) {
    A.muted = !!m;
    if (!A.muted) { ensure(); resume(); }
  }

  function toggleMuted() {
    setMuted(!A.muted);
    return A.muted;
  }

  function stop() {
    A.scene = null;
    if (A.timer && typeof clearInterval === 'function') { clearInterval(A.timer); A.timer = null; }
  }

  A.ensure = ensure;
  A.resume = resume;
  A.onEvents = onEvents;
  A.setScene = setScene;
  A.setMuted = setMuted;
  A.toggleMuted = toggleMuted;
  A.sfx = sfx;
  A.tone = tone;
  A.noise = noise;
  A.stop = stop;
  A.state = function () {
    return { ready: A.ready, muted: A.muted, scene: A.scene, step: A.step, hasCtx: !!A.ctx };
  };
  return A;
}

module.exports = { createAudio: createAudio, midiFreq: midiFreq, getAudioContextCtor: getAudioContextCtor };
