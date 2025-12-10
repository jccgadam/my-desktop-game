const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow;

// 检测是否是开发模式（通过检查 dev server 是否运行）
const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 850,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 开发模式加载 dev server，生产模式加载打包文件
  if (isDev) {
    mainWindow.loadURL('http://localhost:8080');
    mainWindow.webContents.openDevTools(); // 开发模式自动打开调试工具
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
