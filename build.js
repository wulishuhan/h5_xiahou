/* 浏览器打包脚本：把 ES5 CommonJS 模块拼成单个 js/browser-bundle.js
 * 用法：node build.js   （修改 js/ 下任意文件后都需要重新执行）
 * 说明：微信小游戏端不做打包，game.js 直接 require 源码，因此所有模块必须保持 ES5 + CommonJS。 */
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = __dirname;

var MODULES = [
  'js/iso.js',
  'js/arena.js',
  'js/gesture.js',
  'js/combat.js',
  'js/enemies.js',
  'js/levels.js',
  'js/endless.js',
  'js/upgrade.js',
  'js/blessings.js',
  'js/ally.js',
  'js/magatama.js',
  'js/anim-meta.js',
  'js/audio.js',
  'js/assets.js',
  'js/rig.js',
  'js/game.js',
  'js/render.js',
  'js/platforms/browser.js'
];

var OUT = 'js/browser-bundle.js';

var LOADER = [
  '/* 自动生成，请勿手改：由 node build.js 产出 */',
  '(function (global) {',
  '"use strict";',
  'var __defs = {};',
  'var __cache = {};',
  // 相对路径按调用模块所在目录解析，键统一为 "js/xxx.js" 形式
  'function __resolve(fromFile, request) {',
  '  var clean = String(request).replace(/\\\\/g, "/");',
  '  if (clean.charAt(0) !== ".") return clean;',
  '  var baseDir = fromFile.indexOf("/") >= 0 ? fromFile.slice(0, fromFile.lastIndexOf("/")) : "";',
  '  var parts = (baseDir ? baseDir + "/" + clean : clean).split("/");',
  '  var out = [];',
  '  for (var i = 0; i < parts.length; i++) {',
  '    var p = parts[i];',
  '    if (p === "." || p === "") continue;',
  '    if (p === "..") { out.pop(); continue; }',
  '    out.push(p);',
  '  }',
  '  return out.join("/");',
  '}',
  'function __require(fromFile, request) {',
  '  var key = __resolve(fromFile, request);',
  '  if (__cache[key]) return __cache[key].exports;',
  '  if (!__defs[key]) throw new Error("[bundle] 缺少模块: " + key);',
  '  var mod = { exports: {} };',
  '  __cache[key] = mod;',
  '  __defs[key](mod, mod.exports, function (r) { return __require(key, r); });',
  '  return mod.exports;',
  '}'
].join('\n');

var FOOTER = [
  'global.__xiahou_require = __require;',
  '__require("", "js/platforms/browser.js");',
  '})(typeof globalThis !== "undefined" ? globalThis : window);',
  ''
].join('\n');

function build() {
  var chunks = [LOADER];
  for (var i = 0; i < MODULES.length; i++) {
    var file = MODULES[i];
    var full = path.join(ROOT, file);
    if (!fs.existsSync(full)) throw new Error('缺少源文件 ' + file);
    chunks.push('__defs[' + JSON.stringify(file) + '] = function (module, exports, require) {');
    chunks.push(fs.readFileSync(full, 'utf8'));
    chunks.push('};');
  }
  chunks.push(FOOTER);

  var text = chunks.join('\n');
  fs.writeFileSync(path.join(ROOT, OUT), text, 'utf8');
  console.log('[build] 写入 ' + OUT + ' (' + (Buffer.byteLength(text, 'utf8') / 1024).toFixed(1) +
    ' KB, ' + MODULES.length + ' 个模块)');
}

build();
