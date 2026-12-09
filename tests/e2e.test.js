'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');

const ROOT = path.join(__dirname, '..');
// 测试必须使用独立临时目录，绝不读写用户真实数据文件
const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worklife-e2e-'));
process.env.WORKLIFE_DATA_DIR = TEST_DATA_DIR;
const DATA_FILE = path.join(TEST_DATA_DIR, 'worklife.json');
const RESULT = path.join(__dirname, 'e2e-result.json');
const ELECTRON = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
const MAIN = path.join(__dirname, 'e2e-main.js');

function runApp(mode) {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.ELECTRON_DISABLE_SANDBOX = '1';
  try {
    execFileSync(ELECTRON, [MAIN, mode], {
      cwd: ROOT,
      env,
      timeout: 45000,
      stdio: 'pipe'
    });
  } catch (err) {
    assert.fail(`Electron ${mode} 阶段失败：${err.stderr ? err.stderr.toString() : err.message}`);
  }
  assert.ok(fs.existsSync(RESULT), `${mode} 阶段应写出验证结果`);
  return JSON.parse(fs.readFileSync(RESULT, 'utf8'));
}

test('端到端：写入数据后关闭进程，重启后数据仍完整保留', { timeout: 120000 }, () => {
  if (fs.existsSync(DATA_FILE)) fs.unlinkSync(DATA_FILE);
  if (fs.existsSync(RESULT)) fs.unlinkSync(RESULT);

  const written = runApp('write');
  assert.equal(written.written, true);
  assert.ok(fs.existsSync(DATA_FILE), '写入后数据文件应存在');

  // verify 阶段是全新的 Electron 进程，从磁盘重新读，等价于关掉应用再打开
  const verified = runApp('verify');
  assert.equal(verified.dataFileExists, true);
  assert.equal(verified.noteSurvivedRestart, true, '重启后快速备忘应保留');
  assert.equal(verified.noteText, written.marker, '备忘内容应完全一致');
  assert.equal(verified.taskSurvivedRestart, true, '重启后今日计划任务应保留');
});

test('端到端：断网环境下应用仍能启动、渲染页面、模块导航齐全', { timeout: 120000 }, () => {
  const verified = runApp('verify');
  assert.equal(verified.title, '个人工作台', '页面标题应正常加载');
  assert.equal(verified.navCount, 5, '当前五个模块导航应齐全');
  assert.equal(verified.pageRendered, true, '页面内容应正常渲染');
  assert.equal(verified.noNetworkRequests, true, `断网下不应发起任何网络请求，实际：${verified.networkRequests.join(', ')}`);
});
