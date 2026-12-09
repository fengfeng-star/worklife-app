'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const D = require('../src/renderer/js/domain');
const MODULE_PATH = path.join(ROOT, 'src', 'renderer', 'js', 'modules', 'countdown.js');

// 用最小 DOM 桩真实执行模块 render，检查生成的 HTML 结构
function renderHtml(state) {
  const container = {
    innerHTML: '',
    querySelector() { return { addEventListener() {} }; },
    querySelectorAll() { return []; }
  };
  global.window = {
    Domain: D,
    Utils: { escapeHtml: s => String(s == null ? '' : s) },
    Store: { commit() {}, getState() { return state; } },
    Modules: {}
  };
  delete require.cache[require.resolve(MODULE_PATH)];
  require(MODULE_PATH);
  global.window.Modules.countdown.render(container, state);
  delete global.window;
  return container.innerHTML;
}

test('倒数日单位9：天数与“天后”紧邻成组，不再漂到行尾', () => {
  const state = {
    countdowns: [
      { id: 'a', name: '考研', date: '2026-12-19' },
      { id: 'b', name: '生日', date: '2026-12-01' }
    ]
  };
  const html = renderHtml(state);
  assert.match(html, /<div class="cd-unit-group"><div class="cd-num">\d+<\/div><span class="cd-unit">天后<\/span><\/div>/);
  assert.match(html, /<div class="cd-unit-group"><div class="cd-num past">\d+<\/div><span class="cd-unit">天前<\/span><\/div>/);
  assert.doesNotMatch(html, /<\/div>\s*<span class="small muted">天后<\/span>/, '不应再把天后单独放行尾');
  assert.ok(html.indexOf('天后') < html.indexOf('<strong>'), '天后应出现在名称之前，和天数贴在一起');
});

test('倒数日单位10：天数单位有独立样式', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles', 'app.css'), 'utf8');
  assert.match(css, /\.cd-unit-group\s*\{/, '应有天数+单位容器样式');
  assert.match(css, /\.cd-unit\s*\{/, '应有单位文字样式');
});
