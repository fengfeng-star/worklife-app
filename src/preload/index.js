'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  readData: () => ipcRenderer.invoke('data:read'),
  writeData: (data) => ipcRenderer.invoke('data:write', data),
  getDataPath: () => ipcRenderer.invoke('data:path'),
  openFolder: () => ipcRenderer.invoke('file:openFolder'),
  exportBackup: () => ipcRenderer.invoke('backup:export'),
  restoreBackup: () => ipcRenderer.invoke('backup:restore'),
  clearData: () => ipcRenderer.invoke('data:clear')
});
