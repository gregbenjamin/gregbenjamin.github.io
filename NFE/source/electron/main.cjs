// Desktop shell for NFE 6.0. Loads the same offline web build; no network access is required.
const { app, BrowserWindow, shell, Menu, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const NOTICE = 'For test and research purposes only.';
const DETAIL = 'The NFE 6.0 calculator implements the framework in Greg Benjamin\'s paper and was built by Yobie Benjamin and Greg Benjamin.\n\n'
  + 'It is not investment, credit or financial advice, and not a valuation or share-price forecast. Its peer anchors have not been validated on outcome data. '
  + 'Do not use it as the basis for any financial decision.';

async function acknowledge() {
  const flag = path.join(app.getPath('userData'), 'research-notice-accepted');
  if (fs.existsSync(flag)) return true;
  const { response } = await dialog.showMessageBox({
    type: 'warning', title: 'NFE 6.0', message: NOTICE, detail: DETAIL,
    buttons: ['I understand', 'Quit'], defaultId: 0, cancelId: 1, noLink: true,
  });
  if (response !== 0) return false;
  try { fs.mkdirSync(path.dirname(flag), { recursive: true }); fs.writeFileSync(flag, new Date().toISOString()); } catch {}
  return true;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320, height: 900, minWidth: 380, backgroundColor: '#1b2a2f', title: 'NFE 6.0 — for test and research purposes only',
    icon: path.join(__dirname, '..', 'dist', 'icons', 'icon-512.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.on('page-title-updated', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}
Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
  { role: 'fileMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
  { label: 'Help', submenu: [{ label: 'About this research tool', click: () => dialog.showMessageBox({ type: 'info', title: 'NFE 6.0', message: NOTICE, detail: DETAIL }) },
    { label: 'Read the NFE 6.0 paper', click: () => shell.openExternal('https://gregbenjamin.github.io/NFE/paper/NFE_6.0_Greg_Benjamin.pdf') }] },
]));
app.whenReady().then(async () => {
  if (!(await acknowledge())) { app.quit(); return; }
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
