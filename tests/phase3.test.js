'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Domain = require('../src/renderer/js/domain');

function baseState() {
  return {
    version: 1,
    quickNotes: [],
    todayTasks: [],
    dev: { tasks: [], notes: [] },
    fitness: { weeklyPlan: [], sessions: [] },
    diet: { goals: { calories: 2000, water: 8 }, meals: [], water: {}, foodTemplates: [] },
    games: { list: [], sessions: [] }
  };
}

test('阶段3：首页摘要从各模块数据正确计算', () => {
  const s = baseState();
  const day = '2026-12-07';
  s.dev.tasks.push({ id: '1', status: 'doing' }, { id: '2', status: 'doing' }, { id: '3', status: 'done' });
  s.fitness.weeklyPlan.push({ day: 1, content: '上肢' }, { day: 3, content: '下肢' });
  s.fitness.sessions.push({ id: 's1', date: day, name: '上肢', exercises: [] });
  s.diet.meals.push({ date: day, calories: 420 }, { date: day, calories: 680 }, { date: '2026-12-06', calories: 900 });
  s.games.list.push({ status: 'playing' }, { status: 'notStarted' }, { status: 'cleared' });

  const result = Domain.summaries(s, day);
  assert.equal(result.devDoing, 2);
  assert.equal(result.fitness.done, 1);
  assert.equal(result.fitness.planned, 2);
  assert.equal(result.calories, 1100);
  assert.equal(result.pendingGames, 2);
});

test('阶段3：tasksForDay 只返回当天任务', () => {
  const s = baseState();
  s.todayTasks.push(
    { id: '1', date: '2026-12-07', title: 'A', completed: false },
    { id: '2', date: '2026-12-08', title: 'B', completed: false }
  );
  const tasks = Domain.tasksForDay(s, '2026-12-07');
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].title, 'A');
});

test('阶段3：greeting 按时间段返回问候语', () => {
  assert.equal(Domain.greeting(new Date(2026, 11, 7, 8)), '早上好');
  assert.equal(Domain.greeting(new Date(2026, 11, 7, 12)), '中午好');
  assert.equal(Domain.greeting(new Date(2026, 11, 7, 16)), '下午好');
  assert.equal(Domain.greeting(new Date(2026, 11, 7, 20)), '晚上好');
});

test('阶段3：weekDates 返回本周一到周日', () => {
  const dates = Domain.weekDates('2026-12-07');
  assert.equal(dates.length, 7);
  assert.equal(dates[0], '2026-12-07');
  assert.equal(dates[6], '2026-12-13');
});

test('阶段3：首页模块包含四项摘要卡与跳转逻辑', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'dashboard.js'), 'utf8'
  );
  ['dev', 'fitness', 'diet', 'games'].forEach(id => {
    assert.match(source, new RegExp(`data-goto="${id}"`), `${id} 摘要卡应可跳转`);
  });
  assert.match(source, /quick-note/);
  assert.match(source, /keydown/);
  assert.match(source, /data-toggle-task/);
});

test('阶段3：首页在 domain 缺失摘要数据时不报错', () => {
  const result = Domain.summaries({}, '2026-12-07');
  assert.equal(result.devDoing, 0);
  assert.equal(result.fitness.done, 0);
  assert.equal(result.calories, 0);
  assert.equal(result.pendingGames, 0);
});
