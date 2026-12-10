import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { IPC } from '@shared/api';
import type { AppSettings, ChatSendOptions } from '@shared/api';
import { chatCancel, chatKill, chatLoad, chatNew, chatSend } from './chat';
import { loadSettings, saveSettings } from './settings';
import { findCouncilRoot, getStatus, isCouncilRoot } from './council';
import { ptyKill, ptyResize, ptyRestart, ptyStart, ptyWrite } from './pty';
import { listPending, listSessions, readSafeFile, stopWatch, watchCouncil } from './files';

let win: BrowserWindow | null = null;
let settings: AppSettings;

const currentRoot = (): string | null => findCouncilRoot(settings).root;
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function rewatch(): void {
  watchCouncil(currentRoot(), () => {
    if (win && !win.isDestroyed()) win.webContents.send(IPC.filesChanged);
  });
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1000,
    backgroundColor: '#1a1a1a',
    title: 'IKiot Council',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    e.preventDefault();
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  });
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
  win.on('closed', () => {
    win = null;
  });
}

function registerIpc(): void {
  ipcMain.handle(IPC.getStatus, () => getStatus(settings));

  ipcMain.handle(IPC.ptyStart, (e, cols: unknown, rows: unknown) => {
    if (!isNum(cols) || !isNum(rows)) return { ok: false, error: 'Tham số không hợp lệ' };
    return ptyStart(e.sender, currentRoot(), settings.claudeCommand, cols, rows);
  });
  ipcMain.handle(IPC.ptyRestart, (e, cols: unknown, rows: unknown) => {
    if (!isNum(cols) || !isNum(rows)) return { ok: false, error: 'Tham số không hợp lệ' };
    return ptyRestart(e.sender, currentRoot(), settings.claudeCommand, cols, rows);
  });
  ipcMain.on(IPC.ptyWrite, (_e, data: unknown) => {
    if (typeof data === 'string') ptyWrite(data);
  });
  ipcMain.on(IPC.ptyResize, (_e, cols: unknown, rows: unknown) => {
    if (isNum(cols) && isNum(rows)) ptyResize(Math.floor(cols), Math.floor(rows));
  });

  ipcMain.handle(IPC.listSessions, () => {
    const r = currentRoot();
    return r ? listSessions(r) : [];
  });
  ipcMain.handle(IPC.listPending, () => {
    const r = currentRoot();
    return r ? listPending(r) : [];
  });
  ipcMain.handle(IPC.readFile, (_e, rel: unknown) => {
    const r = currentRoot();
    if (!r) return { ok: false, error: 'Không tìm thấy thư mục IKiot-Council' };
    if (typeof rel !== 'string') return { ok: false, error: 'Đường dẫn không hợp lệ' };
    return readSafeFile(r, rel);
  });

  ipcMain.handle(IPC.chatSend, (_e, text: unknown, opts: unknown) => {
    if (typeof text !== 'string' || !text.trim() || text.length > 20000) return { ok: false, error: 'Nội dung không hợp lệ' };
    if (opts !== undefined && opts !== null && (typeof opts !== 'object' || Array.isArray(opts))) {
      return { ok: false, error: 'Tham số không hợp lệ' };
    }
    const o = (opts ?? {}) as { allowKnowledgeWrite?: unknown };
    if (o.allowKnowledgeWrite !== undefined && typeof o.allowKnowledgeWrite !== 'boolean') {
      return { ok: false, error: 'Tham số không hợp lệ' };
    }
    const chatOpts: ChatSendOptions = { allowKnowledgeWrite: o.allowKnowledgeWrite };
    return chatSend(text, chatOpts, currentRoot(), settings.claudeCommand, (ev) => {
      if (win && !win.isDestroyed()) win.webContents.send(IPC.chatEvent, ev);
    });
  });
  ipcMain.on(IPC.chatCancel, () => chatCancel());
  ipcMain.handle(IPC.chatNew, () => chatNew());
  ipcMain.handle(IPC.chatLoad, () => chatLoad());

  ipcMain.handle(IPC.getSettings, () => settings);
  ipcMain.handle(IPC.saveSettings, (_e, s: unknown) => {
    settings = saveSettings(s);
    rewatch();
    return settings;
  });
  ipcMain.handle(IPC.pickCouncilRoot, async () => {
    const opts = { properties: ['openDirectory' as const] };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths[0]) return null;
    const dir = res.filePaths[0];
    if (!isCouncilRoot(dir)) return null;
    settings = saveSettings({ ...settings, councilRootOverride: dir });
    rewatch();
    return dir;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    settings = loadSettings();
    registerIpc();
    createWindow();
    rewatch();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    ptyKill();
    chatKill();
    stopWatch();
  });
}
