// IPC contract between main, preload and renderer. Both sides import these types.
// The renderer only sees `window.council` (type CouncilApi), exposed by the preload.

export const IPC = {
  getStatus: 'council:getStatus',
  ptyStart: 'pty:start',
  ptyWrite: 'pty:write',
  ptyResize: 'pty:resize',
  ptyRestart: 'pty:restart',
  ptyData: 'pty:data', // main -> renderer event
  ptyExit: 'pty:exit', // main -> renderer event
  listSessions: 'files:listSessions',
  listPending: 'files:listPending',
  readFile: 'files:read',
  filesChanged: 'files:changed', // main -> renderer event
  getSettings: 'settings:get',
  saveSettings: 'settings:save',
  pickCouncilRoot: 'settings:pickRoot',
} as const;

export const SKILLS = [
  'start-council',
  'generate-questions',
  'evaluate-answer',
  'challenge',
  'contribute',
  'verify-knowledge',
  'session-report',
] as const;
export type SkillName = (typeof SKILLS)[number];

export const IKIOT_DIRS = ['docs', 'IKiot-BE', 'IKiot-FE', 'IKiot-Mobile'] as const;

export interface RepoInfo {
  name: string; // 'IKiot-BE' | 'IKiot-FE' | 'IKiot-Mobile'
  isGit: boolean;
  branch: string | null;
}

export interface CouncilStatus {
  root: string | null; // absolute council root, null if not found
  rootSource: 'settings' | 'auto' | null;
  ikiotDirs: Record<string, boolean>; // key = each IKIOT_DIRS entry
  repos: RepoInfo[];
  claudeVersion: string | null; // null = claude not found
  apiKeySet: boolean; // ANTHROPIC_API_KEY present in the app's env (it is stripped from the pty env)
  errors: string[]; // human-readable problems with a fix hint
}

export interface FileEntry {
  relPath: string; // relative to council root, forward slashes, e.g. "sessions/2026/2026-12-10-x.md"
  name: string; // basename
  mtimeMs: number;
  title: string | null; // frontmatter `title`/`topic` or first "# " heading, if any
}

export interface PendingEntry extends FileEntry {
  id: string; // "PEND-0001"
  status: string | null; // frontmatter `status` (pending | approved ... | rejected)
  classification: string | null; // frontmatter `classification`
}

export interface AppSettings {
  councilRootOverride: string | null;
  claudeCommand: string; // default "claude" (resolved via PATH so account shims keep working)
  fontSize: number; // terminal font size, default 14
}

export interface PtyExitInfo {
  exitCode: number;
  signal?: number;
}

export type Unsubscribe = () => void;

export interface CouncilApi {
  getStatus(): Promise<CouncilStatus>;

  // Terminal (Claude Code running in the council root)
  ptyStart(cols: number, rows: number): Promise<{ ok: boolean; error?: string }>;
  ptyWrite(data: string): void;
  ptyResize(cols: number, rows: number): void;
  ptyRestart(cols: number, rows: number): Promise<{ ok: boolean; error?: string }>;
  onPtyData(cb: (data: string) => void): Unsubscribe;
  onPtyExit(cb: (info: PtyExitInfo) => void): Unsubscribe;
  /** Types `text` into the terminal and presses Enter. */
  sendCommand(text: string): void;

  // Read-only council files (sessions/ and knowledge/ only)
  listSessions(): Promise<FileEntry[]>; // sessions/**/*.md except sessions/templates/, newest first
  listPending(): Promise<PendingEntry[]>; // knowledge/pending/PEND-*.md, newest first
  readFile(relPath: string): Promise<{ ok: true; content: string } | { ok: false; error: string }>;
  onFilesChanged(cb: () => void): Unsubscribe;

  // Settings
  getSettings(): Promise<AppSettings>;
  saveSettings(s: AppSettings): Promise<AppSettings>;
  pickCouncilRoot(): Promise<string | null>; // folder dialog; validates and saves override
}

declare global {
  interface Window {
    council: CouncilApi;
  }
}
