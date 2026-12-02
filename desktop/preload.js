// 게임 화면에 업데이트 다운로드 기능만 열어 줌 (js/update.js)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  arch: process.arch,
  download(url, v, onProgress) {
    const h = (_, p) => onProgress(p);
    ipcRenderer.on('upd-progress', h);
    return ipcRenderer.invoke('upd-download', url, v).finally(() => ipcRenderer.removeListener('upd-progress', h));
  }
});
