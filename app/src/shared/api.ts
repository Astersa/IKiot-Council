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
  chatSend: 'chat:send',
  chatCancel: 'chat:cancel',
  chatNew: 'chat:new',
  chatLoad: 'chat:load',
  chatEvent: 'chat:event', // main -> renderer event
} as const;

// ---------------------------------------------------------------------------
// Chat mode: each user turn runs `claude -p --output-format stream-json --verbose`
// (prompt via stdin, `--resume <sessionId>` after the first turn) in the council root.
// Main parses the JSON lines and turns them into ChatEvents for the renderer.

/** Known council roles. Main session text = 'chairman'. Subagents use their agent name. */
export const AGENTS = [
  'chairman',
  'business-analyst',
  'solution-architect',
  'backend-engineer',
  'frontend-engineer',
  'mobile-engineer',
  'database-architect',
  'qa-engineer',
  'security-engineer',
  'devops-engineer',
] as const;

export type ChatEvent =
  /** A turn started. `skill` = skill name if the prompt starts with /<skill>, else null. */
  | { kind: 'turn-start'; turnId: string; skill: string | null }
  /** Chairman (main session) text. Appended as a new bubble each time. */
  | { kind: 'chairman-text'; turnId: string; text: string; skill: string | null }
  /** A Skill tool call inside the turn (updates the turn's skill label). */
  | { kind: 'skill'; turnId: string; skill: string }
  /** Chairman dispatched a specialist (Agent/Task tool_use). */
  | { kind: 'agent-start'; turnId: string; toolUseId: string; agent: string; description: string }
  /** Something the specialist is doing, e.g. "Read IKiot/IKiot-BE/prisma/schema.prisma". */
  | { kind: 'agent-activity'; turnId: string; toolUseId: string; text: string }
  /** The specialist's final report (tool_result text). */
  | { kind: 'agent-done'; turnId: string; toolUseId: string; report: string; isError: boolean }
  /** Chairman used a non-agent tool (Read/Grep/Glob/Write/Bash...). Short summary. */
  | { kind: 'tool'; turnId: string; text: string }
  /** Tool calls refused by permissions/hook during the turn. */
  | { kind: 'denied'; turnId: string; items: string[] }
  /** Turn finished. */
  | { kind: 'turn-end'; turnId: string; ok: boolean; error?: string; costUsd?: number; durationMs?: number }
  /** Unparsed stderr or process problem. */
  | { kind: 'error'; turnId: string; text: string };

export type ChatMessage =
  | { id: string; role: 'user'; text: string; ts: number }
  | { id: string; role: 'chairman'; text: string; skill: string | null; turnId: string; ts: number }
  | {
      id: string; // = toolUseId
      role: 'agent';
      agent: string;
      description: string;
      activity: string[]; // last few activity lines
      report: string | null; // null while running
      isError: boolean;
      turnId: string;
      ts: number;
    }
  | { id: string; role: 'system'; text: string; tone: 'info' | 'warn' | 'error'; turnId?: string; ts: number };

export interface ChatSendOptions {
  /** Grants this turn only extra write access to knowledge/ (used by the Approve button). */
  allowKnowledgeWrite?: boolean;
}

export interface ChatState {
  sessionId: string | null; // claude session id used with --resume
  messages: ChatMessage[]; // persisted in app userData, never in the council repo
  busy: boolean;
}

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

  // Chat mode
  /** Starts a turn. Rejected (ok:false) if a turn is already running. */
  chatSend(text: string, opts?: ChatSendOptions): Promise<{ ok: boolean; error?: string }>;
  /** Kills the running turn's process tree. */
  chatCancel(): void;
  /** Forgets the session id and clears saved messages. */
  chatNew(): Promise<ChatState>;
  /** Saved conversation (to restore after restart). */
  chatLoad(): Promise<ChatState>;
  onChatEvent(cb: (e: ChatEvent) => void): Unsubscribe;
}

declare global {
  interface Window {
    council: CouncilApi;
  }
}
