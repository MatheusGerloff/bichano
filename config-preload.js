const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('cfg', {
  get: () => ipcRenderer.invoke('cfg:get'),
  set: (o) => ipcRenderer.invoke('cfg:set', o),
  add: () => ipcRenderer.invoke('cfg:add'),
  login: (v) => ipcRenderer.invoke('cfg:login', v),
  on: (fn) => ipcRenderer.on('cfg', (_e, d) => fn(d)),
});
