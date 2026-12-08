'use strict';

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

function getAppDataDir() {
  if (app && app.isPackaged) {
    const exeDir = path.dirname(app.getPath('exe'));
    return path.join(exeDir, 'data');
  }
  return path.join(__dirname, '..', '..', 'data');
}

function getDataPath() {
  return path.join(getAppDataDir(), 'worklife.json');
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
    games: { list: [], sessions: [] }
  };
}

function ensureDataFile(dataPath) {
  const target = dataPath || getDataPath();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target)) {
    fs.writeFileSync(target, JSON.stringify(defaultData(), null, 2), 'utf8');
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
      games: { ...base.games, ...(parsed.games || {}) }
    };
  } catch (err) {
    throw new Error('数据文件损坏，请使用备份恢复：' + err.message);
  }
}

function writeData(data, dataPath) {
  const target = ensureDataFile(dataPath);
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, target);
  return target;
}

module.exports = {
  getAppDataDir,
  getDataPath,
  defaultData,
  ensureDataFile,
  readData,
  writeData
};
