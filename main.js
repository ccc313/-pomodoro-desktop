/**
 * 番茄钟 - Electron 主进程
 * 负责：窗口管理、系统托盘、桌面通知、与渲染进程的 IPC 通信
 */

const { app, BrowserWindow, Notification, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;

// ---- 创建主窗口 ----
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 640,
    minWidth: 380,
    minHeight: 580,
    resizable: true,
    title: '番茄钟',
    backgroundColor: '#f0f2f5',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');

  // 关闭窗口时隐藏到托盘而非退出
  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

// ---- 生成托盘图标（纯红色圆形） ----
function createInitialIcon() {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - size / 2;
      const dy = y - size / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const i = (y * size + x) * 4;
      if (dist < size / 2 - 2) {
        buf[i] = 0xff; buf[i + 1] = 0x6b; buf[i + 2] = 0x6b; buf[i + 3] = 0xff;
      } else {
        buf[i + 3] = 0x00;
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

// ---- 创建系统托盘 ----
function createTray() {
  tray = new Tray(createInitialIcon());
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  tray.setToolTip('番茄钟');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow.isVisible()) mainWindow.hide();
    else mainWindow.show();
  });
}

// ---- 应用启动 ----
app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---- IPC：桌面通知 ----
ipcMain.handle('notify', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    const n = new Notification({ title, body, silent: false });
    n.show();
    n.on('click', () => mainWindow.show());
  }
});

// ---- IPC：更新托盘提示文字 ----
ipcMain.handle('set-tray-title', (_event, text) => {
  if (tray) tray.setToolTip(text || '番茄钟');
});

// ---- IPC：更新托盘图标（显示进度弧） ----
ipcMain.handle('set-tray-icon', (_event, dataUrl) => {
  if (tray && dataUrl) {
    const icon = nativeImage.createFromDataURL(dataUrl);
    tray.setImage(icon);
  }
});
