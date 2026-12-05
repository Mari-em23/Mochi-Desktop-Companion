const { contextBridge, ipcRenderer } = require('electron');

const INCOMING = new Set(['look', 'toggle-panel', 'walk-start', 'walk-end', 'dizzy']);

contextBridge.exposeInMainWorld('mochi', {
  loadStore: () => ipcRenderer.invoke('store-load'),
  saveStore: (data) => ipcRenderer.send('store-save', data),
  setOpen: (isOpen) => ipcRenderer.send('set-open', isOpen),
  dragBy: (dx, dy) => ipcRenderer.send('drag-by', dx, dy),
  walk: (dir, distance, mode) => ipcRenderer.send('walk', dir, distance, mode),
  stopWalk: () => ipcRenderer.send('walk-stop'),
  getStartup: () => ipcRenderer.invoke('startup-get'),
  setStartup: (on) => ipcRenderer.send('startup-set', on),
  quit: () => ipcRenderer.send('quit'),
  on: (channel, callback) => {
    if (INCOMING.has(channel)) ipcRenderer.on(channel, (_e, ...args) => callback(...args));
  },
});
