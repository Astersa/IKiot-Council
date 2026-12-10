#!/usr/bin/env bash
# Launch the IKiot-Council (Claude Code CLI) from the council root.
# Usage: scripts/start.sh [--check] [claude args...]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CHECK_ONLY=0
if [[ "${1:-}" == "--check" ]]; then
  CHECK_ONLY=1
  shift
fi

if [[ ! -f "$ROOT/CLAUDE.md" || ! -d "$ROOT/.claude" ]]; then
  echo "ERROR: $ROOT does not look like the IKiot-Council root (missing CLAUDE.md or .claude/)." >&2
  exit 1
fi

missing=()
[[ -d "$ROOT/IKiot" ]] || missing+=("IKiot")
for sub in docs IKiot-BE IKiot-FE IKiot-Mobile; do
  [[ -d "$ROOT/IKiot/$sub" ]] || missing+=("IKiot/$sub")
done
if (( ${#missing[@]} > 0 )); then
  echo "ERROR: missing required folder(s):" >&2
  printf '  - %s\n' "${missing[@]}" >&2
  echo "Hint: place your IKiot project folder at: $ROOT/IKiot" >&2
  echo "      and rename subfolders to exactly IKiot-BE, IKiot-FE, IKiot-Mobile" >&2
  echo "      (previously Ikiot_BE, iKiotMS-FE, IKiot-MOBILE), plus docs." >&2
  exit 1
fi

if ! command -v claude >/dev/null 2>&1; then
  echo "ERROR: 'claude' CLI not found." >&2
  echo "Install: npm install -g @anthropic-ai/claude-code  (or use the native installer)" >&2
  exit 1
fi
echo "Claude Code version: $(claude --version 2>/dev/null || echo unknown)"

if [[ -n "${ANTHROPIC_API_KEY:-}" ]]; then
  echo "WARNING: ANTHROPIC_API_KEY is set; Claude Code may bill the API instead of your subscription." >&2
fi

for sub in IKiot-BE IKiot-FE IKiot-Mobile; do
  dir="$ROOT/IKiot/$sub"
  if [[ -e "$dir/.git" ]]; then
    branch="$(git -C "$dir" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
    echo "$sub: branch $branch"
  else
    echo "$sub: (not a git repo)"
  fi
done

if (( CHECK_ONLY )); then
  echo "All checks passed."
  exit 0
fi

cd "$ROOT" && exec claude "$@"
