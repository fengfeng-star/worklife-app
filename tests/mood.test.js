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

// 用最小 DOM 桩真实执行标题栏 renderTitle，捕获 HTML、按钮与点击行为
function renderTitleControl(state) {
  const handlers = { options: {} };
  const buttons = D.MOOD_OPTIONS.map(o => ({
    dataset: { moodOption: o.id },
    addEventListener(type, fn) { if (type === 'click') handlers.options[o.id] = fn; }
  }));
  const pop = {
    hidden: true,
    querySelectorAll(selector) { return selector === '[data-mood-option]' ? buttons : []; }
  };
  const trigger = { addEventListener(type, fn) { if (type === 'click') handlers.trigger = fn; } };
  const element = {
    className: '',
    innerHTML: '',
    querySelector(selector) {
      if (selector === '.mood-trigger') return trigger;
      if (selector === '.mood-pop') return pop;
      return null;
    }
  };
  let draft = null;
  global.document = { createElement() { return element; } };
  global.window = {
    Domain: D,
    DateNav: { getDay() { return DAY; } },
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
  global.window.Modules.dashboard.renderTitle(state);
  delete global.window;
  delete global.document;
  return { html: element.innerHTML, className: element.className, pop, handlers, draft: () => draft };
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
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
  assert.deepEqual(store.readData(target).moods, {});
});

test('今日状态3：标题后只显示表情与下拉箭头，展开可选心情', () => {
  const { html, className, pop, handlers } = renderTitleControl({ moods: { [DAY]: 'emo' } });
  assert.equal(className, 'mood-select');
  assert.match(html, /class="mood-trigger"/);
  assert.match(html, /class="mood-caret">▾/, '表情后应有下拉箭头');
  assert.match(html, /class="mood-face">🥲</, '默认显示已选表情');
  assert.match(html, /class="mood-pop" hidden>/, '下拉默认收起');
  assert.equal((html.match(/data-mood-option="/g) || []).length, D.MOOD_OPTIONS.length);
  assert.match(html, /class="mood-option active" data-mood-option="emo"/, '已选心情应高亮');
  assert.doesNotMatch(read('src/renderer/js/modules/dashboard.js'), /mood-card/, '首页不应再有状态卡片');
  assert.equal(pop.hidden, true);
  handlers.trigger();
  assert.equal(pop.hidden, false, '点击表情应展开下拉');
  handlers.trigger();
  assert.equal(pop.hidden, true, '再次点击应收起');
});

test('今日状态4：选择心情写入当天数据，选择后收起下拉', async () => {
  const { handlers, pop, draft } = renderTitleControl({ moods: {} });
  pop.hidden = false;
  await handlers.options.happy();
  assert.equal(draft().moods[DAY], 'happy');
  assert.equal(pop.hidden, true);
  await handlers.options.happy();
  assert.equal(draft().moods[DAY], undefined, '重复点击应取消选择');
});

test('今日状态5：应用把标题控件挂到页面标题后面', () => {
  const app = read('src/renderer/js/app.js');
  assert.match(app, /typeof moduleImpl\.renderTitle === 'function'/);
  assert.match(app, /titleEl\.appendChild\(control\)/, '标题控件应追加在模块名之后');
});

test('今日状态6：下拉样式存在且不再保留卡片样式', () => {
  const css = read('src/renderer/styles/app.css');
  ['mood-select', 'mood-trigger', 'mood-face', 'mood-caret', 'mood-pop', 'mood-option', 'mood-emoji'].forEach(cls => {
    assert.ok(css.includes('.' + cls), `应包含样式 .${cls}`);
  });
  assert.doesNotMatch(css, /\.mood-card/, '旧卡片样式应移除');
});
