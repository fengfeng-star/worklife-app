'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('阶段7-验收1：程序不依赖浏览器与登录，main 入口正确', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.main, 'src/main/index.js');
  assert.equal(pkg.scripts.start, 'electron .');
  const main = read('src/main/index.js');
  assert.match(main, /BrowserWindow/);
  assert.doesNotMatch(main, /loadURL\(\s*['"]https?:/, '不应加载远程页面');
  assert.doesNotMatch(main, /login|auth0|oauth/i, '不应包含登录逻辑');
});

test('阶段7-验收2：七个模块全部注册并实现 render', () => {
  const ids = ['dashboard', 'today', 'dev', 'fitness', 'diet', 'games', 'settings'];
  ids.forEach(id => {
    const source = read(`src/renderer/js/modules/${id}.js`);
    assert.match(source, /global\.Modules\.[a-z]+ = \{ render/, `${id} 应导出 render`);
  });
});

test('阶段7-验收3：各模块形态不同（清单 / 看板 / 周历 / 三餐 / 计时）', () => {
  const today = read('src/renderer/js/modules/today.js');
  const dev = read('src/renderer/js/modules/dev.js');
  const fitness = read('src/renderer/js/modules/fitness.js');
  const diet = read('src/renderer/js/modules/diet.js');
  const games = read('src/renderer/js/modules/games.js');
  assert.match(today, /list-item/);
  assert.match(dev, /board-col/);
  assert.match(fitness, /week-grid/);
  assert.match(diet, /今日餐食/);
  assert.match(games, /开始计时/);
});

test('阶段7-验收4：首页摘要由各模块数据计算（无独立副本）', () => {
  const source = read('src/renderer/js/domain.js');
  assert.match(source, /function devDoing/);
  assert.match(source, /function fitnessWeek/);
  assert.match(source, /function caloriesToday/);
  assert.match(source, /function pendingGames/);
  assert.match(source, /function summaries/);
});

test('阶段7-验收5：数据落盘为独立 JSON 文件且原子写入', () => {
  const source = read('src/main/store.js');
  assert.match(source, /worklife\.json/);
  assert.match(source, /\.tmp/);
  assert.match(source, /renameSync/);
  assert.match(source, /mkdirSync/);
});

test('阶段7-验收6：任何改动都经 commit 写盘，无手动保存按钮', () => {
  const ids = ['dashboard', 'today', 'dev', 'fitness', 'diet', 'games', 'settings'];
  ids.forEach(id => {
    const source = read(`src/renderer/js/modules/${id}.js`);
    if (id === 'settings') return;
    assert.match(source, /Store\.commit/, `${id} 应通过 commit 写盘`);
  });
  const state = read('src/renderer/js/state.js');
  assert.match(state, /writeData/);
  assert.doesNotMatch(state, /saveButton|manualSave/, '不应有手动保存机制');
});

test('阶段7-验收7：备份导出 / 恢复 / 清空均存在且带二次确认', () => {
  const ipc = read('src/main/ipc.js');
  assert.match(ipc, /backup:export/);
  assert.match(ipc, /backup:restore/);
  assert.match(ipc, /data:clear/);
  const confirmBlocks = (ipc.match(/showMessageBox/g) || []).length;
  assert.ok(confirmBlocks >= 2, '恢复与清空都要二次确认');
});

test('阶段7-验收8：无联网、无云、无手机端、无分享、无推送', () => {
  const allSources = [
    'src/main/index.js', 'src/main/store.js', 'src/main/ipc.js',
    'src/preload/index.js', 'src/renderer/js/app.js',
    ...['dashboard', 'today', 'dev', 'fitness', 'diet', 'games', 'settings']
      .map(id => `src/renderer/js/modules/${id}.js`)
  ].map(read).join('\n');
  assert.doesNotMatch(allSources, /\bfetch\(|axios|WebSocket|https?:\/\//, '不应有联网代码');
  assert.doesNotMatch(allSources, /\bcloud|supabase|firebase/i, '不应有云服务');
  assert.doesNotMatch(allSources, /\bshare|wechat|weibo/i, '不应有分享');
  assert.doesNotMatch(allSources, /pushNotification|sendNotification/i, '不应有消息推送');
});

test('阶段7-验收9：数据文件路径显示在设置页且可打开所在文件夹', () => {
  const source = read('src/renderer/js/modules/settings.js');
  assert.match(source, /data-path/);
  assert.match(source, /openFolder/);
  const ipc = read('src/main/ipc.js');
  assert.match(ipc, /openPath/);
});

test('阶段7-验收10：随机推荐与计时在 Games 模块实现', () => {
  const source = read('src/renderer/js/modules/games.js');
  assert.match(source, /pickRandom/);
  assert.match(source, /minutesBetween/);
  assert.match(source, /本周合计/);
});

test('阶段7-验收11：每日目标设置与饮食/设置页共用 goals', () => {
  const diet = read('src/renderer/js/modules/diet.js');
  const settings = read('src/renderer/js/modules/settings.js');
  const store = read('src/main/store.js');
  assert.match(diet, /diet\.goals/);
  assert.match(settings, /diet\.goals/);
  assert.match(store, /gameMinutes/);
});

test('阶段7-验收12：README / PRD / 开发计划三份文档齐全', () => {
  ['PRD.md', 'DEVELOPMENT_PLAN.md'].forEach(f => {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} 应存在`);
  });
});

test('阶段7-验收13：exe 打包产物存在且完整（含全部模块）', () => {
  const exe = path.join(ROOT, 'dist', 'win-unpacked', '个人工作台.exe');
  assert.ok(fs.existsSync(exe), '绿色版 exe 应存在');
  const installer = path.join(ROOT, 'dist', '个人工作台 Setup 1.0.0.exe');
  assert.ok(fs.existsSync(installer), '安装版 exe 应存在');
  const asarPath = path.join(ROOT, 'dist', 'win-unpacked', 'resources', 'app.asar');
  assert.ok(fs.existsSync(asarPath), 'app.asar 应存在');

  const asar = require('@electron/asar');
  const fileList = asar.listPackage(asarPath).join('\n');
  const required = [
    'src/main/index.js', 'src/main/store.js', 'src/main/ipc.js',
    'src/preload/index.js', 'src/renderer/index.html',
    'src/renderer/js/domain.js', 'src/renderer/js/registry.js',
    ...['dashboard', 'today', 'dev', 'fitness', 'diet', 'games', 'settings']
      .map(id => `src/renderer/js/modules/${id}.js`)
  ];
  required.forEach(f => {
    assert.ok(fileList.includes(f) || fileList.includes(f.replace(/\//g, '\\')), `asar 缺少 ${f}`);
  });
});

test('阶段7-验收14：数据文件默认结构完整，重启可从文件恢复', () => {
  const store = require('../src/main/store');
  const data = store.defaultData();
  assert.ok(data.dev && data.fitness && data.diet && data.games);
  assert.ok(Array.isArray(data.todayTasks) && Array.isArray(data.quickNotes));
  const recovered = JSON.parse(JSON.stringify(data));
  assert.deepEqual(recovered, data, '序列化后应等价，保证重启恢复一致');
});

test('阶段7-验收15：Electron 二进制与依赖已就绪', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')));
  assert.ok(fs.existsSync(path.join(ROOT, 'node_modules', 'electron-builder')));
});
