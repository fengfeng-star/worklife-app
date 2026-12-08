'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Domain = require('../src/renderer/js/domain');
const source = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'fitness.js'), 'utf8'
);

test('改进3-跑步：训练摘要显示距离与时长', () => {
  assert.equal(Domain.sessionSummary({ type: 'running', distance: 5.2, duration: 32 }), '5.2 公里 · 32 分钟');
  assert.equal(Domain.sessionSummary({ type: 'running', distance: 5.2 }), '5.2 公里');
  assert.equal(Domain.sessionSummary({ type: 'running' }), '跑步');
});

test('改进3-跑步：力量训练摘要保留原有动作明细', () => {
  const session = { type: 'strength', exercises: [{ name: '深蹲', sets: 3, reps: 10, weight: 40 }] };
  assert.equal(Domain.sessionSummary(session), '深蹲 3×10×40kg');
});

test('改进3-跑步：趋势区分跑步距离与力量重量，并按日期排序', () => {
  const trends = Domain.fitnessTrends([
    { date: '2026-12-08', type: 'running', distance: 5, duration: 30 },
    { date: '2026-12-06', type: 'running', distance: 4, duration: 28 },
    { date: '2026-12-07', type: 'strength', exercises: [{ name: '卧推', sets: 3, reps: 8, weight: 30 }] }
  ]);
  assert.equal(trends.running.length, 2);
  assert.equal(trends.running[0].date, '2026-12-06');
  assert.equal(trends.running[1].distance, 5);
  assert.deepEqual(trends.strength['卧推'], [{ date: '2026-12-07', weight: 30, reps: 8 }]);
});

test('改进3-跑步：表单可按训练类型切换字段并有距离时长输入', () => {
  assert.match(source, /id="s-type"/, '应有训练类型选择');
  assert.match(source, /id="s-distance"/, '应有距离输入');
  assert.match(source, /id="s-duration"/, '应有时长输入');
  assert.match(source, /isRunning = typeSel\.value === 'running'/, '应按类型切换字段');
});

test('改进3-跑步：保存时写入类型、距离与时长，列表和趋势都能展示', () => {
  assert.match(source, /type,\s*distance:/, '应保存训练类型与距离');
  assert.match(source, /exercises: isRunning \? \[\]/, '跑步记录不写入力量动作');
  assert.match(source, /D\.sessionSummary\(s\)/, '列表应显示跑步摘要');
  assert.match(source, /跑步距离 · 最远/, '趋势应显示跑步距离');
});
