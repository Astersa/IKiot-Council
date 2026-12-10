import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC } from '@shared/api';
import type { ChatEvent, CouncilApi,PtyExitInfo, Unsubscribe } from '@shared/api';

function subscribe<T extends unknown[]>(channel: string, cb: (...args: T) => void): Unsubscribe {
  const listener = (_e: IpcRendererEvent, ...args: unknown[]) => cb(...(args as T));
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: CouncilApi = {
  getStatus: () => ipcRenderer.invoke(IPC.getStatus),

  ptyStart: (cols, rows) => ipcRenderer.invoke(IPC.ptyStart, cols, rows),
  ptyWrite: (data) => ipcRenderer.send(IPC.ptyWrite, data),
  ptyResize: (cols, rows) => ipcRenderer.send(IPC.ptyResize, cols, rows),
  ptyRestart: (cols, rows) => ipcRenderer.invoke(IPC.ptyRestart, cols, rows),
  onPtyData: (cb) => subscribe<[string]>(IPC.ptyData, cb),
  onPtyExit: (cb) => subscribe<[PtyExitInfo]>(IPC.ptyExit, cb),
  sendCommand: (text) => ipcRenderer.send(IPC.ptyWrite, text + '\r'),

  listSessions: () => ipcRenderer.invoke(IPC.listSessions),
  listPending: () => ipcRenderer.invoke(IPC.listPending),
  readFile: (relPath) => ipcRenderer.invoke(IPC.readFile, relPath),
  onFilesChanged: (cb) => subscribe<[]>(IPC.filesChanged, cb),

  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  saveSettings: (s) => ipcRenderer.invoke(IPC.saveSettings, s),
  pickCouncilRoot: () => ipcRenderer.invoke(IPC.pickCouncilRoot),

  chatSend: (text, opts) => ipcRenderer.invoke(IPC.chatSend, text, opts),
  chatCancel: () => ipcRenderer.send(IPC.chatCancel),
  chatNew: () => ipcRenderer.invoke(IPC.chatNew),
  chatLoad: () => ipcRenderer.invoke(IPC.chatLoad),
  onChatEvent: (cb) => subscribe<[ChatEvent]>(IPC.chatEvent, cb),
};

contextBridge.exposeInMainWorld('council', api);
