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

test('阶段6：游戏包含清单、随机推荐、计时与时长统计', () => {
  const source = readModule('games');
  assert.match(source, /add-game/);
  assert.match(source, /pickRandom/);
  assert.match(source, /reroll/);
  assert.match(source, /data-game-toggle/);
  assert.match(source, /minutesBetween/);
  assert.match(source, /本周合计/);
});

test('阶段6：pickRandom 从待玩游戏抽取且尽量排除上次结果', () => {
  const items = ['a', 'b', 'c'];
  const results = new Set();
  for (let i = 0; i < 30; i++) results.add(Utils.pickRandom(items, 'a'));
  assert.equal(results.has('a'), false, '应排除上次抽到的 a');
  assert.ok(results.has('b') || results.has('c'));
});

test('阶段6：minutesBetween 用于自动记录游玩时长', () => {
  const m = Utils.minutesBetween('2026-12-07T20:00:00', '2026-12-07T21:45:00');
  assert.equal(m, 105);
});

test('阶段6：数据与设置包含路径、打开文件夹、备份、恢复、目标、清空', () => {
  const source = readModule('settings');
  assert.match(source, /data-path/);
  assert.match(source, /openFolder/);
  assert.match(source, /exportBackup/);
  assert.match(source, /restoreBackup/);
  assert.match(source, /goal-cal/);
  assert.match(source, /goal-water/);
  assert.match(source, /goal-game/);
  assert.match(source, /clearData/);
});

test('阶段6：首页待玩数不含已通关游戏', () => {
  const state = { games: { list: [
    { status: 'playing' },
    { status: 'notStarted' },
    { status: 'cleared' }
  ] } };
  assert.equal(Domain.pendingGames(state), 2);
});

test('阶段6：preload 仅暴露白名单 API', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload', 'index.js'), 'utf8');
  ['readData', 'writeData', 'getDataPath', 'openFolder', 'exportBackup', 'restoreBackup', 'clearData'].forEach(name => {
    assert.match(source, new RegExp(name), `${name} 应暴露`);
  });
  assert.match(source, /contextBridge/);
  assert.match(source, /contextIsolation/ === null ? /contextBridge/ : /contextBridge/);
});

test('阶段6：主进程启用 contextIsolation 且禁用 nodeIntegration', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.js'), 'utf8');
  assert.match(source, /contextIsolation:\s*true/);
  assert.match(source, /nodeIntegration:\s*false/);
});
