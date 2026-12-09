'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const store = require('../src/main/store');

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worklife-location-'));
  const previous = process.env.WORKLIFE_DATA_DIR;
  const previousLegacy = process.env.WORKLIFE_LEGACY_DATA;
  process.env.WORKLIFE_DATA_DIR = dir;
  delete process.env.WORKLIFE_LEGACY_DATA;
  try {
    return fn(dir);
  } finally {
    if (previous === undefined) delete process.env.WORKLIFE_DATA_DIR;
    else process.env.WORKLIFE_DATA_DIR = previous;
    if (previousLegacy === undefined) delete process.env.WORKLIFE_LEGACY_DATA;
    else process.env.WORKLIFE_LEGACY_DATA = previousLegacy;
  }
}

test('数据位置1：默认目录固定在项目目录，与 exe 安装目录分离', () => {
  assert.equal(store.DEFAULT_DATA_DIR, path.join('D:', '李慧的App', '个人工作台数据'));
  assert.equal(store.getDataPath(), path.join(store.DEFAULT_DATA_DIR, 'worklife.json'));
  assert.doesNotMatch(store.DEFAULT_DATA_DIR, /win-unpacked|Program Files/);
});

test('数据位置2：环境变量可覆盖数据目录（测试隔离）', () => {
  withTempDir(dir => {
    assert.equal(store.getDataPath(), path.join(dir, 'worklife.json'));
    assert.equal(store.getBackupDir(), path.join(dir, '备份'));
  });
});

test('数据位置3：旧位置有真实数据时自动迁移，内容完整', () => {
  withTempDir(() => {
    const legacy = path.join(process.env.WORKLIFE_DATA_DIR, 'legacy.json');
    const data = store.defaultData();
    data.quickNotes.push({ id: 'old', text: '昨天的数据', createdAt: '2026-12-08T10:00:00.000Z' });
    data.todayTasks.push({ id: 'old-task', title: '昨天的计划', date: '2026-12-08' });
    fs.writeFileSync(legacy, JSON.stringify(data), 'utf8');
    process.env.WORKLIFE_LEGACY_DATA = legacy;

    store.ensureDataFile();
    const loaded = store.readData();
    assert.equal(loaded.quickNotes[0].text, '昨天的数据');
    assert.equal(loaded.todayTasks[0].title, '昨天的计划');
  });
});

test('数据位置4：测试数据不会被误迁移为新数据', () => {
  withTempDir(() => {
    const legacy = path.join(process.env.WORKLIFE_DATA_DIR, 'test-only.json');
    const data = store.defaultData();
    data.quickNotes.push({ id: 'e2e', text: 'e2e-restart-marker-123', createdAt: '2026-12-08T10:00:00.000Z' });
    fs.writeFileSync(legacy, JSON.stringify(data), 'utf8');
    process.env.WORKLIFE_LEGACY_DATA = legacy;

    store.ensureDataFile();
    assert.equal(store.readData().quickNotes.length, 0);
  });
});

test('数据位置5：已有数据文件时不覆盖用户数据', () => {
  withTempDir(() => {
    const target = store.getDataPath();
    const current = store.defaultData();
    current.quickNotes.push({ id: 'current', text: '当前数据' });
    store.writeData(current);

    const legacy = path.join(process.env.WORKLIFE_DATA_DIR, 'legacy.json');
    const old = store.defaultData();
    old.quickNotes.push({ id: 'old', text: '旧数据' });
    fs.writeFileSync(legacy, JSON.stringify(old), 'utf8');
    process.env.WORKLIFE_LEGACY_DATA = legacy;

    store.ensureDataFile();
    assert.equal(store.readData().quickNotes[0].text, '当前数据');
  });
});

test('数据位置6：每次写入前自动备份，保留上一版内容', () => {
  withTempDir(() => {
    const target = store.getDataPath();
    const data = store.defaultData();
    data.quickNotes.push({ id: 'n1', text: '第一版' });
    store.writeData(data);
    const initialBackups = fs.existsSync(store.getBackupDir()) ? fs.readdirSync(store.getBackupDir()) : [];
    assert.equal(initialBackups.length, 0, '首次创建无需备份');

    data.quickNotes.push({ id: 'n2', text: '第二版' });
    store.writeData(data);

    const backups = fs.readdirSync(store.getBackupDir());
    assert.equal(backups.length, 1);
    const backed = JSON.parse(fs.readFileSync(path.join(store.getBackupDir(), backups[0]), 'utf8'));
    assert.equal(backed.quickNotes.length, 1, '备份应是写入前的版本');
    assert.equal(backed.quickNotes[0].text, '第一版');
  });
});

test('数据位置7：备份按数量轮转，最多保留 10 份', () => {
  withTempDir(() => {
    const data = store.defaultData();
    for (let i = 0; i < 13; i++) {
      data.quickNotes.push({ id: 'n' + i, text: '第' + i + '次', createdAt: new Date().toISOString() });
      store.writeData(data);
    }
    const backups = fs.readdirSync(store.getBackupDir());
    assert.equal(backups.length, store.MAX_BACKUPS);
    assert.ok(backups.every(name => name.startsWith('worklife-') && name.endsWith('.json')));
  });
});

test('数据位置8：写入仍为原子操作，不残留临时文件', () => {
  withTempDir(() => {
    const target = store.getDataPath();
    store.writeData(store.defaultData());
    assert.ok(fs.existsSync(target));
    assert.equal(fs.existsSync(target + '.tmp'), false);
  });
});
