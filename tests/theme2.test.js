'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('主题2-1：浅色主题使用淡黄色参考色系', () => {
  const css = read('src/renderer/styles/base.css');
  assert.match(css, /--bg:\s*#fdf9ec/, '背景应为淡黄');
  assert.match(css, /--accent:\s*#d9a521/, '主色应为黄色系');
  assert.match(css, /#f7e8bd/, '应保留参考色注释');
  assert.doesNotMatch(css, /#dc7096/, '不应再有粉色主色');
});

test('主题2-2：提供深色模式变量集合', () => {
  const css = read('src/renderer/styles/base.css');
  assert.match(css, /body\.theme-dark\s*\{/, '应有深色模式选择器');
  const darkBlock = css.split('body.theme-dark')[1].split('}')[0];
  assert.match(darkBlock, /--bg:\s*#1c1b17/, '深色背景应为暗色');
  assert.match(darkBlock, /--text:\s*#efe7cf/, '深色模式文字应为浅色');
});

test('主题2-3：样式表不再残留硬编码粉色', () => {
  const css = read('src/renderer/styles/app.css');
  assert.doesNotMatch(css, /#d9608b|#e980a4|#f3a8c0|#dc7096|#bd4d76/, '不应残留粉色硬编码');
  assert.match(css, /var\(--accent\)/, '应使用 CSS 变量');
});

test('主题2-4：数据结构包含主题偏好并兼容旧数据', () => {
  const store = require('../src/main/store');
  const data = store.defaultData();
  assert.equal(data.preferences.theme, 'light');
  const merged = store.readData; // 存在即可，合并逻辑在下方用临时目录验证
  assert.equal(typeof merged, 'function');
});

test('主题2-5：读取旧数据能补齐主题偏好', () => {
  const store = require('../src/main/store');
  const fs2 = fs, os = require('os'), path2 = path;
  const dir = fs2.mkdtempSync(path2.join(os.tmpdir(), 'theme-pref-'));
  const target = path2.join(dir, 'worklife.json');
  fs2.writeFileSync(target, JSON.stringify({ version: 1, quickNotes: [] }), 'utf8');
  const loaded = store.readData(target);
  assert.equal(loaded.preferences.theme, 'light');
});

test('主题2-6：应用启动时读取偏好并暴露切换函数', () => {
  const app = read('src/renderer/js/app.js');
  assert.match(app, /function applyTheme/);
  assert.match(app, /function setTheme/);
  assert.match(app, /data\.preferences && data\.preferences\.theme/, '启动时应读取主题偏好');
  assert.match(app, /classList\.toggle\('theme-dark'/, '应切换深色类名');
  assert.match(app, /setTheme,/ , '应暴露 setTheme');
});

test('主题2-7：设置页提供浅色/深色切换入口', () => {
  const settings = read('src/renderer/js/modules/settings.js');
  assert.match(settings, /theme-light/);
  assert.match(settings, /theme-dark/);
  assert.match(settings, /global\.App\.setTheme/);
  assert.match(settings, /外观主题/);
});

test('主题2-8：主题切换通过 commit 持久化', () => {
  const app = read('src/renderer/js/app.js');
  const seg = app.split('function setTheme')[1].split('global.App =')[0];
  assert.match(seg, /Store\.commit/, '切换主题应写盘');
  assert.match(seg, /preferences\.theme/);
});
