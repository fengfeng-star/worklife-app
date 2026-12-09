'use strict';

const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const store = require('../src/main/store');
const { registerIpc } = require('../src/main/ipc');

app.whenReady().then(async () => {
  const dataPath = store.getDataPath();
  const parsed = store.readData();
  const checks = {
    dataPath,
    dataExists: fs.existsSync(dataPath),
    version: parsed.version,
    modules: Object.keys(parsed).sort()
  };
  fs.writeFileSync(
    path.join(__dirname, 'smoke-result.json'),
    JSON.stringify(checks, null, 2),
    'utf8'
  );
  registerIpc({
    ipcMain: { handle: () => {} },
    shell: { openPath: async () => '' },
    dialog: {},
    store
  });
  const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false } });
  await win.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'));
  const title = await win.webContents.executeJavaScript('document.title');
  checks.title = title;
  checks.logoLoaded = await win.webContents.executeJavaScript(
    "(function(){var img=document.querySelector('.brand-logo');return !!(img && img.complete && img.naturalWidth>0);})()"
  );
  fs.writeFileSync(
    path.join(__dirname, 'smoke-result.json'),
    JSON.stringify(checks, null, 2),
    'utf8'
  );
  app.quit();
});
