'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MODULE_PATH = path.join(ROOT, 'src', 'renderer', 'js', 'modules', 'finance.js');

function loadApi() {
  global.window = { Modules: {} };
  delete require.cache[require.resolve(MODULE_PATH)];
  require(MODULE_PATH);
  const api = global.window.Modules.finance;
  delete global.window;
  return api;
}

test('记账分类9：空分类数组回退到内置支出分类', () => {
  const cats = loadApi().categoriesFor({ finance: { categories: [] } }, 'expense');
  assert.deepEqual(cats, ['餐饮', '交通', '购物', '居住', '娱乐', '医疗', '其他']);
});

test('记账分类10：自定义分类优先，收入分类独立', () => {
  const api = loadApi();
  assert.deepEqual(api.categoriesFor({ finance: { categories: ['宠物', '学习'] } }, 'expense'), ['宠物', '学习']);
  assert.deepEqual(api.categoriesFor({ finance: { categories: [] } }, 'income'), ['工资', '奖金', '理财', '其他']);
});

test('记账分类11：表单初始与类型切换都走回退逻辑', () => {
  const source = fs.readFileSync(MODULE_PATH, 'utf8');
  assert.match(source, /categoriesFor\(state, type\)/, '初始分类应走回退逻辑');
  assert.match(source, /categoriesFor\(state, typeSel\.value\)/, '切换类型时也应走回退逻辑');
  assert.doesNotMatch(source, /state\.finance\.categories \|\| DEFAULT_CATEGORIES/, '不应再用空数组被当作有效值的写法');
  const store = require('../src/main/store');
  assert.deepEqual(store.defaultData().finance.categories, []);
});
