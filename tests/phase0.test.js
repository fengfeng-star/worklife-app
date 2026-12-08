'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const store = require('../src/main/store');
const Utils = require('../src/renderer/js/utils');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'worklife-phase0-'));
}

test('阶段0：默认数据结构包含全部模块', () => {
  const data = store.defaultData();
  assert.equal(data.version, 1);
  assert.deepEqual(data.quickNotes, []);
  assert.deepEqual(data.todayTasks, []);
  assert.equal(data.dev.tasks.length, 0);
  assert.equal(data.dev.notes.length, 0);
  assert.equal(data.fitness.weeklyPlan.length, 0);
  assert.equal(data.diet.goals.calories, 2000);
  assert.equal(data.diet.goals.water, 8);
  assert.equal(data.games.list.length, 0);
});

test('阶段0：ensureDataFile 在指定目录创建数据文件', () => {
  const dir = tempDir();
  const target = path.join(dir, 'data', 'worklife.json');
  const result = store.ensureDataFile(target);
  assert.equal(result, target);
  assert.ok(fs.existsSync(target), '数据文件应被创建');
  const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
  assert.equal(parsed.version, 1);
});

test('阶段0：写入后读取保留数据，且不残留临时文件', () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  const data = store.defaultData();
  data.quickNotes.push({ id: 'n1', text: '测试备忘', createdAt: '2026-12-07T10:00:00' });
  store.writeData(data, target);

  assert.ok(fs.existsSync(target));
  assert.equal(fs.existsSync(target + '.tmp'), false, '原子写入后不应残留 .tmp');

  const loaded = store.readData(target);
  assert.equal(loaded.quickNotes.length, 1);
  assert.equal(loaded.quickNotes[0].text, '测试备忘');
});

test('阶段0：读取时补齐缺失字段', () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(target, JSON.stringify({ version: 1, quickNotes: [] }), 'utf8');

  const loaded = store.readData(target);
  assert.ok(Array.isArray(loaded.todayTasks));
  assert.ok(loaded.dev && Array.isArray(loaded.dev.tasks));
  assert.equal(loaded.diet.goals.water, 8);
  assert.ok(Array.isArray(loaded.games.list));
});

test('阶段0：损坏的数据文件抛出明确错误', () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(target, '{ broken json', 'utf8');
  assert.throws(() => store.readData(target), /数据文件损坏/);
});

test('阶段0：工具函数 dateKey 使用本地日期', () => {
  const d = new Date(2026, 11, 7, 23, 30);
  assert.equal(Utils.dateKey(d), '2026-12-07');
  assert.equal(Utils.weekdayKey(new Date(2026, 11, 7)), '一');
});

test('阶段0：escapeHtml 防止注入', () => {
  assert.equal(Utils.escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('阶段0：sumCalories 按日期合计', () => {
  const meals = [
    { date: '2026-12-07', calories: 420 },
    { date: '2026-12-07', calories: 680 },
    { date: '2026-12-06', calories: 900 }
  ];
  assert.equal(Utils.sumCalories(meals, '2026-12-07'), 1100);
  assert.equal(Utils.sumCalories(meals), 2000);
});

test('阶段0：minutesBetween 正确计算时长', () => {
  assert.equal(
    Utils.minutesBetween('2026-12-07T19:00:00', '2026-12-07T20:30:00'),
    90
  );
  assert.equal(Utils.minutesBetween('2026-12-07T20:00:00', '2026-12-07T19:00:00'), 0);
});
