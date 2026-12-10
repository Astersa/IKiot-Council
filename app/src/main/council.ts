import { app } from 'electron';
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { IKIOT_DIRS } from '@shared/api';
import type { AppSettings, CouncilStatus, RepoInfo } from '@shared/api';

function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

export function isCouncilRoot(dir: string): boolean {
  return existsSync(join(dir, 'CLAUDE.md')) && isDir(join(dir, '.claude')) && isDir(join(dir, 'knowledge'));
}

function walkUp(start: string): string | null {
  let cur = resolve(start);
  for (let i = 0; i < 8; i++) {
    if (isCouncilRoot(cur)) return cur;
    const parent = dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
}

export function findCouncilRoot(settings: AppSettings): { root: string | null; source: 'settings' | 'auto' | null } {
  const o = settings.councilRootOverride;
  if (o && isCouncilRoot(o)) return { root: resolve(o), source: 'settings' };
  const starts = [
    app.getAppPath(),
    process.env.PORTABLE_EXECUTABLE_DIR,
    dirname(app.getPath('exe')),
    process.cwd(),
  ];
  for (const s of starts) {
    if (!s) continue;
    const found = walkUp(s);
    if (found) return { root: found, source: 'auto' };
  }
  return { root: null, source: null };
}

function run(file: string, args: string[], opts: { cwd?: string; timeout: number }): Promise<string | null> {
  return new Promise((res) => {
    execFile(file, args, { ...opts, windowsHide: true }, (err, stdout) => {
      res(err ? null : String(stdout).trim());
    });
  });
}

async function repoInfo(root: string, name: string): Promise<RepoInfo> {
  const dir = join(root, 'IKiot', name);
  const isGit = existsSync(join(dir, '.git'));
  const branch = isGit ? (await run('git', ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD'], { timeout: 5000 })) || null : null;
  return { name, isGit, branch };
}

export async function getStatus(settings: AppSettings): Promise<CouncilStatus> {
  const { root, source } = findCouncilRoot(settings);
  const errors: string[] = [];
  const ikiotDirs: Record<string, boolean> = {};
  let repos: RepoInfo[] = [];

  if (!root) {
    errors.push('Không tìm thấy thư mục IKiot-Council — chọn thư mục trong Cài đặt');
    for (const d of IKIOT_DIRS) ikiotDirs[d] = false;
  } else {
    for (const d of IKIOT_DIRS) {
      ikiotDirs[d] = isDir(join(root, 'IKiot', d));
      if (!ikiotDirs[d]) errors.push(`Thiếu thư mục IKiot/${d} — đặt project vào IKiot/ và đổi tên thư mục`);
    }
    repos = await Promise.all(['IKiot-BE', 'IKiot-FE', 'IKiot-Mobile'].map((n) => repoInfo(root, n)));
  }

  const claudeVersion =
    (await run('cmd.exe', ['/d', '/c', settings.claudeCommand, '--version'], {
      cwd: root ?? homedir(),
      timeout: 15000,
    })) || null;
  if (!claudeVersion) {
    errors.push('Không tìm thấy Claude CLI — cài bằng PowerShell: irm https://claude.ai/install.ps1 | iex');
  }

  const apiKeySet = !!process.env.ANTHROPIC_API_KEY;
  if (apiKeySet) {
    errors.push(
      'ANTHROPIC_API_KEY đang được đặt — biến này bỏ qua gói đăng ký Claude. Ứng dụng đã gỡ nó khỏi terminal; nên xóa biến này khỏi môi trường hệ thống.',
    );
  }

  return { root, rootSource: source, ikiotDirs, repos, claudeVersion, apiKeySet, errors };
}
