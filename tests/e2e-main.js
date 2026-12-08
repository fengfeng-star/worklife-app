'use strict';

const { app, BrowserWindow, session, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const store = require('../src/main/store');
const { registerIpc } = require('../src/main/ipc');

const mode = process.argv[2] || 'verify';
const RESULT = path.join(__dirname, 'e2e-result.json');
const MARKER = 'e2e-restart-marker-';

app.whenReady().then(async () => {
  const networkRequests = [];

  // 断网模拟：拦截并取消所有 http/https/ftp 请求，同时记录它们
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ftp://*/*'] },
    (details, callback) => {
      networkRequests.push(details.url);
      callback({ cancel: true });
    }
  );

  registerIpc({ ipcMain, shell, dialog, store });

  const dataPath = store.getDataPath();

  if (mode === 'write') {
    const data = store.readData();
    const marker = MARKER + Date.now();
    data.quickNotes.push({ id: 'e2e-write', text: marker, createdAt: new Date().toISOString() });
    data.todayTasks.push({
      id: 'e2e-task',
      title: '重启验证任务',
      date: new Date().toISOString().slice(0, 10),
      priority: 'high',
      completed: false,
      repeat: 'none'
    });
    store.writeData(data);
    fs.writeFileSync(RESULT, JSON.stringify({ mode, written: true, marker }, null, 2), 'utf8');
    app.quit();
    return;
  }

  // verify 模式：此时是从磁盘重新读取，等价于应用重启
  const reloaded = store.readData();
  const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false } });
  await win.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'));
  await new Promise(r => setTimeout(r, 600));

  const title = await win.webContents.executeJavaScript('document.title');
  const navCount = await win.webContents.executeJavaScript('document.querySelectorAll(".nav-item").length');
  const pageRendered = await win.webContents.executeJavaScript(
    '!!document.querySelector("#page") && document.querySelector("#page").innerHTML.length > 0'
  );

  const markerNote = reloaded.quickNotes.find(n => n.text && n.text.startsWith(MARKER));
  const markerTask = reloaded.todayTasks.find(t => t.id === 'e2e-task');

  const output = {
    mode,
    dataPath,
    dataFileExists: fs.existsSync(dataPath),
    noteSurvivedRestart: !!markerNote,
    noteText: markerNote ? markerNote.text : null,
    taskSurvivedRestart: !!markerTask,
    title,
    navCount,
    pageRendered,
    networkRequests,
    noNetworkRequests: networkRequests.length === 0
  };
  fs.writeFileSync(RESULT, JSON.stringify(output, null, 2), 'utf8');
  app.quit();
});
