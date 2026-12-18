const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  on: (ch, fn) => { if (['world', 'cmd', 'settings', 'enter'].includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d)); },
  ready: () => ipcRenderer.send('ready'),
  tool: (t) => ipcRenderer.send('tool', t),
  save: (o) => ipcRenderer.send('save', o),
  config: () => ipcRenderer.send('config'),
  leave: (m) => ipcRenderer.send('leave', m),
  capture: (v) => ipcRenderer.send('capture', !!v),
});
