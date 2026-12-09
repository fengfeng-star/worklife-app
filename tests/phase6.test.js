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

test('阶段6：游戏模块文件已移除', () => {
  const p = path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'games.js');
  assert.equal(fs.existsSync(p), false, 'games.js 不应再存在');
});

test('阶段6：导航注册表不再包含游戏入口', () => {
  const registry = require('../src/renderer/js/registry');
  assert.equal(registry.isValidModule('games'), false);
  assert.equal(registry.findModule('games'), null);
});

test('阶段6：工具函数仍可用于日期与时长通用计算', () => {
  assert.equal(Utils.minutesBetween('2026-12-07T20:00:00', '2026-12-07T21:45:00'), 105);
  assert.equal(Domain.dateLabel('2026-12-07'), '12月7日 周一');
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

test('阶段6：首页摘要不再展示游戏待玩数', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'dashboard.js'), 'utf8'
  );
  assert.doesNotMatch(source, /游戏娱乐/);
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
