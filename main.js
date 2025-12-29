const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');

// --- SETUP LOGGING ---
autoUpdater.logger = log;
autoUpdater.logger.transports.file.level = 'info';
log.info('App starting...');

// Jalankan Server Backend
require('./server'); 

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Aplikasi Kasir Offline",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false // Biar bisa komunikasi Frontend <-> Backend
    },
    autoHideMenuBar: true
  });

  // Load Aplikasi
  setTimeout(() => {
    mainWindow.loadURL('http://localhost:5000');
  }, 1000);

  mainWindow.on('closed', function () {
    mainWindow = null;
  });

  // --- LOGIKA UPDATE ---
  // Cek update begitu aplikasi dibuka
  mainWindow.once('ready-to-show', () => {
    autoUpdater.checkForUpdatesAndNotify();
  });
}

app.on('ready', createWindow);

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', function () {
  if (mainWindow === null) createWindow();
});

// --- KOMUNIKASI UPDATE KE FRONTEND (Opsional, untuk UI) ---
// Ini mengirim pesan ke React: "Sedang download...", "Update siap install"
autoUpdater.on('checking-for-update', () => {
  log.info('Checking for update...');
});
autoUpdater.on('update-available', (info) => {
  log.info('Update available.');
  // Nanti bisa kirim notifikasi ke React di sini
});
autoUpdater.on('update-not-available', (info) => {
  log.info('Update not available.');
});
autoUpdater.on('error', (err) => {
  log.error('Error in auto-updater. ' + err);
});
autoUpdater.on('download-progress', (progressObj) => {
  let log_message = "Download speed: " + progressObj.bytesPerSecond;
  log_message = log_message + ' - Downloaded ' + progressObj.percent + '%';
  log.info(log_message);
});
autoUpdater.on('update-downloaded', (info) => {
  log.info('Update downloaded');
  // Otomatis install saat aplikasi ditutup
});