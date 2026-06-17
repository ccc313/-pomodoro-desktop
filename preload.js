const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  notify: (title, body) => ipcRenderer.invoke('notify', { title, body }),
  setTrayTitle: (text) => ipcRenderer.invoke('set-tray-title', text),
  setTrayIcon: (dataUrl) => ipcRenderer.invoke('set-tray-icon', dataUrl),
});
