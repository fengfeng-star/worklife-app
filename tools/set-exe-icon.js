'use strict';

// 打包完成后用 electron-builder 自带的本地 rcedit 给绿色版 exe 写入布丁狗图标。
// 不联网、不需要签名；找不到 rcedit 时提示但不阻断打包。

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const exe = path.join(ROOT, 'dist', 'win-unpacked', '个人工作台.exe');
const icon = path.join(ROOT, 'src', 'renderer', 'assets', 'icon.ico');

if (!fs.existsSync(exe) || !fs.existsSync(icon)) {
  console.log('未找到 exe 或图标，跳过图标写入');
  process.exit(0);
}

const searchRoots = [
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'electron-builder', 'cache', 'winCodeSign'),
  path.join(process.env.USERPROFILE || process.env.HOME || '', '.cache', 'electron-builder', 'winCodeSign')
].filter(Boolean);

let rcedit = null;
for (const base of searchRoots) {
  if (!fs.existsSync(base)) continue;
  for (const name of fs.readdirSync(base)) {
    const candidate = path.join(base, name, 'rcedit-x64.exe');
    if (fs.existsSync(candidate)) { rcedit = candidate; break; }
  }
  if (rcedit) break;
}

if (!rcedit) {
  console.warn('未找到本地 rcedit，exe 图标未更新');
  process.exit(0);
}

execFileSync(rcedit, [exe, '--set-icon', icon], { stdio: 'pipe' });
console.log('已写入 exe 图标：' + path.relative(ROOT, exe));
