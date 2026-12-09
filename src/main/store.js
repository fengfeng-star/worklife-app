'use strict';

const fs = require('fs');
const path = require('path');

// 数据文件统一放在项目目录下，与 exe 安装目录彻底分离。
// 重装、升级、换版本都不会碰到这里；可用环境变量覆盖（测试隔离用）。
const DEFAULT_DATA_DIR = path.join('D:', '李慧的App', '个人工作台数据');
const DATA_FILE_NAME = 'worklife.json';
const BACKUP_DIR_NAME = '备份';
const MAX_BACKUPS = 10;

function getDataDir() {
  return process.env.WORKLIFE_DATA_DIR || DEFAULT_DATA_DIR;
}

function getDataPath() {
  return path.join(getDataDir(), DATA_FILE_NAME);
}

function getBackupDir() {
  return path.join(getDataDir(), BACKUP_DIR_NAME);
}

function defaultData() {
  return {
    version: 1,
    quickNotes: [],
    todayTasks: [],
    dev: { tasks: [], notes: [] },
    fitness: { weeklyPlan: [], sessions: [] },
    diet: {
      goals: { calories: 2000, water: 8, gameMinutes: 300 },
      meals: [],
      water: {},
      foodTemplates: []
    },
    games: { list: [], sessions: [] },
    finance: { records: [], budget: {}, categories: [] },
    countdowns: [],
    moods: {},
    preferences: { theme: 'light' }
  };
}

function looksLikeTestData(data) {
  const notes = Array.isArray(data.quickNotes) ? data.quickNotes : [];
  return notes.some(n => n && typeof n.text === 'string' && n.text.startsWith('e2e-restart-marker-'));
}

function legacyCandidates() {
  const list = [];
  if (process.env.WORKLIFE_LEGACY_DATA) list.push(process.env.WORKLIFE_LEGACY_DATA);
  if (process.execPath) {
    list.push(path.join(path.dirname(process.execPath), 'data', DATA_FILE_NAME));
  }
  list.push(path.join(__dirname, '..', '..', 'data', DATA_FILE_NAME));
  return Array.from(new Set(list));
}

function migrateLegacyData(target) {
  for (const source of legacyCandidates()) {
    if (!source || source === target || !fs.existsSync(source)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(source, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || looksLikeTestData(parsed)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(source, target);
      return source;
    } catch (err) {
      // 损坏或不可读的旧文件跳过，不阻断启动
    }
  }
  return null;
}

function ensureDataFile(dataPath) {
  const target = dataPath || getDataPath();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target)) {
    const migrated = migrateLegacyData(target);
    if (!migrated) {
      fs.writeFileSync(target, JSON.stringify(defaultData(), null, 2), 'utf8');
    }
  }
  return target;
}

function readData(dataPath) {
  const target = ensureDataFile(dataPath);
  try {
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    const base = defaultData();
    return {
      ...base,
      ...parsed,
      dev: { ...base.dev, ...(parsed.dev || {}) },
      fitness: { ...base.fitness, ...(parsed.fitness || {}) },
      diet: {
        ...base.diet,
        ...(parsed.diet || {}),
        goals: { ...base.diet.goals, ...((parsed.diet && parsed.diet.goals) || {}) }
      },
      games: { ...base.games, ...(parsed.games || {}) },
      finance: { ...base.finance, ...(parsed.finance || {}) },
      moods: { ...((parsed && parsed.moods) || {}) },
      preferences: { ...base.preferences, ...(parsed.preferences || {}) }
    };
  } catch (err) {
    throw new Error('数据文件损坏，请使用备份恢复：' + err.message);
  }
}

function rotateBackups(target) {
  const dir = getBackupDir();
  if (!fs.existsSync(target)) return;
  fs.mkdirSync(dir, { recursive: true });
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate()),
    '-', pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds()),
    '-', pad(Math.floor(now.getMilliseconds() / 10))
  ].join('');
  fs.copyFileSync(target, path.join(dir, 'worklife-' + stamp + '.json'));

  const old = fs.readdirSync(dir)
    .filter(name => name.startsWith('worklife-') && name.endsWith('.json'))
    .sort();
  while (old.length > MAX_BACKUPS) {
    fs.unlinkSync(path.join(dir, old.shift()));
  }
}

function writeData(data, dataPath) {
  const resolved = dataPath || getDataPath();
  const existedBefore = fs.existsSync(resolved);
  const target = ensureDataFile(resolved);
  if (existedBefore) rotateBackups(target);
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, target);
  return target;
}

module.exports = {
  DEFAULT_DATA_DIR, MAX_BACKUPS,
  getDataDir, getDataPath, getBackupDir,
  defaultData, ensureDataFile, readData, writeData,
  migrateLegacyData, rotateBackups
};
