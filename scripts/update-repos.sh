#!/usr/bin/env bash
# Safely fast-forward the IKiot repos. Never stashes, resets, forces, or edits remotes.
# Usage: scripts/update-repos.sh [--dry-run] [--help]
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRY=0
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    --help|-h)
      echo "Usage: $0 [--dry-run] [--help]"
      echo "Fetches (--prune) and fast-forwards IKiot-BE, IKiot-FE, IKiot-Mobile (and docs if a git repo)."
      echo "Skips repos with no upstream or with uncommitted changes. --dry-run changes nothing."
      exit 0 ;;
    *) echo "Unknown option: $a" >&2; exit 2 ;;
  esac
done

names=(); results=()
record() { names+=("$1"); results+=("$2"); }

for sub in IKiot-BE IKiot-FE IKiot-Mobile docs; do
  dir="$ROOT/IKiot/$sub"
  if [[ ! -d "$dir" ]]; then record "$sub" "missing folder"; continue; fi
  if [[ ! -e "$dir/.git" ]]; then record "$sub" "skipped (not a git repo)"; continue; fi

  echo "== $sub =="
  echo "branch: $(git -C "$dir" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
  git -C "$dir" remote -v

  if ! git -C "$dir" rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1; then
    echo "No upstream configured; skipping."
    record "$sub" "skipped (no upstream)"; continue
  fi
  if [[ -n "$(git -C "$dir" status --porcelain)" ]]; then
    echo "WARNING: working tree is dirty; skipping (nothing stashed or reset)."
    record "$sub" "skipped (dirty working tree)"; continue
  fi

  counts="$(git -C "$dir" rev-list --left-right --count 'HEAD...@{u}' 2>/dev/null || true)"
  if [[ -n "$counts" ]]; then
    read -r ahead behind <<<"$counts"
    echo "ahead: $ahead, behind: $behind (as of last fetch)"
  fi

  if (( DRY )); then
    echo "[dry-run] would run: git fetch --prune && git merge --ff-only @{u}"
    record "$sub" "dry-run (no changes)"; continue
  fi

  if ! git -C "$dir" fetch --prune; then record "$sub" "fetch failed"; continue; fi
  if git -C "$dir" merge --ff-only '@{u}'; then
    record "$sub" "updated / up to date"
  else
    record "$sub" "ff-only merge not possible (diverged or ahead)"
  fi
done

echo
echo "===== Summary ====="
for i in "${!names[@]}"; do
  printf '%-14s %s\n' "${names[$i]}" "${results[$i]}"
done
