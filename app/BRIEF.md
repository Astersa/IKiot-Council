# BRIEF: IKiot-Council App, a desktop UI for IKiot-Council

## Goal
A simple Windows desktop app (it should feel like Claude Desktop) for running IKiot-Council sessions without dealing with a bare CLI. The app is only a **shell around the real Claude Code CLI**:
- it uses the user's Claude subscription;
- it needs no API key;
- it has no backend server, database or web hosting.

## Location: one repo
The app lives in `app/` inside the IKiot-Council repo. The **council root is the parent folder of `app/`**, so the packaged app finds it automatically. The council root is the folder that contains `CLAUDE.md`, `.claude/` and `knowledge/`; in a packaged build, look next to and above the executable. There is no path to configure on first run; a manual override exists only in Settings.

## Hard constraints
- The app **never writes** to council files (`knowledge/`, `sessions/`, `.claude/`, `CLAUDE.md`, `scripts/`) or to `IKiot/`. Every change (knowledge, reports) is made by Claude inside the session, under the council's `.claude/settings.json` and hook.
- The app spawns `claude` with **cwd = council root** (never `app/`), so the council's CLAUDE.md, agents, skills, permissions and hook apply unchanged.
- Remove `ANTHROPIC_API_KEY` from the child process env so the subscription is used, and show a notice if it was set.
- No Python and no Visual Studio Build Tools on this machine, so **no native compiling**. Use `@lydell/node-pty` (prebuilt, N-API) for the pty.
- Electron security: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` for the renderer. Expose only a narrow API through preload (pty write/resize/data, read-only file listing/reading inside `sessions/` and `knowledge/`, git branch info).
- Never read or show `.env*` (except `.env.example`), keys or credentials.
- Build output stays in `app/node_modules`, `app/dist*` and `app/release`, which are already in the root `.gitignore`.

## Stack
Electron + Vite + React + TypeScript, xterm.js (`@xterm/xterm`, `@xterm/addon-fit`), `@lydell/node-pty`, `react-markdown` for read-only rendering, and electron-builder (Windows NSIS + portable).

## UI (one window)
- **Left sidebar: Council**
  - Status: council root path, whether `IKiot/` and its 4 subfolders exist, BE/FE/Mobile branches (read-only `git rev-parse`), Claude CLI version.
  - A "New session" button (restarts the pty).
  - A topic field plus a **Start Council** button that sends `/start-council <topic>` to the terminal.
  - Buttons for the other skills: `/generate-questions`, `/evaluate-answer`, `/challenge`, `/contribute`, `/verify-knowledge`, `/session-report`. Each one types the command into the terminal (with an optional argument prompt) and presses Enter.
- **Center: terminal.** An xterm.js view running `claude` in the council root, auto-fit and resizable, with a dark theme similar to Claude Desktop.
- **Right panel, with tabs:**
  - *Sessions*: list `sessions/**/*.md` (newest first, skipping `templates/`) and render the selected one read-only.
  - *Knowledge*: render `knowledge/INDEX.md` and list `knowledge/pending/PEND-*.md`. Each pending item has **Approve** and **Reject** buttons that send `/contribute approve PEND-NNNN` or `/contribute reject PEND-NNNN <reason>` to the terminal. The UI never edits the files itself.
  - Files refresh automatically (fs.watch) when Claude writes new reports or proposals.
- **Settings:** council root override, path to the `claude` executable (auto-detected), font size. Stored in Electron `userData`.
- **Startup checks:** the same checks as `scripts/start.sh --check`. If something fails, show the error and the fix in the UI.

## Out of scope (v1)
Chat-bubble rendering of Claude output (the terminal is the source of truth), multiple concurrent sessions, auto-update, macOS/Linux packaging.

## Building it
The council's `.claude/settings.json` denies `npm`/`npx` for Claude, on purpose. When Claude needs to install or build, the user runs those commands with `!` (for example `! cd app && npm install`), or approves them case by case. Do not loosen the council settings.

## Process (same harness as the council)
1. Phase 1 Inspect: Node/npm/Electron availability, where `claude.exe` is installed, the council repo layout.
2. Phase 2 Plan in plan mode; Opus splits the tasks and Sonnet (effort low) workers write the code. Workers write only under `app/`.
3. Phase 3 Build.
4. Phase 4 Validate:
   - typecheck and lint;
   - the app launches;
   - the terminal starts `claude` in the council root;
   - the skill buttons send commands;
   - the sessions and knowledge panels render;
   - running the app changes nothing outside `app/` (`git status` shows changes only under `app/`).
5. Phase 5 Handover: build the installer, add a desktop shortcut, add an "App" section to the root README.
