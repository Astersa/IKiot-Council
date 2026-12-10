// Chat mode: runs ONE `claude -p --output-format stream-json` turn at a time and
// converts its JSON lines into ChatEvents (folded by applyChatEvent and persisted).
import { app } from 'electron';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ChatEvent, ChatSendOptions, ChatState } from '@shared/api';
import { applyChatEvent, skillOf } from '@shared/chatReducer';

type Obj = Record<string, unknown>;
type Emit = (e: ChatEvent) => void;

interface Turn {
  id: string;
  root: string;
  skill: string | null;
  agentIds: Set<string>;
  ended: boolean;
  cancelled: boolean;
  sessionId: string | null;
}

const SESSION_RE = /^[0-9a-f-]{8,64}$/i;
const BAD_CMD_CHARS = /["&|<>^%!\r\n]/;
const BUSY_MSG = 'Đang có một lượt chạy — đợi hoặc bấm Dừng.';

let state: ChatState = { sessionId: null, messages: [], busy: false };
let loaded = false;
let child: ChildProcess | null = null;
let current: Turn | null = null;
let saveTimer: NodeJS.Timeout | null = null;

// ---------- persistence ----------

const chatFile = (): string => join(app.getPath('userData'), 'chat.json');

function ensureLoaded(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = JSON.parse(readFileSync(chatFile(), 'utf8')) as Partial<ChatState>;
    state = {
      sessionId: typeof raw.sessionId === 'string' && SESSION_RE.test(raw.sessionId) ? raw.sessionId : null,
      messages: Array.isArray(raw.messages) ? raw.messages : [],
      busy: false,
    };
  } catch {
    // missing or corrupt file: start empty
  }
}

function saveNow(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  try {
    mkdirSync(dirname(chatFile()), { recursive: true });
    writeFileSync(chatFile(), JSON.stringify({ sessionId: state.sessionId, messages: state.messages }), 'utf8');
  } catch {
    // persistence is best effort
  }
}

function saveSoon(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(saveNow, 500);
}

export function chatLoad(): ChatState {
  ensureLoaded();
  return state;
}

// ---------- helpers ----------

/** Path relative to root (forward slashes) when it lies inside root. */
function relPath(p: string, root: string): string {
  const f = p.replace(/\\/g, '/');
  const r = root.replace(/\\/g, '/').replace(/\/+$/, '') + '/';
  return f.toLowerCase().startsWith(r.toLowerCase()) ? f.slice(r.length) : f;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function summarize(name: string, input: Obj, root: string): string {
  const path = (v: unknown): string => relPath(str(v), root);
  switch (name) {
    case 'Read':
    case 'Write':
    case 'Edit':
      return `${name} ${path(input.file_path)}`;
    case 'Grep':
      return `Grep "${str(input.pattern)}"${input.path ? ' ' + path(input.path) : ''}`;
    case 'Glob':
      return `Glob ${str(input.pattern)}`;
    case 'Bash':
      return `Bash ${str(input.command).slice(0, 80)}`;
    default:
      return name;
  }
}

function summarizeInput(input: unknown, root: string): string {
  const o = (input && typeof input === 'object' ? input : {}) as Obj;
  const v = str(o.file_path) ? relPath(str(o.file_path), root) : str(o.command) || str(o.pattern);
  return v.slice(0, 80);
}

function quote(s: string): string | null {
  if (!s.trim() || BAD_CMD_CHARS.test(s)) return null;
  return /\s/.test(s) ? `"${s}"` : s;
}

function resultText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((c): c is Obj => !!c && typeof c === 'object' && (c as Obj).type === 'text')
    .map((c) => str(c.text))
    .join('\n\n');
}

const blocks = (m: unknown): Obj[] => {
  const c = m && typeof m === 'object' ? (m as Obj).content : null;
  return Array.isArray(c) ? (c.filter((b) => b && typeof b === 'object') as Obj[]) : [];
};

// ---------- stream parsing ----------

function handleAssistant(t: Turn, msg: Obj, emit: Emit): void {
  const parent = msg.parent_tool_use_id;
  for (const b of blocks(msg.message)) {
    const input = (b.input && typeof b.input === 'object' ? b.input : {}) as Obj;
    const name = str(b.name);
    if (parent) {
      if (b.type === 'tool_use') {
        emit({ kind: 'agent-activity', turnId: t.id, toolUseId: String(parent), text: summarize(name, input, t.root) });
      }
      continue;
    }
    if (b.type === 'text') {
      emit({ kind: 'chairman-text', turnId: t.id, text: str(b.text), skill: t.skill });
    } else if (b.type === 'tool_use') {
      handleChairmanTool(t, b, name, input, emit);
    }
  }
}

function handleChairmanTool(t: Turn, b: Obj, name: string, input: Obj, emit: Emit): void {
  if (name === 'Agent' || name === 'Task') {
    const id = str(b.id);
    t.agentIds.add(id);
    emit({
      kind: 'agent-start',
      turnId: t.id,
      toolUseId: id,
      agent: str(input.subagent_type) || 'general-purpose',
      description: str(input.description),
    });
  } else if (name === 'Skill') {
    const s = (str(input.skill) || str(input.command) || str(input.name)).replace(/^\//, '');
    if (s) {
      t.skill = s;
      emit({ kind: 'skill', turnId: t.id, skill: s });
    }
  } else {
    emit({ kind: 'tool', turnId: t.id, text: summarize(name, input, t.root) });
  }
}

function handleUser(t: Turn, msg: Obj, emit: Emit): void {
  for (const b of blocks(msg.message)) {
    if (b.type !== 'tool_result') continue;
    const id = str(b.tool_use_id);
    if (!t.agentIds.has(id)) continue;
    emit({ kind: 'agent-done', turnId: t.id, toolUseId: id, report: resultText(b.content), isError: !!b.is_error });
  }
}

function handleResult(t: Turn, msg: Obj, emit: Emit): void {
  if (typeof msg.session_id === 'string') t.sessionId = msg.session_id;
  const denials = Array.isArray(msg.permission_denials) ? (msg.permission_denials as Obj[]) : [];
  if (denials.length) {
    const items = denials.slice(0, 5).map((d) => `${str(d.tool_name)} ${summarizeInput(d.tool_input, t.root)}`.trim());
    emit({ kind: 'denied', turnId: t.id, items });
  }
  const isError = !!msg.is_error;
  t.ended = true;
  emit({
    kind: 'turn-end',
    turnId: t.id,
    ok: !isError && msg.subtype === 'success',
    error: isError ? str(msg.result) || str(msg.subtype) || 'Lỗi' : undefined,
    costUsd: typeof msg.total_cost_usd === 'number' ? msg.total_cost_usd : undefined,
    durationMs: typeof msg.duration_ms === 'number' ? msg.duration_ms : undefined,
  });
}

function handleLine(t: Turn, line: string, emit: Emit): void {
  let msg: Obj;
  try {
    const v: unknown = JSON.parse(line);
    if (!v || typeof v !== 'object') return;
    msg = v as Obj;
  } catch {
    return; // ignore non-JSON lines
  }
  if (msg.type === 'system' && msg.subtype === 'init' && typeof msg.session_id === 'string') t.sessionId = msg.session_id;
  else if (msg.type === 'assistant') handleAssistant(t, msg, emit);
  else if (msg.type === 'user') handleUser(t, msg, emit);
  else if (msg.type === 'result') handleResult(t, msg, emit);
}

// ---------- running a turn ----------

export function chatSend(
  text: string,
  opts: ChatSendOptions | undefined,
  root: string | null,
  claudeCommand: string,
  send: Emit,
): { ok: boolean; error?: string } {
  ensureLoaded();
  if (child || state.busy) return { ok: false, error: BUSY_MSG };
  if (!root) return { ok: false, error: 'Không tìm thấy thư mục IKiot-Council' };
  const cmd = quote(claudeCommand);
  if (!cmd) return { ok: false, error: 'Lệnh claude trong Cài đặt không hợp lệ (có ký tự không cho phép).' };

  const sid = state.sessionId && SESSION_RE.test(state.sessionId) ? state.sessionId : null;
  const cmdLine =
    `${cmd} -p --output-format stream-json --verbose` +
    (sid ? ` --resume ${sid}` : '') +
    (opts?.allowKnowledgeWrite ? ' --allowedTools "Edit(/knowledge/**)" "Write(/knowledge/**)"' : '');

  const env: NodeJS.ProcessEnv = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' };
  delete env.ANTHROPIC_API_KEY;

  const turn: Turn = { id: randomUUID(), root, skill: skillOf(text), agentIds: new Set(), ended: false, cancelled: false, sessionId: sid };
  const emit: Emit = (e) => {
    if (current !== turn && e.kind !== 'turn-start') return; // stale turn
    state.messages = applyChatEvent(state.messages, e);
    send(e);
    saveSoon();
  };

  let proc: ChildProcess;
  try {
    proc = spawn('cmd.exe', ['/d', '/s', '/c', `"${cmdLine}"`], {
      cwd: root,
      env,
      windowsVerbatimArguments: true,
      windowsHide: true,
    });
  } catch (err) {
    return { ok: false, error: `Không chạy được claude: ${err instanceof Error ? err.message : String(err)}` };
  }
  child = proc;
  current = turn;
  state.busy = true;
  state.messages = [...state.messages, { id: randomUUID(), role: 'user', text, ts: Date.now() }];
  emit({ kind: 'turn-start', turnId: turn.id, skill: turn.skill });
  attach(proc, turn, text, emit);
  return { ok: true };
}

function attach(proc: ChildProcess, turn: Turn, text: string, emit: Emit): void {
  let buf = '';
  let stderr = '';
  const finish = (code: number | null, spawnError?: string): void => {
    if (current !== turn) return; // stale turn (chat was reset)
    if (child === proc) child = null;
    if (!turn.ended) {
      turn.ended = true;
      const tail = stderr.trim().slice(-300);
      const error = turn.cancelled
        ? 'Đã dừng theo yêu cầu.'
        : spawnError ?? `Claude dừng bất thường (mã ${code})` + (tail ? ': ' + tail : '');
      emit({ kind: 'turn-end', turnId: turn.id, ok: false, error });
    }
    current = null;
    if (turn.sessionId) state.sessionId = turn.sessionId;
    state.busy = false;
    saveNow();
  };

  proc.stdout?.setEncoding('utf8');
  proc.stdout?.on('data', (d: string) => {
    buf += d;
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const l of lines) if (l.trim()) handleLine(turn, l, emit);
    if (turn.sessionId && turn.sessionId !== state.sessionId) {
      state.sessionId = turn.sessionId;
      saveSoon();
    }
  });
  proc.stderr?.setEncoding('utf8');
  proc.stderr?.on('data', (d: string) => {
    stderr = (stderr + d).slice(-4096);
  });
  proc.on('error', (err) => finish(null, `Không chạy được claude: ${err.message}`));
  proc.on('close', (code) => {
    if (buf.trim()) handleLine(turn, buf, emit);
    buf = '';
    finish(code);
  });

  // The prompt goes through stdin only, never the command line.
  proc.stdin?.on('error', () => undefined);
  proc.stdin?.write(text);
  proc.stdin?.end();
}

export function chatCancel(): void {
  if (!child?.pid || !current) return;
  current.cancelled = true; // exit is then reported as a user stop
  spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
}

export function chatNew(): ChatState {
  ensureLoaded();
  chatCancel();
  // Detach the dying turn so its late exit cannot touch the fresh state.
  child = null;
  current = null;
  state = { sessionId: null, messages: [], busy: false };
  saveNow();
  return state;
}

export function chatKill(): void {
  if (child?.pid) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  if (loaded) saveNow();
}
