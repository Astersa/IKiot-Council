import { app } from 'electron';
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import type { AppSettings } from '@shared/api';

const DEFAULTS: AppSettings = { councilRootOverride: null, claudeCommand: 'claude', fontSize: 14 };

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json');
}

export function sanitize(raw: unknown): AppSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const override =
    typeof r.councilRootOverride === 'string' && r.councilRootOverride.trim()
      ? r.councilRootOverride.trim()
      : null;
  const cmd =
    typeof r.claudeCommand === 'string' && r.claudeCommand.trim()
      ? r.claudeCommand.trim()
      : DEFAULTS.claudeCommand;
  const size = typeof r.fontSize === 'number' && Number.isFinite(r.fontSize) ? r.fontSize : DEFAULTS.fontSize;
  return {
    councilRootOverride: override,
    claudeCommand: cmd,
    fontSize: Math.min(32, Math.max(8, Math.round(size))),
  };
}

export function loadSettings(): AppSettings {
  try {
    return sanitize(JSON.parse(readFileSync(settingsPath(), 'utf8')));
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: unknown): AppSettings {
  const clean = sanitize(s);
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(settingsPath(), JSON.stringify(clean, null, 2), 'utf8');
  } catch {
    // keep going with in-memory value
  }
  return clean;
}
