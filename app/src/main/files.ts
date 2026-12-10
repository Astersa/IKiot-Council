// READ-ONLY access to sessions/ and knowledge/. Nothing in this file writes.
import { closeSync, openSync, readFileSync, readSync, readdirSync, statSync, watch } from 'node:fs';
import type { FSWatcher } from 'node:fs';
import { basename, isAbsolute, join, normalize, resolve, sep } from 'node:path';
import type { FileEntry, PendingEntry } from '@shared/api';

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_DIRS = ['sessions', 'knowledge'];

function isSecretName(name: string): boolean {
  const n = name.toLowerCase();
  if (n.startsWith('.env')) return n !== '.env.example';
  return n.endsWith('.pem') || n.endsWith('.key') || n.startsWith('id_rsa') || n.startsWith('credentials');
}

/** Returns an absolute path if `rel` is a safe, readable target, else an error string. */
export function safeResolve(root: string, rel: string): { ok: true; path: string } | { ok: false; error: string } {
  if (typeof rel !== 'string' || !rel || rel.includes('\0')) return { ok: false, error: 'Đường dẫn không hợp lệ' };
  const norm = normalize(rel);
  if (isAbsolute(norm) || /^[a-zA-Z]:/.test(norm) || norm.split(/[\\/]/).includes('..')) {
    return { ok: false, error: 'Đường dẫn không được phép' };
  }
  const base = resolve(root);
  const full = resolve(base, norm);
  const inside = ALLOWED_DIRS.some((d) => full.startsWith(join(base, d) + sep));
  if (!inside) return { ok: false, error: 'Chỉ được đọc trong sessions/ và knowledge/' };
  const name = basename(full);
  if (isSecretName(name)) return { ok: false, error: 'Tệp bị chặn' };
  if (!name.toLowerCase().endsWith('.md')) return { ok: false, error: 'Chỉ đọc tệp .md' };
  return { ok: true, path: full };
}

export function readSafeFile(root: string, rel: string): { ok: true; content: string } | { ok: false; error: string } {
  const r = safeResolve(root, rel);
  if (!r.ok) return r;
  try {
    const st = statSync(r.path);
    if (!st.isFile()) return { ok: false, error: 'Không phải tệp' };
    if (st.size > MAX_BYTES) return { ok: false, error: 'Tệp quá lớn (>2 MB)' };
    return { ok: true, content: readFileSync(r.path, 'utf8') };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function readHead(file: string, bytes = 4096): string {
  let fd: number | null = null;
  try {
    fd = openSync(file, 'r');
    const buf = Buffer.alloc(bytes);
    const n = readSync(fd, buf, 0, bytes, 0);
    return buf.toString('utf8', 0, n);
  } catch {
    return '';
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

function parseFrontmatter(text: string): Record<string, string> {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (kv) out[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function titleOf(text: string, fm: Record<string, string>): string | null {
  const t = fm.title || fm.topic;
  if (t) return t;
  const h = /^#\s+(.+)$/m.exec(text);
  return h ? h[1].trim() : null;
}

function toRel(root: string, full: string): string {
  return full.slice(resolve(root).length + 1).split(sep).join('/');
}

function entryFor(root: string, full: string): { entry: FileEntry; fm: Record<string, string> } | null {
  try {
    const st = statSync(full);
    const head = readHead(full);
    const fm = parseFrontmatter(head);
    return {
      entry: { relPath: toRel(root, full), name: basename(full), mtimeMs: st.mtimeMs, title: titleOf(head, fm) },
      fm,
    };
  } catch {
    return null;
  }
}

function walkMd(dir: string, skip: Set<string>, out: string[]): void {
  let items;
  try {
    items = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const it of items) {
    const full = join(dir, it.name);
    if (it.isDirectory()) {
      if (!skip.has(it.name)) walkMd(full, skip, out);
    } else if (it.isFile() && it.name.toLowerCase().endsWith('.md') && !isSecretName(it.name)) {
      out.push(full);
    }
  }
}

export function listSessions(root: string): FileEntry[] {
  const files: string[] = [];
  walkMd(join(root, 'sessions'), new Set(['templates']), files);
  return files
    .map((f) => entryFor(root, f)?.entry)
    .filter((e): e is FileEntry => !!e)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

export function listPending(root: string): PendingEntry[] {
  const dir = join(root, 'knowledge', 'pending');
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const out: PendingEntry[] = [];
  for (const n of names) {
    if (!/^PEND-.*\.md$/i.test(n)) continue;
    const r = entryFor(root, join(dir, n));
    if (!r) continue;
    const id = r.fm.id || /^(PEND-\d+)/i.exec(n)?.[1] || n.replace(/\.md$/i, '');
    out.push({
      ...r.entry,
      id,
      status: r.fm.status || null,
      classification: r.fm.classification || null,
      title: r.entry.title ?? (r.fm.title || null),
    });
  }
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs);
}

let watchers: FSWatcher[] = [];
let timer: NodeJS.Timeout | null = null;

export function stopWatch(): void {
  for (const w of watchers) w.close();
  watchers = [];
  if (timer) clearTimeout(timer);
  timer = null;
}

export function watchCouncil(root: string | null, cb: () => void): void {
  stopWatch();
  if (!root) return;
  const fire = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(cb, 300);
  };
  for (const d of ALLOWED_DIRS) {
    try {
      const w = watch(join(root, d), { recursive: true }, fire);
      w.on('error', () => {});
      watchers.push(w);
    } catch {
      // directory may not exist yet
    }
  }
}
