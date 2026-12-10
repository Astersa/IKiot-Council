import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, ChatSendOptions, CouncilStatus } from '@shared/api';
import { ChatView, type ChatHandle } from './components/ChatView';
import { Sidebar } from './components/Sidebar';
import { TerminalView, type TerminalHandle } from './components/TerminalView';
import { RightPanel } from './components/RightPanel';
import { SettingsDialog } from './components/SettingsDialog';

export function App(): JSX.Element {
  const [status, setStatus] = useState<CouncilStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [tab, setTab] = useState<'chat' | 'terminal'>('chat');
  // Start the terminal (a separate interactive Claude session) only once the tab is first opened.
  const [termOpened, setTermOpened] = useState(false);
  useEffect(() => {
    if (tab === 'terminal') setTermOpened(true);
  }, [tab]);
  const termRef = useRef<TerminalHandle>(null);
  const chatRef = useRef<ChatHandle>(null);

  const refresh = useCallback(async () => {
    try {
      setStatus(await window.council.getStatus());
    } catch (e) {
      setStatus(null);
      console.error(e);
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.council
      .getSettings()
      .then(setSettings)
      .catch((e: unknown) => console.error(e));
  }, [refresh]);

  const focusInput = useCallback(() => {
    if (tab === 'chat') chatRef.current?.focus();
    else termRef.current?.focus();
  }, [tab]);
  const send = useCallback(
    (text: string, opts?: ChatSendOptions) => {
      if (tab === 'chat') chatRef.current?.send(text, opts);
      else window.council.sendCommand(text);
    },
    [tab],
  );
  const newChat = useCallback(async () => {
    await chatRef.current?.newChat();
  }, []);
  const restartTerminal = useCallback(async () => {
    await termRef.current?.restart();
  }, []);

  const onSaved = useCallback(
    (s: AppSettings) => {
      setSettings(s);
      setSettingsOpen(false);
      void refresh();
    },
    [refresh],
  );

  const errors = (status?.errors ?? []).filter((e) => !dismissed.includes(e));

  return (
    <div className="app">
      {errors.length > 0 && (
        <div className="banners">
          {errors.map((e) => (
            <div className="banner" key={e}>
              <span>⚠ {e}</span>
              <button className="btn-icon" title="Ẩn" onClick={() => setDismissed((d) => [...d, e])}>
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <div className={`layout ${panelOpen ? '' : 'panel-closed'}`}>
        <Sidebar
          status={status}
          onRefresh={() => void refresh()}
          onOpenSettings={() => setSettingsOpen(true)}
          focusInput={focusInput}
          send={send}
          chatActive={tab === 'chat'}
          newChat={newChat}
          restartTerminal={restartTerminal}
        />
        <main className="center">
          <button
            className="btn-icon panel-toggle"
            title={panelOpen ? 'Ẩn bảng bên phải' : 'Hiện bảng bên phải'}
            onClick={() => setPanelOpen((o) => !o)}
          >
            {panelOpen ? '⟩' : '⟨'}
          </button>
          <div className="center-tabs">
            <button className={`ctab ${tab === 'chat' ? 'active' : ''}`} onClick={() => setTab('chat')}>
              💬 Họp
            </button>
            <button className={`ctab ${tab === 'terminal' ? 'active' : ''}`} onClick={() => setTab('terminal')}>
              ⌨ Terminal
            </button>
          </div>
          <div className="center-pane" style={{ display: tab === 'chat' ? 'flex' : 'none' }}>
            <ChatView ref={chatRef} />
          </div>
          <div className="center-pane" style={{ display: tab === 'terminal' ? 'flex' : 'none' }}>
            {termOpened && <TerminalView ref={termRef} fontSize={settings?.fontSize ?? 14} />}
          </div>
        </main>
        {panelOpen && <RightPanel send={send} focusInput={focusInput} />}
      </div>
      {settingsOpen && settings && (
        <SettingsDialog settings={settings} status={status} onClose={() => setSettingsOpen(false)} onSaved={onSaved} />
      )}
    </div>
  );
}
