'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');

const ROOT = path.join(__dirname, '..');
// 测试使用独立临时目录，避免触碰用户真实数据
const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worklife-runtime-'));
const RESULT = path.join(__dirname, 'smoke-result.json');
const ELECTRON = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
const SMOKE = path.join(__dirname, 'smoke-main.js');

test('运行时：Electron 能启动应用、加载页面并初始化数据文件', { timeout: 60000 }, () => {
  if (fs.existsSync(RESULT)) fs.unlinkSync(RESULT);

  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.ELECTRON_DISABLE_SANDBOX = '1';
  env.WORKLIFE_DATA_DIR = TEST_DATA_DIR;

  try {
    execFileSync(ELECTRON, [SMOKE], {
      cwd: ROOT,
      env,
      timeout: 45000,
      stdio: 'pipe'
    });
  } catch (err) {
    assert.fail('Electron 运行时启动失败：' + (err.stderr ? err.stderr.toString() : err.message));
  }

  assert.ok(fs.existsSync(RESULT), 'smoke 脚本应写出验证结果');
  const result = JSON.parse(fs.readFileSync(RESULT, 'utf8'));
  assert.equal(result.title, '个人工作台', '页面标题应正确加载');
  assert.equal(result.dataExists, true, '数据文件应被创建');
  assert.equal(result.version, 1);
  assert.equal(result.logoLoaded, true, '侧边栏布丁狗图片应能在应用中加载');
  ['diet', 'fitness', 'finance', 'countdowns', 'quickNotes', 'todayTasks', 'version'].forEach(k => {
    assert.ok(result.modules.includes(k), `数据结构应含 ${k}`);
  });
});
