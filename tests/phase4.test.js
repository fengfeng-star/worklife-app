'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Utils = require('../src/renderer/js/utils');
const Domain = require('../src/renderer/js/domain');

function readModule(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', name + '.js'), 'utf8');
}

test('阶段4：今日计划支持日期、优先级、时间段、模块标注与重复', () => {
  const source = readModule('today');
  ['f-date', 'f-time', 'f-priority', 'f-module', 'f-repeat'].forEach(id => {
    assert.match(source, new RegExp(`id="${id}"`), `${id} 字段应存在`);
  });
  assert.match(source, /data-toggle/);
  assert.match(source, /data-edit/);
  assert.match(source, /data-del/);
});

test('阶段4：setting repeat 支持每天每周', () => {
  const source = readModule('today');
  assert.match(source, /value="daily"/);
  assert.match(source, /value="weekly"/);
});

test('阶段4：重复任务按天生成日期序列', () => {
  const task = { repeat: 'daily' };
  const dates = Domain.repeatOccurrences(task, '2026-12-07', '2026-12-10');
  assert.deepEqual(dates, ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']);

  const weekly = Domain.repeatOccurrences({ repeat: 'weekly' }, '2026-12-07', '2026-12-21');
  assert.deepEqual(weekly, ['2026-12-07', '2026-12-14', '2026-12-21']);
});

test('阶段4：不重复任务不生成序列', () => {
  assert.deepEqual(Domain.repeatOccurrences({ repeat: 'none' }, '2026-12-07', '2026-12-10'), []);
  assert.deepEqual(Domain.repeatOccurrences({}, '2026-12-07', '2026-12-10'), []);
});

test('阶段4：开发工作模块文件已移除', () => {
  const p = path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'dev.js');
  assert.equal(fs.existsSync(p), false, 'dev.js 不应再存在');
});

test('阶段4：首页摘要不再展示开发工作进行中数量', () => {
  const registry = require('../src/renderer/js/registry');
  assert.equal(registry.isValidModule('dev'), false);
  const source = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'dashboard.js'), 'utf8'
  );
  assert.doesNotMatch(source, /开发工作/);
});

test('阶段4：移除开发模块后今日计划功能保持完整', () => {
  const source = readModule('today');
  assert.match(source, /data-toggle/);
  assert.match(source, /data-del/);
  assert.match(source, /data-edit/);
});

test('阶段4：uid 生成唯一标识', () => {
  const a = Utils.uid();
  const b = Utils.uid();
  assert.notEqual(a, b);
  assert.ok(a.length > 8);
});
