// PreToolUse guard for IKiot-Council. Exit 2 = block, exit 0 = allow.
// Malformed input never blocks (so the session keeps working).
import { readFileSync } from 'node:fs';

function block(reason) {
  process.stderr.write(`[council-guard] BLOCKED: ${reason}\n`);
  process.exit(2);
}

let data;
try {
  data = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const tool = data?.tool_name ?? '';
const input = data?.tool_input ?? {};
const norm = (p) => String(p ?? '').replace(/\\/g, '/');

const SAFE_ENV = /\.(example|sample|template)$/i;

function isSecretFile(p) {
  const base = norm(p).split('/').pop() ?? '';
  if (!base) return false;
  if (/^\.env($|\.)/i.test(base)) return !SAFE_ENV.test(base);
  if (/\.(pem|key|p12|pfx)$/i.test(base)) return true;
  if (/^(id_rsa|id_ed25519|credentials)/i.test(base)) return true;
  return false;
}

function inIKiot(p) {
  const n = norm(p);
  return /(^|\/)IKiot\//i.test(n) && (/\/IKiot\//i.test(n) || /^(\.\/)?IKiot\//i.test(n));
}

function inClaudeDir(p) {
  // Only the council's own .claude/ (not ~/.claude, where Claude Code keeps plans and memory).
  const root = norm(process.env.CLAUDE_PROJECT_DIR || process.cwd()).replace(/\/+$/, '').toLowerCase();
  const n = norm(p).toLowerCase();
  return n.startsWith(root + '/.claude/') || /^(\.\/)?\.claude\//.test(n);
}

if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const p = input.file_path ?? input.notebook_path ?? '';
  if (inIKiot(p)) block(`IKiot/ is read-only for the Council: ${p}`);
  if (inClaudeDir(p)) block(`.claude/ configuration is protected: ${p}`);
  if (isSecretFile(p)) block(`secret file: ${p}`);
  process.exit(0);
}

if (tool === 'Read') {
  if (isSecretFile(input.file_path)) block(`reading secret files is not allowed: ${input.file_path}`);
  process.exit(0);
}

if (tool === 'Grep') {
  for (const v of [input.path, input.glob]) {
    if (v && isSecretFile(v)) block(`searching secret files is not allowed: ${v}`);
  }
  process.exit(0);
}

if (tool === 'Bash') {
  // Harmless redirections (discarding output, merging stderr) are not writes.
  const cmd = norm(input.command)
    .replace(/&>>?\s*\/dev\/null/g, ' ')
    .replace(/\d*>>?\s*\/dev\/null/g, ' ')
    .replace(/\d*>&\d/g, ' ');

  // Secret file references (.env but not .env.example/.sample/.template)
  const envRe = /(^|[\s"'=\/])\.env(?![A-Za-z0-9_-])(?!\.(example|sample|template)\b)(\.[A-Za-z0-9_.-]+)?/i;
  if (envRe.test(cmd)) block('command references a .env file');
  if (/\.(pem|p12|pfx)(\s|$|"|')|\.key(\s|$|"|')|id_rsa|id_ed25519|(^|[\s\/"'])credentials/i.test(cmd)) {
    block('command references a key/credential file');
  }

  // Mutating operations on IKiot. Match IKiot only as a path segment, so the
  // council root "IKiot-Council" itself does not trigger the rule.
  if (/(^|[\s"'=\/])IKiot(?=[\/\s"']|$)/i.test(cmd)) {
    const mutating = [
      /(^|[^<>=-])>{1,2}(?!&)/,                 // redirection
      /\b(rm|mv|cp|tee|touch|mkdir|chmod|chown|ln|rmdir|truncate|dd)\b/,
      /\bsed\s+(-[A-Za-z]*i|--in-place)/,
      /\bgit\b.*\b(checkout|switch|reset|clean|commit|push|pull|fetch|merge|rebase|stash|apply|am|restore|add|rm|mv|tag|cherry-pick|revert)\b/,
      /\bgit\b.*\bbranch\s+.*-[dDmM]\b/,
      /\bprisma\b.*\b(migrate|db\s+push|generate|db\s+seed)\b/,
      /\b(npm|npx|pnpm|yarn|pip|pip3|flutter|dart|composer|bun)\b/,
    ];
    if (mutating.some((re) => re.test(cmd))) {
      block('command mentions IKiot together with a mutating operation (IKiot is read-only)');
    }
  }
}

process.exit(0);
