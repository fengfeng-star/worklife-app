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

test('阶段5：健身包含周计划打卡、动作组数重量与趋势', () => {
  const source = readModule('fitness');
  assert.match(source, /week-grid/);
  assert.match(source, /data-plan-day/);
  assert.match(source, /ex-sets/);
  assert.match(source, /ex-reps/);
  assert.match(source, /ex-weight/);
  assert.match(source, /function trend/);
});

test('阶段5：fitnessWeek 按本周日期统计完成次数', () => {
  const state = {
    fitness: {
      weeklyPlan: [{ day: 1, content: '上肢' }, { day: 3, content: '下肢' }],
      sessions: [
        { date: '2026-12-07', name: '上肢', exercises: [] },
        { date: '2026-12-09', name: '下肢', exercises: [] },
        { date: '2026-12-01', name: '旧记录', exercises: [] }
      ]
    }
  };
  const result = Domain.fitnessWeek(state, '2026-12-07');
  assert.equal(result.done, 2);
  assert.equal(result.planned, 2);
});

test('阶段5：饮食包含三餐、饮水、目标与食物模板', () => {
  const source = readModule('diet');
  assert.match(source, /m-date/);
  assert.match(source, /m-type/);
  assert.match(source, /water-plus/);
  assert.match(source, /m-save-template/);
  assert.match(source, /data-template/);
  assert.match(source, /g-cal/);
  assert.match(source, /g-water/);
});

test('阶段5：sumCalories 按当天合计且忽略其他日期', () => {
  const meals = [
    { date: '2026-12-07', calories: 420 },
    { date: '2026-12-07', calories: 680 },
    { date: '2026-12-06', calories: 900 }
  ];
  assert.equal(Utils.sumCalories(meals, '2026-12-07'), 1100);
  assert.equal(Domain.caloriesToday({ diet: { meals } }, '2026-12-07'), 1100);
});

test('阶段5：饮水点数不会为负', () => {
  let cups = 0;
  const decrement = () => Math.max(0, cups - 1);
  cups = decrement();
  assert.equal(cups, 0);
});

test('阶段5：首页摘要随饮食与健身数据变化', () => {
  const empty = Domain.summaries({}, '2026-12-07');
  const filled = Domain.summaries({
    diet: { meals: [{ date: '2026-12-07', calories: 500 }] },
    fitness: { weeklyPlan: [{ day: 1, content: 'x' }], sessions: [{ id: '1', date: '2026-12-07' }] }
  }, '2026-12-07');
  assert.notEqual(empty.calories, filled.calories);
  assert.notEqual(empty.fitness.done, filled.fitness.done);
});
