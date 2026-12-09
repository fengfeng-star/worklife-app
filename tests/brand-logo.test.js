'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const ROOT = path.join(__dirname, '..');
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('布丁狗1：侧边栏使用抠出的透明 PNG，白底已去除', () => {
  const img = path.join(ROOT, 'src', 'renderer', 'assets', 'pompompurin-cutout.png');
  assert.ok(fs.existsSync(img), '应保存抠图到资源目录');
  const png = PNG.sync.read(fs.readFileSync(img));
  const alphaAt = (x, y) => png.data[(y * png.width + x) * 4 + 3];
  assert.equal(alphaAt(0, 0), 0, '四角背景应透明');
  assert.ok(alphaAt(png.width >> 1, png.height >> 1) > 0, '布丁狗主体应保留');
  let transparent = 0;
  for (let i = 3; i < png.data.length; i += 4) if (png.data[i] === 0) transparent++;
  assert.ok(transparent / (png.width * png.height) > 0.2, '应有大块透明区域');
});

test('布丁狗2：侧边栏标题前渲染抠图，不再使用黄色方块伪元素', () => {
  const app = read('src/renderer/js/app.js');
  assert.match(app, /<img class="brand-logo" src="assets\/pompompurin-cutout\.png" alt="布丁狗">/, '标题前应显示抠图');
  const css = read('src/renderer/styles/app.css');
  assert.doesNotMatch(css, /\.sidebar h1::before/, '应移除原来的黄色方块');
  assert.match(css, /\.brand-logo\s*\{/, '应有布丁狗图片样式');
});

test('布丁狗3：生成多尺寸 ICO 应用图标', () => {
  const ico = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'assets', 'icon.ico'));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1, '应为 ICO 类型');
  const count = ico.readUInt16LE(4);
  assert.ok(count >= 5, '应包含多个尺寸');
  const sizes = [];
  const HEADER = 6;
  for (let i = 0; i < count; i++) {
    const entry = HEADER + i * 16;
    sizes.push(ico.readUInt8(entry) === 0 ? 256 : ico.readUInt8(entry));
    assert.equal(ico.readUInt16LE(entry + 6), 32, '应为 32 位带透明度图标');
    assert.ok(ico.readUInt32LE(entry + 8) > 0, '每个尺寸都应有图像数据');
  }
  assert.ok(sizes.includes(256) && sizes.includes(32), '应包含 256 与 32 尺寸');
  assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'build-assets.js')), '应保留可复现的生成脚本');
  assert.ok(require('../package.json').devDependencies.pngjs, '应登记生成脚本所需依赖');
});

test('布丁狗4：exe 安装包与窗口都使用布丁狗图标', () => {
  assert.match(read('electron-builder.yml'), /icon:\s*src\/renderer\/assets\/icon\.ico/, '打包应使用布丁狗图标');
  const main = read('src/main/index.js');
  assert.match(main, /icon:\s*path\.join\(/, '窗口应使用布丁狗图标');
  assert.match(main, /assets.*icon\.ico/, '图标路径应指向 icon.ico');
});

test('布丁狗5：运行时冒烟检查图片能加载', () => {
  const smoke = read('tests/smoke-main.js');
  assert.match(smoke, /logoLoaded/);
  assert.match(smoke, /naturalWidth>0/, '应确认图片真正加载完成');
  assert.match(read('tests/runtime.test.js'), /result\.logoLoaded/);
});
