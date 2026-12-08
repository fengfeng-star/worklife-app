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

test('阶段4：开发工作看板包含三列与拖拽改状态', () => {
  const source = readModule('dev');
  ['todo', 'doing', 'done'].forEach(s => {
    assert.match(source, new RegExp(`key: '${s}'`), `${s} 状态应存在`);
  });
  assert.match(source, /draggable="true"/);
  assert.match(source, /dragstart/);
  assert.match(source, /dragover/);
  assert.match(source, /drop/);
});

test('阶段4：开发工作包含踩坑笔记增删改', () => {
  const source = readModule('dev');
  assert.match(source, /data-note-edit/);
  assert.match(source, /data-note-del/);
  assert.match(source, /new-note/);
});

test('阶段4：首页进行中数量与看板 doing 状态一致', () => {
  const state = { dev: { tasks: [
    { id: '1', status: 'doing' },
    { id: '2', status: 'todo' },
    { id: '3', status: 'doing' }
  ] } };
  assert.equal(Domain.devDoing(state), 2);
});

test('阶段4：uid 生成唯一标识', () => {
  const a = Utils.uid();
  const b = Utils.uid();
  assert.notEqual(a, b);
  assert.ok(a.length > 8);
});
