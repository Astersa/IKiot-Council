import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, CouncilStatus } from '@shared/api';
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
  const termRef = useRef<TerminalHandle>(null);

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

  const focusTerminal = useCallback(() => termRef.current?.focus(), []);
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
          focusTerminal={focusTerminal}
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
          <TerminalView ref={termRef} fontSize={settings?.fontSize ?? 14} />
        </main>
        {panelOpen && <RightPanel focusTerminal={focusTerminal} />}
      </div>
      {settingsOpen && settings && (
        <SettingsDialog settings={settings} status={status} onClose={() => setSettingsOpen(false)} onSaved={onSaved} />
      )}
    </div>
  );
}
