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

function state() {
  return {
    finance: {
      records: [
        { id: '1', type: 'income', amount: 8000, date: '2026-12-01', category: '工资' },
        { id: '2', type: 'expense', amount: 1200, date: '2026-12-03', category: '居住' },
        { id: '3', type: 'expense', amount: 300, date: '2026-12-05', category: '餐饮' },
        { id: '4', type: 'expense', amount: 500, date: '2026-11-20', category: '餐饮' }
      ],
      budget: { '2026-12': 2000 },
      categories: []
    }
  };
}

test('记账1：月度收支与结余按月份正确统计', () => {
  const s = D.financeSummary(state(), '2026-12');
  assert.equal(s.income, 8000);
  assert.equal(s.expense, 1500);
  assert.equal(s.balance, 6500);
});

test('记账2：分类占比按支出聚合，不含收入', () => {
  const s = D.financeSummary(state(), '2026-12');
  assert.equal(s.byCategory['居住'], 1200);
  assert.equal(s.byCategory['餐饮'], 300);
  assert.equal(s.byCategory['工资'], undefined, '收入不计入支出分类');
});

test('记账3：预算使用率按当月支出计算', () => {
  const s = D.financeSummary(state(), '2026-12');
  assert.equal(s.budget, 2000);
  assert.equal(s.budgetUsed, 75);
});

test('记账4：未设置预算时不计算使用率', () => {
  const s = D.financeSummary(state(), '2026-11');
  assert.equal(s.budget, 0);
  assert.equal(s.budgetUsed, 0);
});

test('记账5：monthKey 正确提取月份', () => {
  assert.equal(D.monthKey('2026-12-09'), '2026-12');
  assert.equal(D.monthKey('2026-01-01'), '2026-01');
  assert.equal(D.monthKey(''), '');
});

test('记账6：模块已注册并加载脚本', () => {
  assert.equal(Registry.findModule('finance').name, '记账');
  const html = read('src/renderer/index.html');
  assert.ok(html.includes('js/modules/finance.js'));
  const source = read('src/renderer/js/modules/finance.js');
  assert.match(source, /global\.Modules\.finance = \{ render/);
  assert.match(source, /Store\.commit/);
});

test('记账7：模块包含收支类型、金额、日期、分类、备注字段', () => {
  const source = read('src/renderer/js/modules/finance.js');
  ['f-type', 'f-amount', 'f-date', 'f-category', 'f-note'].forEach(id => {
    assert.match(source, new RegExp(`id="${id}"`), `${id} 字段应存在`);
  });
  assert.match(source, /data-record-edit/);
  assert.match(source, /data-record-del/);
  assert.match(source, /bar-track/, '应有分类占比条');
});

test('记账8：数据结构在 store 默认数据中存在', () => {
  const store = require('../src/main/store');
  const data = store.defaultData();
  assert.ok(data.finance);
  assert.ok(Array.isArray(data.finance.records));
  assert.ok(data.finance.budget && typeof data.finance.budget === 'object');
});
