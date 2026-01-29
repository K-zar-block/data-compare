import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import * as url from 'url';
import { DuckDBService } from './services/duckdb.service';

let mainWindow: BrowserWindow | null;
const duckDBService = new DuckDBService();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  // Load Angular app
  // Try dev server first, fallback to production build
  const isDev = !app.isPackaged;
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:4200');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadURL(
      url.format({
        pathname: path.join(__dirname, '../data-comparison-tool/browser/index.html'),
        protocol: 'file:',
        slashes: true
      })
    );
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await duckDBService.initialize();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    duckDBService.close();
    app.quit();
  }
});

// IPC Handlers for data operations
ipcMain.handle('load-csv', async (event, filePath: string) => {
  return await duckDBService.loadCSV(filePath);
});

ipcMain.handle('load-snowflake', async (event, config: any) => {
  return await duckDBService.loadFromSnowflake(config);
});

ipcMain.handle('load-synapse', async (event, config: any) => {
  return await duckDBService.loadFromSynapse(config);
});

ipcMain.handle('load-athena', async (event, config: any) => {
  return await duckDBService.loadFromAthena(config);
});

ipcMain.handle('compare-data', async (event, comparison: any) => {
  return await duckDBService.compareData(comparison);
});

ipcMain.handle('execute-query', async (event, query: string) => {
  return await duckDBService.executeQuery(query);
});
