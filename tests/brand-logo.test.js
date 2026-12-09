'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('布丁狗1：侧边栏图标资源是真实 PNG 图片', () => {
  const img = path.join(ROOT, 'src', 'renderer', 'assets', 'pompompurin.png');
  assert.ok(fs.existsSync(img), '应保存布丁狗图片到资源目录');
  const buf = fs.readFileSync(img);
  assert.equal(buf.subarray(1, 4).toString(), 'PNG', '应是 PNG 格式');
  assert.ok(buf.readUInt32BE(16) > 0 && buf.readUInt32BE(20) > 0, '图片尺寸应有效');
});

test('布丁狗2：侧边栏标题前渲染布丁狗，不再使用黄色方块伪元素', () => {
  const app = read('src/renderer/js/app.js');
  assert.match(app, /<img class="brand-logo" src="assets\/pompompurin\.png" alt="布丁狗">/, '标题前应显示布丁狗图片');
  const css = read('src/renderer/styles/app.css');
  assert.doesNotMatch(css, /\.sidebar h1::before/, '应移除原来的黄色方块');
  assert.match(css, /\.brand-logo\s*\{/, '应有布丁狗图片样式');
});

test('布丁狗3：运行时冒烟检查图片能加载', () => {
  const smoke = read('tests/smoke-main.js');
  assert.match(smoke, /logoLoaded/);
  assert.match(smoke, /naturalWidth>0/, '应确认图片真正加载完成');
  const runtime = read('tests/runtime.test.js');
  assert.match(runtime, /result\.logoLoaded/);
});
