'use strict';

const fs = require('fs');
const path = require('path');

function registerIpc({ ipcMain, shell, dialog, store }) {
  ipcMain.handle('data:read', () => {
    return store.readData();
  });

  ipcMain.handle('data:write', (_event, data) => {
    store.writeData(data);
    return true;
  });

  ipcMain.handle('data:path', () => {
    return store.getDataPath();
  });

  ipcMain.handle('file:openFolder', () => {
    return shell.openPath(path.dirname(store.getDataPath()));
  });

  ipcMain.handle('backup:export', async () => {
    const result = await dialog.showSaveDialog({
      title: '备份数据',
      defaultPath: 'worklife-' + new Date().toISOString().slice(0, 10) + '.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    fs.copyFileSync(store.getDataPath(), result.filePath);
    return { ok: true, filePath: result.filePath };
  });

  ipcMain.handle('backup:restore', async () => {
    const confirm = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['取消', '确认恢复'],
      defaultId: 0,
      title: '恢复数据',
      message: '恢复会覆盖当前全部数据，确定继续吗？'
    });
    if (confirm.response !== 1) return { ok: false, canceled: true };

    const result = await dialog.showOpenDialog({
      title: '选择备份文件',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    });
    if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true };

    const source = result.filePaths[0];
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(source, 'utf8'));
    } catch (err) {
      throw new Error('备份文件不是有效的 JSON：' + err.message);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('备份文件结构不正确');
    }
    store.writeData(parsed);
    return { ok: true, filePath: source };
  });

  ipcMain.handle('data:clear', async () => {
    const confirm = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['取消', '确认清空'],
      defaultId: 0,
      title: '清空数据',
      message: '这会删除全部数据且不可撤销，确定继续吗？'
    });
    if (confirm.response !== 1) return { ok: false, canceled: true };
    store.writeData(store.defaultData());
    return { ok: true };
  });
}

module.exports = { registerIpc };
