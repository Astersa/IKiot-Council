import React, { useEffect, useState } from 'react';
import type { FileEntry } from '@shared/api';
import { Markdown } from './Markdown';

export function SessionsTab({ refresh }: { refresh: number }): JSX.Element {
  const [items, setItems] = useState<FileEntry[]>([]);
  const [selected, setSelected] = useState<FileEntry | null>(null);
  const [content, setContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.council
      .listSessions()
      .then(setItems)
      .catch((e: unknown) => setError(String(e)));
  }, [refresh]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    window.council.readFile(selected.relPath).then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setContent(r.content);
        setError(null);
      } else {
        setContent('');
        setError(r.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selected, refresh]);

  if (selected) {
    return (
      <div className="reader">
        <div className="reader-bar">
          <button
            className="btn ghost small"
            onClick={() => {
              setSelected(null);
              setError(null);
            }}
          >
            ← Danh sách
          </button>
          <span className="muted ellipsis" title={selected.relPath}>
            {selected.name}
          </span>
        </div>
        <div className="reader-body">
          {error ? <div className="notice warn">{error}</div> : <Markdown>{content}</Markdown>}
        </div>
      </div>
    );
  }

  return (
    <div className="list-wrap">
      {error && <div className="notice warn">{error}</div>}
      {items.length === 0 ? (
        <div className="empty">Chưa có biên bản. Dùng /session-report để tạo.</div>
      ) : (
        <ul className="file-list">
          {items.map((f) => (
            <li key={f.relPath}>
              <button className="file-item" onClick={() => setSelected(f)} title={f.relPath}>
                <span className="file-title">{f.title || f.name}</span>
                <span className="muted small-text">{new Date(f.mtimeMs).toLocaleString('vi-VN')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
