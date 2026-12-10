'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ico = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'assets', 'icon.ico'));
const count = ico.readUInt16LE(4);
const entries = [];
for (let i = 0; i < count; i++) {
  const entry = 6 + i * 16;
  entries.push(ico.subarray(ico.readUInt32LE(entry + 12), ico.readUInt32LE(entry + 12) + ico.readUInt32LE(entry + 8)));
}

test('exe图标1：绿色版 exe 已写入布丁狗图标', () => {
  const exe = fs.readFileSync(path.join(ROOT, 'dist', 'win-unpacked', '个人工作台.exe'));
  entries.forEach((png, i) => assert.ok(exe.includes(png), `exe 缺少第 ${i + 1} 个图标尺寸`));
});

test('exe图标2：安装版 exe 已写入布丁狗图标', () => {
  const installer = fs.readFileSync(path.join(ROOT, 'dist', '个人工作台 Setup 1.0.0.exe'));
  entries.forEach((png, i) => assert.ok(installer.includes(png), `安装包缺少第 ${i + 1} 个图标尺寸`));
});

test('exe图标3：打包后自动写入图标的脚本已配置', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.postbuild, 'node tools/set-exe-icon.js');
  assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'set-exe-icon.js')));
});
