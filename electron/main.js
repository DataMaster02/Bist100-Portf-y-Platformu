/**
 * Electron Ana Süreç
 * Python backend'i başlatır, BrowserWindow açar
 */
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const isDev = !app.isPackaged;

let mainWindow;
let pythonProcess;

// ── Python Backend Başlat ─────────────────────────────────────────────────────
function startPythonBackend() {
  const backendDir = isDev
    ? path.join(__dirname, '..', '..', 'backend')
    : path.join(process.resourcesPath, 'backend');

  const pythonExe = process.platform === 'win32' ? 'python' : 'python3';

  pythonProcess = spawn(pythonExe, ['-m', 'uvicorn', 'main:app', '--port', '8000'], {
    cwd: backendDir,
    env: { ...process.env, PYTHONPATH: backendDir },
  });

  pythonProcess.stdout.on('data', (d) => console.log('[Python]', d.toString()));
  pythonProcess.stderr.on('data', (d) => console.error('[Python ERR]', d.toString()));
  pythonProcess.on('close', (code) => console.log('[Python] çıktı:', code));
}

// ── Ana Pencere ───────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width:  1440,
    height: 900,
    minWidth:  1200,
    minHeight: 700,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0d0d0f',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, 'icon.png'),
  });

  if (isDev) {
    // Dev: Vite dev server
    setTimeout(() => mainWindow.loadURL('http://localhost:5173'), 3000);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });

  // Dış linkler varsayılan tarayıcıda açılsın
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ── IPC Handlers ──────────────────────────────────────────────────────────────
ipcMain.handle('get-version', () => app.getVersion());
ipcMain.handle('get-platform', () => process.platform);

// ── App Yaşam Döngüsü ─────────────────────────────────────────────────────────
app.whenReady().then(() => {
  startPythonBackend();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (pythonProcess) pythonProcess.kill();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (pythonProcess) pythonProcess.kill();
});
