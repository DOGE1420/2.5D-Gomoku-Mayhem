// PC(Windows · macOS) 앱: 게임 파일을 app:// 주소로 열어 오두막 모델까지 앱 안에서 읽음
const { app, BrowserWindow, protocol, net, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, 'app');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#000000', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  // 업데이트: 새 파일을 다운로드 폴더에 받고, Windows 는 새 exe 를 실행하고 종료 · macOS 는 Finder 로 보여 줌
  ipcMain.handle('upd-download', (e, url, v) => new Promise((resolve) => {
    if (!/^https:\/\/github\.com\/DOGE1420\/2\.5D-Gomoku-Mayhem\/releases\/download\//i.test(url)) return resolve(false);
    win.webContents.session.once('will-download', (_, item) => {
      const ext = path.extname(item.getFilename()) || (process.platform === 'win32' ? '.exe' : '.zip');
      const file = path.join(app.getPath('downloads'), 'GomokuMayhem-' + String(v).replace(/\D/g, '') + (process.platform === 'darwin' ? '-' + process.arch : '') + ext);
      item.setSavePath(file);
      item.on('updated', () => {
        const total = item.getTotalBytes();
        if (total) win.webContents.send('upd-progress', Math.floor(item.getReceivedBytes() / total * 100));
      });
      item.once('done', (_, state) => {
        if (state !== 'completed') return resolve(false);
        resolve(true);
        if (process.platform === 'win32') setTimeout(() => { shell.openPath(file); app.quit(); }, 1200);
        else shell.showItemInFolder(file);
      });
    });
    win.webContents.downloadURL(url);
  }));
  win.maximize();
  win.loadURL('app://game/index.html');
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
});
app.on('window-all-closed', () => app.quit());
