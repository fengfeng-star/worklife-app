'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const base = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles', 'base.css'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles', 'app.css'), 'utf8');

function cssVar(name) {
  const m = new RegExp(`--${name}\\s*:\\s*([^;]+);`).exec(base);
  assert.ok(m, `base.css 应定义 --${name}`);
  return m[1].trim();
}

function rgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  assert.ok(m, `${hex} 应为 6 位十六进制颜色`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex) {
  const channels = rgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

test('改进1-主题：主色为黄色系而非旧的蓝色或粉色', () => {
  const accent = cssVar('accent');
  const [r, g, b] = rgb(accent);
  assert.ok(r > b && g > b, `主色应为黄色系（红、绿分量高于蓝），实际 ${accent}`);
  assert.notEqual(accent.toLowerCase(), '#3f6fb5', '不应保留旧的蓝色主色');
  assert.notEqual(accent.toLowerCase(), '#dc7096', '不应保留旧的粉色主色');
});

test('改进1-主题：浅色背景配深色文字，对比度足够', () => {
  const bg = luminance(cssVar('bg'));
  const text = luminance(cssVar('text'));
  assert.ok(bg > 0.85, '页面背景应为浅色');
  assert.ok(text < 0.15, '正文应为深色以保证可读');
  assert.ok(bg - text > 0.7, '背景与文字应有足够亮度差');
});

test('改进1-主题：辅助色统一在黄色系内', () => {
  for (const name of ['accent-soft', 'accent-deep', 'border']) {
    const [r, g, b] = rgb(cssVar(name));
    assert.ok(r >= b && g >= b, `--${name} 不应偏蓝，实际 ${cssVar(name)}`);
  }
});

test('改进1-设计感：卡片、按钮、导航具备阴影与过渡层次', () => {
  assert.match(app, /\.card:hover\s*\{[^}]*box-shadow/, '卡片应有悬停阴影');
  assert.match(app, /\.nav-item\.active\s*\{[^}]*box-shadow/, '选中导航应有视觉强调');
  assert.match(app, /\.stat:hover\s*\{[^}]*transform/, '统计卡应有悬停反馈');
  assert.match(app, /transition:/, '交互元素应有过渡动效');
});

test('改进1-设计感：主按钮与进度条使用渐变', () => {
  assert.match(app, /\.btn-primary\s*\{[^}]*linear-gradient/, '主按钮应为渐变底色');
  assert.match(app, /\.bar-fill\s*\{[^}]*linear-gradient/, '进度条应为渐变填充');
});

test('改进1-主题：样式表仍覆盖原有关键组件', () => {
  ['.sidebar', '.nav-item', '.card', '.stat-grid', '.week-grid', '.modal', '.calendar-pop']
    .forEach(selector => assert.ok(app.includes(selector), `应保留 ${selector} 样式`));
});
