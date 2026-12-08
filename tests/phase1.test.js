'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const store = require('../src/main/store');
const { registerIpc } = require('../src/main/ipc');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'worklife-phase1-'));
}

function makeHarness(overrides) {
  const handlers = {};
  const ipcMain = { handle: (name, fn) => { handlers[name] = fn; } };
  const shell = { openPath: async (p) => p };
  let dialogResponses = overrides && overrides.dialogResponses ? { ...overrides.dialogResponses } : {};
  let savedPath = null;
  const dialog = {
    showSaveDialog: async (opts) => {
      if (dialogResponses.saveCancel) return { canceled: true };
      savedPath = dialogResponses.savePath || path.join(os.tmpdir(), 'backup.json');
      return { canceled: false, filePath: savedPath };
    },
    showOpenDialog: async () => {
      if (dialogResponses.openCancel) return { canceled: true };
      return { canceled: false, filePaths: [dialogResponses.openPath || savedPath] };
    },
    showMessageBox: async () => {
      const key = dialogResponses.messageKey || 'confirm';
      return { response: dialogResponses[key] != null ? dialogResponses[key] : 1 };
    }
  };
  registerIpc({ ipcMain, shell, dialog, store });
  return { handlers, shell, dialog, getSavedPath: () => savedPath };
}

test('阶段1：data:read / data:write 通道可用', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  const fakeStore = {
    readData: () => store.readData(target),
    writeData: (d) => store.writeData(d, target),
    getDataPath: () => target,
    defaultData: () => store.defaultData()
  };
  const handlers = {};
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {}, dialog: {}, store: fakeStore
  });
  assert.ok(handlers['data:read']);
  assert.ok(handlers['data:write']);

  const data = await handlers['data:read']();
  data.quickNotes.push({ id: 'x', text: 'hello' });
  await handlers['data:write']({}, data);
  const loaded = await handlers['data:read']();
  assert.equal(loaded.quickNotes[0].text, 'hello');
});

test('阶段1：备份导出生成副本文件', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  store.writeData(store.defaultData(), target);
  const backupPath = path.join(dir, 'backup.json');

  const handlers = {};
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {},
    dialog: {
      showSaveDialog: async () => ({ canceled: false, filePath: backupPath }),
      showMessageBox: async () => ({ response: 0 }),
      showOpenDialog: async () => ({ canceled: true, filePaths: [] })
    },
    store: {
      ...store,
      getDataPath: () => target
    }
  });

  const result = await handlers['backup:export']();
  assert.equal(result.ok, true);
  assert.ok(fs.existsSync(backupPath), '备份文件应存在');
  assert.equal(JSON.parse(fs.readFileSync(backupPath, 'utf8')).version, 1);
});

test('阶段1：恢复需二次确认，取消时不改动数据', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  const original = store.defaultData();
  original.quickNotes.push({ id: 'a', text: '原始数据' });
  store.writeData(original, target);

  const backup = path.join(dir, 'backup.json');
  fs.writeFileSync(backup, JSON.stringify({ version: 1, quickNotes: [{ id: 'b', text: '备份数据' }] }), 'utf8');

  const handlers = {};
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {},
    dialog: {
      showMessageBox: async () => ({ response: 0 }),
      showOpenDialog: async () => ({ canceled: false, filePaths: [backup] }),
      showSaveDialog: async () => ({ canceled: true })
    },
    store: { ...store, getDataPath: () => target }
  });

  const result = await handlers['backup:restore']();
  assert.equal(result.ok, false);
  assert.equal(result.canceled, true);
  assert.equal(store.readData(target).quickNotes[0].text, '原始数据');
});

test('阶段1：确认恢复后数据被覆盖', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  store.writeData(store.defaultData(), target);
  const backup = path.join(dir, 'backup.json');
  const backupData = store.defaultData();
  backupData.quickNotes.push({ id: 'b', text: '恢复的数据' });
  fs.writeFileSync(backup, JSON.stringify(backupData), 'utf8');

  const handlers = {};
  let messageCalls = 0;
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {},
    dialog: {
      showMessageBox: async () => { messageCalls++; return { response: 1 }; },
      showOpenDialog: async () => ({ canceled: false, filePaths: [backup] }),
      showSaveDialog: async () => ({ canceled: true })
    },
    store: {
      ...store,
      getDataPath: () => target,
      writeData: (d) => store.writeData(d, target)
    }
  });

  const result = await handlers['backup:restore']();
  assert.equal(result.ok, true);
  assert.ok(messageCalls >= 1, '必须弹出二次确认');
  assert.equal(store.readData(target).quickNotes[0].text, '恢复的数据');
});

test('阶段1：清空数据需确认，取消后数据保留', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  const data = store.defaultData();
  data.quickNotes.push({ id: 'k', text: '别删我' });
  store.writeData(data, target);

  const handlers = {};
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {},
    dialog: {
      showMessageBox: async () => ({ response: 0 }),
      showSaveDialog: async () => ({ canceled: true }),
      showOpenDialog: async () => ({ canceled: true, filePaths: [] })
    },
    store: { ...store, getDataPath: () => target }
  });

  const result = await handlers['data:clear']();
  assert.equal(result.ok, false);
  assert.equal(store.readData(target).quickNotes[0].text, '别删我');
});

test('阶段1：损坏的备份文件被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'worklife.json');
  store.writeData(store.defaultData(), target);
  const broken = path.join(dir, 'broken.json');
  fs.writeFileSync(broken, 'not json', 'utf8');

  const handlers = {};
  registerIpc({
    ipcMain: { handle: (n, fn) => { handlers[n] = fn; } },
    shell: {},
    dialog: {
      showMessageBox: async () => ({ response: 1 }),
      showOpenDialog: async () => ({ canceled: false, filePaths: [broken] }),
      showSaveDialog: async () => ({ canceled: true })
    },
    store: { ...store, getDataPath: () => target }
  });

  await assert.rejects(() => handlers['backup:restore'](), /不是有效的 JSON/);
});
