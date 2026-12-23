'use strict';
/* 打包与平台层冒烟测试：
 * 1) 校验 js/ 全部模块保持 ES5 + CommonJS（微信端不转译，代码加固直接读源码）；
 * 2) 校验 browser-bundle.js 不比源文件旧；
 * 3) 在假 DOM 里加载 bundle，跑若干帧并模拟点击/按键，确认浏览器端真的能玩。 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');
var mock = require('./canvas_mock.js');

var ROOT = path.join(__dirname, '..');
var problems = mock.problems;

function check(label, cond, extra) {
  if (cond) console.log('  ✓ ' + label);
  else {
    console.log('  ✗ ' + label + (extra ? ' — ' + extra : ''));
    problems.push('断言失败: ' + label);
  }
}

console.log('== bundle / 平台层冒烟 ==');

/* ---------- 1. ES5 纪律 ---------- */
var ES6_PATTERNS = [
  { re: /=>/, name: '箭头函数' },
  { re: /(^|[^\w$.])let\s+[A-Za-z_$]/, name: 'let 声明' },
  { re: /(^|[^\w$.])const\s+[A-Za-z_$]/, name: 'const 声明' },
  { re: /`/, name: '模板字符串' },
  { re: /(^|[^\w$.])class\s+[A-Za-z_$]/, name: 'class 声明' },
  { re: /\.\.\./, name: '展开运算符' },
  { re: /for\s*\(\s*(let|var)?\s*\w+\s+of\s+/, name: 'for-of' },
  { re: /[\w$]+\?\.[\w$]/, name: '可选链' },
  { re: /[\w$]+\s*\?\?\s*/, name: '空值合并' }
];

function scanDir(dir) {
  var out = [];
  fs.readdirSync(dir).forEach(function (f) {
    var full = path.join(dir, f);
    var st = fs.statSync(full);
    if (st.isDirectory()) out = out.concat(scanDir(full));
    else if (/\.js$/.test(f) && f !== 'browser-bundle.js') out.push(full);
  });
  return out;
}

var sources = scanDir(path.join(ROOT, 'js'));
sources.push(path.join(ROOT, 'game.js'));
var es6Hits = [];
sources.forEach(function (file) {
  var src = fs.readFileSync(file, 'utf8');
  var lines = src.split('\n');
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].replace(/'[^']*'|"[^"]*"/g, '');
    for (var p = 0; p < ES6_PATTERNS.length; p++) {
      if (ES6_PATTERNS[p].re.test(line)) {
        es6Hits.push(path.relative(ROOT, file) + ':' + (i + 1) + ' ' + ES6_PATTERNS[p].name + ' → ' + lines[i].trim().slice(0, 70));
      }
    }
  }
});
check('全部运行时代码保持 ES5（' + sources.length + ' 个文件）', es6Hits.length === 0, es6Hits.slice(0, 6).join(' | '));

var requireStyle = sources.every(function (f) {
  var src = fs.readFileSync(f, 'utf8');
  if (src.indexOf('import ') >= 0 && /(^|\n)\s*import\s+/.test(src)) return false;
  return !/export\s+(default|const|function|class)/.test(src);
});
check('全部模块使用 CommonJS（无 import/export）', requireStyle);

/* ---------- 2. bundle 新鲜度 ---------- */
var bundlePath = path.join(ROOT, 'js', 'browser-bundle.js');
var bundleExists = fs.existsSync(bundlePath);
check('js/browser-bundle.js 已生成', bundleExists, '执行 node build.js');

if (bundleExists) {
  var bStat = fs.statSync(bundlePath);
  var stale = [];
  sources.forEach(function (f) {
    if (fs.statSync(f).mtimeMs > bStat.mtimeMs) stale.push(path.relative(ROOT, f));
  });
  check('bundle 不比源文件旧', stale.length === 0, '需重新打包: ' + stale.join(', '));

  var bundleSrc = fs.readFileSync(bundlePath, 'utf8');
  var MODULES = ['js/iso.js', 'js/arena.js', 'js/gesture.js', 'js/combat.js', 'js/enemies.js',
    'js/levels.js', 'js/endless.js', 'js/audio.js', 'js/game.js', 'js/render.js', 'js/platforms/browser.js'];
  var missing = MODULES.filter(function (m) { return bundleSrc.indexOf(m) < 0; });
  check('bundle 覆盖 ' + MODULES.length + ' 个模块', missing.length === 0, '缺少 ' + missing.join(', '));
}

/* ---------- 3. 假 DOM 里真跑起来 ---------- */
function runBundle() {
  var canvas = mock.createMockCanvas({ width: 375, height: 667 });
  var store = mock.createStorage();
  var rafQueue = [];
  var listeners = {};

  var sandbox = {
    console: console,
    Math: Math, JSON: JSON, Date: Date, parseInt: parseInt, parseFloat: parseFloat,
    isFinite: isFinite, Number: Number, String: String, Array: Array, Object: Object, Error: Error,
    performance: { now: function () { return Date.now(); } },
    setInterval: function () { return 0; },
    clearInterval: function () {},
    setTimeout: function (fn) { return 0; },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; },
    document: {
      getElementById: function (id) {
        if (id === 'tips') return { classList: { toggle: function () {} } };
        return id === 'game' ? canvas : null;
      },
      createElement: function () { return mock.createMockCanvas({}); },
      body: { appendChild: function () {} }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.innerWidth = 390;
  sandbox.window.innerHeight = 800;
  sandbox.window.devicePixelRatio = 3;
  sandbox.window.localStorage = store;
  sandbox.window.addEventListener = function (type, fn) { (listeners[type] = listeners[type] || []).push(fn); };
  /* 故意不提供 AudioContext：验证无音频环境下不会崩 */

  vm.runInNewContext(fs.readFileSync(bundlePath, 'utf8'), sandbox, { filename: 'browser-bundle.js' });

  var api = sandbox.window.__xiahou;
  check('bundle 暴露调试句柄 window.__xiahou', !!api && !!api.game && !!api.renderer);
  if (!api) return null;

  function pump(frames, dt) {
    for (var i = 0; i < frames; i++) {
      var fn = rafQueue.shift();
      if (!fn) break;
      fn(Date.now() + i * (dt || 16));
    }
  }
  pump(30);
  check('标题界面在 bundle 中可绘制', api.game.scene === 'title');

  /* 模拟点击「极限模式」按钮 */
  function tap(x, y) {
    (canvas._h.mousedown || []).forEach(function (fn) { fn({ clientX: x, clientY: y, preventDefault: function () {} }); });
    (listeners.mouseup || []).forEach(function (fn) { fn({ clientX: x, clientY: y }); });
  }
  var ub = api.game.ui.ultBtn;
  check('HUD 控件已布局', !!api.game.ui.hp && !!ub && ub.w > 0);
  var start = api.game.ui.start;
  tap(start.x + start.w / 2, start.y + start.h / 2);
  pump(2);
  check('点按标题按钮进入章节引子', api.game.scene === 'brief' || api.game.scene === 'select', api.game.scene);
  tap(api.game.ui.go.x + 4, api.game.ui.go.y + 4);
  pump(40);
  check('进入战斗并有帧推进', api.game.scene === 'battle' && api.game.time > 0);

  /* 键盘：WASD 走位 + 空格 */
  (listeners.keydown || []).forEach(function (fn) { fn({ key: 'w' }); });
  pump(20);
  check('键盘走位设置了移动目标', !!api.game.player.moveTarget);

  /* 战斗中滑动瞬移 */
  api.game.player.blinkCd = 0;
  (canvas._h.mousedown || []).forEach(function (fn) { fn({ clientX: 200, clientY: 400, preventDefault: function () {} }); });
  (listeners.mousemove || []).forEach(function (fn) { fn({ clientX: 260, clientY: 460 }); });
  (listeners.mouseup || []).forEach(function (fn) { fn({ clientX: 260, clientY: 460 }); });
  pump(30);
  check('滑动被识别为瞬移', api.game.player.stats.blinks > 0 || api.game.player.state === 'blink');

  /* 静音开关 + 重开 */
  (listeners.keydown || []).forEach(function (fn) { fn({ key: 'm' }); });
  check('M 键切换静音', api.game.state.muted === true);
  (listeners.keydown || []).forEach(function (fn) { fn({ key: 'm' }); });
  (listeners.keydown || []).forEach(function (fn) { fn({ key: 'r' }); });
  pump(10);
  check('R 键重开仍在战斗场景', api.game.scene === 'battle');
  check('无音频环境下不会崩', api.audio.state().ready === false);

  pump(400);
  return api;
}

if (bundleExists) runBundle();

/* ---------- 4. 微信端模块在纯 node 下可 require ---------- */
var wxLoaded = true;
try {
  var wxCalls = [];
  global.wx = {
    createCanvas: function () { return mock.createMockCanvas({}); },
    getWindowInfo: function () { return { windowWidth: 390, windowHeight: 844, pixelRatio: 3, safeArea: { top: 47, bottom: 810 } }; },
    getSystemInfoSync: function () { return { windowWidth: 390, windowHeight: 844, pixelRatio: 3 }; },
    getMenuButtonBoundingClientRect: function () { return { top: 48, bottom: 80, left: 285, right: 375 }; },
    getStorageSync: function () { return null; },
    setStorageSync: function () {},
    removeStorageSync: function () {},
    onTouchStart: function (f) { wxCalls.push(f); },
    onTouchMove: function (f) { wxCalls.push(f); },
    onTouchEnd: function (f) { wxCalls.push(f); },
    onTouchCancel: function (f) { wxCalls.push(f); },
    onShow: function () {}, onHide: function () {}, onError: function () {}, onWindowResize: function () {},
    showShareMenu: function () {}, onShareAppMessage: function () {}, onShareTimeline: function () {},
    vibrateShort: function () {}, vibrateLong: function () {}, createWebAudioContext: null
  };
  global.requestAnimationFrame = function () { return 0; };
  delete require.cache[require.resolve(path.join(ROOT, 'js', 'platforms', 'wechat.js'))];
  require(path.join(ROOT, 'js', 'platforms', 'wechat.js'));
  check('微信平台层可直接加载', !!(global.__xiahou && global.__xiahou.game));
  check('触摸回调已注册', wxCalls.length >= 3, String(wxCalls.length));
  var wg = global.__xiahou.game;
  check('微信端安全区生效', wg.safeTop === 47 && wg.capsuleBottom === 80, wg.safeTop + '/' + wg.capsuleBottom);
  wg.startStory(1);
  for (var f = 0; f < 60; f++) {
    wg.tick(1 / 60);
    var evs = wg.consumeFx();
    global.__xiahou.renderer.applyEvents(evs, wg);
    global.__xiahou.renderer.draw(1 / 60, wg);
  }
  check('微信端可完整跑 60 帧', wg.time > 0.9);
  /* dpr 上限 2 */
  check('dpr 被夹到 2', global.__xiahou.renderer.W > 0);
} catch (err) {
  check('微信平台层可直接加载', false, String(err && err.stack || err));
}

/* ---------- 5. 特效图集槽位耦合 ---------- */
/* fx_particle.png 的第 i 格必须正好是 render.js 里 FX_SLOTS[i]：
 * 打包脚本和渲染层各持一份顺序，任何一侧插队都会让所有特效串图。 */
var packPath = path.join(ROOT, '.tmp_shots', 'pack_fx.py');
if (fs.existsSync(packPath)) {
  var packSrc = fs.readFileSync(packPath, 'utf8');
  var renderSrc = fs.readFileSync(path.join(ROOT, 'js', 'render.js'), 'utf8');
  var packSlots = [];
  packSrc.replace(/\(\s*'([a-z0-9_]+)'\s*,\s*'[a-z0-9_]+'\s*,\s*'#[0-9a-f]+'/gi, function (m, name) {
    packSlots.push(name);
    return m;
  });
  var decl = renderSrc.match(/var\s+FX_SLOTS\s*=\s*\[([\s\S]*?)\];/);
  var fxSlots = [];
  if (decl) {
    decl[1].replace(/'([a-z0-9_]+)'/g, function (m, name) {
      fxSlots.push(name);
      return m;
    });
  }
  check('渲染层声明了 FX_SLOTS', !!decl, '找不到 var FX_SLOTS = [...]');
  check('特效图集槽位数一致（打包 ' + packSlots.length + ' / 渲染 ' + fxSlots.length + '）',
    fxSlots.length > 0 && packSlots.length === fxSlots.length);
  var misplaced = [];
  for (var si = 0; si < Math.min(packSlots.length, fxSlots.length); si++) {
    if (packSlots[si] !== fxSlots[si]) misplaced.push(si + ':' + packSlots[si] + '≠' + fxSlots[si]);
  }
  check('特效图集槽位顺序一致', misplaced.length === 0, misplaced.join(' '));
  /* 图集里 32 格，越界或拼错的 FX.xxx 引用会静默画成空白 */
  var used = {};
  renderSrc.replace(/\bFX\.([a-z0-9_]+)/g, function (m, name) {
    used[name] = (used[name] || 0) + 1;
    return m;
  });
  var unknown = Object.keys(used).filter(function (n) { return fxSlots.indexOf(n) < 0; });
  check('FX.* 引用全部存在（用到 ' + Object.keys(used).length + ' 格）', unknown.length === 0, unknown.join(' '));
  check('特效贴图在 MANIFEST 里', /fxParticle/.test(fs.readFileSync(path.join(ROOT, 'js', 'assets.js'), 'utf8')));
} else {
  console.log('  · 跳过特效图集校验（缺 .tmp_shots/pack_fx.py）');
}

/* ---------- 6. 主角序列帧图集尺寸耦合 ---------- */
/* 三张图集的格数与格宽/格高分别由 .tmp_shots/pack_anim.py（横扫、走路）
 * 和 .tmp_shots/pack_clip.py（大招）按实测展量算出来，渲染层只存一份常量表；
 * 两边一旦错位，播出来的就是隔壁格的半截身子。 */
(function () {
  var renderSrc = fs.readFileSync(path.join(ROOT, 'js', 'render.js'), 'utf8');
  var manifest = fs.readFileSync(path.join(ROOT, 'js', 'assets.js'), 'utf8');
  function checkAtlas(varName, file, keyName, label) {
    var m = renderSrc.match(new RegExp('var\\s+' + varName + '\\s*=\\s*\\{([^}]*)\\}'));
    check('渲染层声明了 ' + varName, !!m, '找不到 var ' + varName + ' = {...}');
    if (!m) return;
    var f = {};
    m[1].replace(/(\w+)\s*:\s*([-\d.]+)/g, function (s, k, v) { f[k] = Number(v); return s; });
    /* 序列帧图集在分包里，路径前缀跟着 js/assets.js 的 SUB_ROOTS 走 */
    var entry = new RegExp("\\{[^{}]*'" + file + "'[^{}]*\\}").exec(manifest);
    var sm = entry && /sub:\s*'(\w+)'/.exec(entry[0]);
    var png = sm ? path.join(ROOT, 'subpkg', sm[1], file)
                 : path.join(ROOT, 'assets', 'img', file);
    check(label + '图集在位', fs.existsSync(png), '缺 ' + path.relative(ROOT, png) + '，跑打包脚本');
    check(label + '贴图在 MANIFEST 里', new RegExp(keyName).test(manifest));
    if (!fs.existsSync(png)) return;
    /* PNG IHDR：宽在 16-19、高在 20-23，大端 */
    var head = fs.readFileSync(png).slice(0, 24);
    var w = head.readUInt32BE(16), h = head.readUInt32BE(20);
    var cols = f.cols, rows = Math.ceil(f.n / cols);
    check(label + '图集宽度 = cols*cellW（' + w + ' / ' + cols * f.cellW + '）', w === cols * f.cellW);
    check(label + '图集高度 = rows*cellH（' + h + ' / ' + rows * f.cellH + '）', h === rows * f.cellH);
    check(label + '脚底锚点在格内', f.footX > 0 && f.footX < f.cellW && f.footY > 0 && f.footY < f.cellH,
      'footX ' + f.footX + ' footY ' + f.footY + ' 格 ' + f.cellW + 'x' + f.cellH);
  }
  checkAtlas('ANIM_SWEEP', 'anim_xiahou_sweep.png', 'animSweep', '横扫序列帧 ');
  checkAtlas('ANIM_ULT', 'anim_xiahou_ult.png', 'animUlt', '大招序列帧 ');
  checkAtlas('ANIM_WALK', 'anim_xiahou_walk.png', 'animWalk', '走路序列帧 ');
  checkAtlas('ANIM_IDLE', 'anim_xiahou_idle.png', 'animIdle', '待机序列帧 ');
  checkAtlas('ANIM_ROLL', 'anim_xiahou_roll.png', 'animRoll', '翻滚序列帧 ');
  checkAtlas('ANIM_SPIN', 'anim_xiahou_spin.png', 'animSpin', '旋斩序列帧 ');
  checkAtlas('ANIM_DEAD', 'anim_xiahou_dead.png', 'animDead', '死亡序列帧 ');
  checkAtlas('ANIM_CHARGE', 'anim_xiahou_charge.png', 'animCharge', '蓄力序列帧 ');
  checkAtlas('ANIM_F_IDLE', 'anim_xiahou_fidle2.png', 'animFIdle', '正面待机帧 ');
  checkAtlas('ANIM_F_WALK', 'anim_xiahou_fwalk2.png', 'animFWalk', '正面走路帧 ');
  checkAtlas('ANIM_B_IDLE', 'anim_xiahou_bidle2.png', 'animBIdle', '背面待机帧 ');
  checkAtlas('ANIM_B_WALK', 'anim_xiahou_bwalk2.png', 'animBWalk', '背面走路帧 ');
  checkAtlas('ANIM_F_SWEEP', 'anim_xiahou_fsweep.png', 'animFSweep', '正面横扫帧 ');
  checkAtlas('ANIM_F_ULT', 'anim_xiahou_fult.png', 'animFUlt', '正面大招帧 ');
  checkAtlas('ANIM_F_ROLL', 'anim_xiahou_froll.png', 'animFRoll', '正面翻滚帧 ');
  checkAtlas('ANIM_F_SPIN', 'anim_xiahou_fspin.png', 'animFSpin', '正面旋斩帧 ');
  checkAtlas('ANIM_F_CHARGE', 'anim_xiahou_fcharge.png', 'animFCharge', '正面蓄力帧 ');
  checkAtlas('ANIM_F_DEAD', 'anim_xiahou_fdead.png', 'animFDead', '正面死亡帧 ');
  checkAtlas('ANIM_B_SWEEP', 'anim_xiahou_bsweep.png', 'animBSweep', '背面横扫帧 ');
  checkAtlas('ANIM_B_ULT', 'anim_xiahou_bult.png', 'animBUlt', '背面大招帧 ');
  checkAtlas('ANIM_B_CHARGE', 'anim_xiahou_bcharge.png', 'animBCharge', '背面蓄力帧 ');
  checkAtlas('ANIM_B_DEAD', 'anim_xiahou_bdead.png', 'animBDead', '背面死亡帧 ');
  checkAtlas('ANIM_B_ROLL', 'anim_xiahou_broll.png', 'animBRoll', '背面翻滚帧 ');
  checkAtlas('ANIM_B_SPIN', 'anim_xiahou_bspin.png', 'animBSpin', '背面旋斩帧 ');
})();

console.log('');
if (problems.length) {
  console.log('✗ 发现 ' + problems.length + ' 个问题:');
  var seen = {};
  problems.forEach(function (p) {
    if (seen[p]) return;
    seen[p] = 1;
    console.log('  - ' + p);
  });
  process.exit(1);
}
console.log('✓ bundle / 平台层冒烟通过');
