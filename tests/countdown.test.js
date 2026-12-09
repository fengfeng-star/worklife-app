'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const D = require('../src/renderer/js/domain');
const Registry = require('../src/renderer/js/registry');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('倒数日1：未来日期显示正数天数', () => {
  assert.equal(D.daysUntil('2026-12-25', '2026-12-09', false), 16);
  assert.equal(D.daysUntil('2026-12-09', '2026-12-09', false), 0);
});

test('倒数日2：过去日期显示负数天数', () => {
  assert.equal(D.daysUntil('2026-12-01', '2026-12-09', false), -8);
});

test('倒数日3：年度重复自动滚动到下一次', () => {
  // 生日 12-25，今天 12-09，今年还没到 → 16 天
  assert.equal(D.daysUntil('2000-12-25', '2026-12-09', true), 16);
  // 生日 01-01，今天 12-09，今年已过 → 滚到明年
  assert.equal(D.daysUntil('2000-01-01', '2026-12-09', true), 23);
});

test('倒数日4：列表按临近程度（绝对值）排序', () => {
  const state = { countdowns: [
    { id: 'a', name: '远的', date: '2026-12-30' },
    { id: 'b', name: '近的', date: '2026-12-10' },
    { id: 'c', name: '过去的', date: '2026-12-05' }
  ] };
  const list = D.countdownList(state, '2026-12-09');
  assert.equal(list[0].name, '近的');
  assert.equal(list[1].name, '过去的');
  assert.equal(list[2].name, '远的');
});

test('倒数日5：无效日期被过滤', () => {
  const state = { countdowns: [{ id: 'x', name: '无效', date: 'bad' }] };
  assert.equal(D.countdownList(state, '2026-12-09').length, 0);
});

test('倒数日6：模块已注册并加载脚本', () => {
  assert.equal(Registry.findModule('countdown').name, '倒数日');
  const html = read('src/renderer/index.html');
  assert.ok(html.includes('js/modules/countdown.js'));
  const source = read('src/renderer/js/modules/countdown.js');
  assert.match(source, /global\.Modules\.countdown = \{ render/);
  assert.match(source, /Store\.commit/);
});

test('倒数日7：模块支持名称、日期、年度重复字段', () => {
  const source = read('src/renderer/js/modules/countdown.js');
  ['c-name', 'c-date', 'c-yearly'].forEach(id => {
    assert.match(source, new RegExp(`id="${id}"`), `${id} 字段应存在`);
  });
  assert.match(source, /data-cd-edit/);
  assert.match(source, /data-cd-del/);
  assert.match(source, /hero-countdown/);
});

test('倒数日8：首页摘要含最近倒数日与本月支出', () => {
  const state = {
    countdowns: [{ id: 'a', name: '发工资', date: '2026-12-15' }],
    finance: { records: [{ id: 'r', type: 'expense', amount: 100, date: '2026-12-03' }], budget: {} }
  };
  const s = D.summaries(state, '2026-12-09');
  assert.equal(s.finance.expense, 100);
  assert.equal(s.nearestCountdown.name, '发工资');
  assert.equal(s.nearestCountdown.days, 6);
});
