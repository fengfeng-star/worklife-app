'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const D = require('../src/renderer/js/domain');
const store = require('../src/main/store');
const MODULE_PATH = path.join(ROOT, 'src', 'renderer', 'js', 'modules', 'dashboard.js');
const DAY = '2026-12-09';

// 用最小 DOM 桩真实执行首页 render，捕获生成的 HTML 与按钮点击行为
function renderDashboard(state) {
  const handlers = {};
  const moodButtons = D.MOOD_OPTIONS.map(o => ({
    dataset: { mood: o.id },
    addEventListener(type, fn) { if (type === 'click') handlers[o.id] = fn; }
  }));
  const container = {
    innerHTML: '',
    querySelector() { return { addEventListener() {} }; },
    querySelectorAll(selector) {
      return selector === '[data-mood]' ? moodButtons : [];
    }
  };
  let draft = null;
  global.window = {
    Domain: D,
    DateNav: { getDay() { return DAY; }, html() { return ''; }, bind() {} },
    Utils: { escapeHtml: s => String(s == null ? '' : s) },
    Store: {
      getState() { return state; },
      commit(mutator) {
        draft = draft || JSON.parse(JSON.stringify(state));
        mutator(draft);
        return Promise.resolve(true);
      }
    },
    Modules: {}
  };
  delete require.cache[require.resolve(MODULE_PATH)];
  require(MODULE_PATH);
  global.window.Modules.dashboard.render(container, state);
  delete global.window;
  return { html: container.innerHTML, handlers, draft: () => draft };
}

test('今日状态1：内置开心、emo、沉思等选项并按日期读取', () => {
  const labels = D.MOOD_OPTIONS.map(o => o.label);
  ['开心', 'emo', '沉思'].forEach(label => assert.ok(labels.includes(label), `应包含 ${label}`));
  const state = { moods: { '2026-12-09': 'emo' } };
  assert.equal(D.moodForDay(state, '2026-12-09'), 'emo');
  assert.equal(D.moodForDay(state, '2026-12-08'), '');
  assert.equal(D.moodForDay({}, '2026-12-09'), '');
});

test('今日状态2：数据结构含 moods，旧数据也能兼容', () => {
  assert.deepEqual(store.defaultData().moods, {});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mood-data-'));
  const target = path.join(dir, 'worklife.json');
  fs.writeFileSync(target, JSON.stringify({ version: 1, quickNotes: [] }), 'utf8');
  const loaded = store.readData(target);
  assert.deepEqual(loaded.moods, {});
});

test('今日状态3：首页右侧渲染状态选择框并高亮已选心情', () => {
  const state = { quickNotes: [], todayTasks: [], countdowns: [], moods: { [DAY]: 'emo' } };
  const { html } = renderDashboard(state);
  assert.match(html, /class="card mood-card"/, '首页应有状态卡片');
  assert.match(html, /今日状态/);
  assert.equal((html.match(/data-mood="/g) || []).length, D.MOOD_OPTIONS.length);
  assert.match(html, /class="mood-option active" data-mood="emo"/, '已选心情应高亮');
  assert.match(html, /已记录：emo/);
});

test('今日状态4：点击心情写入当天数据，再点一次取消', async () => {
  const state = { quickNotes: [], todayTasks: [], countdowns: [], moods: {} };
  const { handlers, draft } = renderDashboard(state);
  await handlers.happy();
  assert.equal(draft().moods[DAY], 'happy');
  await handlers.happy();
  assert.equal(draft().moods[DAY], undefined, '重复点击应取消选择');
});

test('今日状态5：状态卡片有对应样式', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles', 'app.css'), 'utf8');
  ['mood-card', 'mood-options', 'mood-option', 'mood-option.active', 'mood-emoji'].forEach(cls => {
    assert.ok(css.includes('.' + cls), `应包含样式 .${cls}`);
  });
});
