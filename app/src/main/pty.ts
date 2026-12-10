import { spawn } from '@lydell/node-pty';
import type { IPty } from '@lydell/node-pty';
import type { WebContents } from 'electron';
import { IPC } from '@shared/api';

type Result = { ok: boolean; error?: string };

let current: IPty | null = null;

function buildEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v;
  delete env.ANTHROPIC_API_KEY;
  env.FORCE_COLOR = '1';
  env.TERM = 'xterm-256color';
  return env;
}

export function ptyStart(
  wc: WebContents,
  root: string | null,
  claudeCommand: string,
  cols: number,
  rows: number,
): Result {
  if (current) return { ok: true };
  if (!root) return { ok: false, error: 'Không tìm thấy thư mục IKiot-Council — chọn thư mục trong Cài đặt' };
  try {
    const p = spawn('cmd.exe', ['/d', '/c', claudeCommand], {
      name: 'xterm-256color',
      cols: Math.max(1, cols),
      rows: Math.max(1, rows),
      cwd: root,
      env: buildEnv(),
    });
    current = p;
    p.onData((data) => {
      if (!wc.isDestroyed()) wc.send(IPC.ptyData, data);
    });
    p.onExit((e) => {
      if (current === p) current = null;
      if (!wc.isDestroyed()) wc.send(IPC.ptyExit, { exitCode: e.exitCode, signal: e.signal });
    });
    return { ok: true };
  } catch (e) {
    current = null;
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function ptyWrite(data: string): void {
  current?.write(data);
}

export function ptyResize(cols: number, rows: number): void {
  if (!current || cols < 1 || rows < 1) return;
  try {
    current.resize(cols, rows);
  } catch {
    // pty may have just exited
  }
}

export function ptyKill(): void {
  const p = current;
  current = null;
  try {
    p?.kill();
  } catch {
    // already dead
  }
}

export function ptyRestart(
  wc: WebContents,
  root: string | null,
  claudeCommand: string,
  cols: number,
  rows: number,
): Result {
  ptyKill();
  return ptyStart(wc, root, claudeCommand, cols, rows);
}
