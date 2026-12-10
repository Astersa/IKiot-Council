import React, { useEffect, useState } from 'react';
import type { AppSettings, CouncilStatus } from '@shared/api';

interface Props {
  settings: AppSettings;
  status: CouncilStatus | null;
  onClose: () => void;
  onSaved: (s: AppSettings) => void;
}

export function SettingsDialog({ settings, status, onClose, onSaved }: Props): JSX.Element {
  const [root, setRoot] = useState<string | null>(settings.councilRootOverride);
  const [cmd, setCmd] = useState(settings.claudeCommand);
  const [font, setFont] = useState(settings.fontSize);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const pick = async (): Promise<void> => {
    const p = await window.council.pickCouncilRoot();
    if (p) setRoot(p);
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    try {
      const size = Math.min(24, Math.max(10, Math.round(font) || 14));
      const saved = await window.council.saveSettings({
        councilRootOverride: root,
        claudeCommand: cmd.trim() || 'claude',
        fontSize: size,
      });
      onSaved(saved);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Cài đặt">
        <h2>Cài đặt</h2>

        <label className="field">
          <span>Thư mục Council</span>
          <div className="muted mono small-text">
            {root ? `Ghi đè: ${root}` : `Tự động${status?.root ? ` (${status.root})` : ''}`}
          </div>
          <div className="btn-row">
            <button className="btn" onClick={() => void pick()}>
              Chọn thư mục…
            </button>
            <button className="btn ghost" onClick={() => setRoot(null)} disabled={root === null}>
              Tự động
            </button>
          </div>
        </label>

        <label className="field">
          <span>Lệnh Claude</span>
          <input className="input" value={cmd} placeholder="claude" onChange={(e) => setCmd(e.target.value)} />
        </label>

        <label className="field">
          <span>Cỡ chữ terminal (10–24)</span>
          <input
            className="input"
            type="number"
            min={10}
            max={24}
            value={font}
            onChange={(e) => setFont(Number(e.target.value))}
          />
        </label>

        <div className="btn-row end">
          <button className="btn ghost" onClick={onClose}>
            Đóng
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={saving}>
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
