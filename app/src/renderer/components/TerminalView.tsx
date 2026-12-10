import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';

export interface TerminalHandle {
  focus(): void;
  /** Kills the current Claude session and starts a new one at the terminal's real size. */
  restart(): Promise<void>;
}

interface Props {
  fontSize: number;
}

export const TerminalView = forwardRef<TerminalHandle, Props>(function TerminalView({ fontSize }, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const [error, setError] = useState<string | null>(null);

  const restart = useCallback(async () => {
    const term = termRef.current;
    if (!term) return;
    term.reset();
    try {
      fitRef.current?.fit();
    } catch {
      /* not laid out yet */
    }
    const res = await window.council.ptyRestart(term.cols, term.rows);
    setError(res.ok ? null : (res.error ?? 'Không khởi động được Claude.'));
    if (res.ok) term.focus();
  }, []);

  useImperativeHandle(ref, () => ({ focus: () => termRef.current?.focus(), restart }), [restart]);

  const start = useCallback(async () => {
    const term = termRef.current;
    const fit = fitRef.current;
    if (!term || !fit) return;
    try {
      fit.fit();
    } catch {
      /* not laid out yet */
    }
    const res = await window.council.ptyStart(term.cols, term.rows);
    setError(res.ok ? null : (res.error ?? 'Không khởi động được Claude.'));
    if (res.ok) term.focus();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const term = new Terminal({
      fontSize,
      fontFamily: 'Cascadia Mono, Consolas, monospace',
      cursorBlink: true,
      scrollback: 10000,
      allowProposedApi: false,
      theme: {
        background: '#1a1a1a',
        foreground: '#e8e6e3',
        cursor: '#d97757',
        selectionBackground: '#3d3d3d',
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    termRef.current = term;
    fitRef.current = fit;

    term.attachCustomKeyEventHandler((e) => {
      if (e.type === 'keydown' && e.ctrlKey && e.shiftKey) {
        if (e.code === 'KeyC') {
          const sel = term.getSelection();
          if (sel) void navigator.clipboard.writeText(sel);
          return false;
        }
        if (e.code === 'KeyV') {
          void navigator.clipboard.readText().then((t) => {
            if (t) term.paste(t);
          });
          return false;
        }
      }
      return true;
    });

    const subs = [
      window.council.onPtyData((d) => term.write(d)),
      window.council.onPtyExit(() => {
        term.write('\r\n\x1b[2m[Phiên Claude đã kết thúc — bấm Phiên mới để mở lại]\x1b[0m\r\n');
      }),
    ];
    const dataDisp = term.onData((d) => window.council.ptyWrite(d));

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
        window.council.ptyResize(term.cols, term.rows);
      } catch {
        /* ignore */
      }
    });
    ro.observe(host);

    void start();

    return () => {
      ro.disconnect();
      dataDisp.dispose();
      subs.forEach((u) => u());
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.fontSize = fontSize;
    try {
      fitRef.current?.fit();
      window.council.ptyResize(term.cols, term.rows);
    } catch {
      /* ignore */
    }
  }, [fontSize]);

  return (
    <div className="terminal-wrap">
      <div className="terminal-host" ref={hostRef} />
      {error && (
        <div className="terminal-overlay">
          <div className="overlay-card">
            <div className="overlay-title">Không mở được terminal Claude</div>
            <pre className="overlay-error">{error}</pre>
            <button className="btn primary" onClick={() => void start()}>
              Thử lại
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
