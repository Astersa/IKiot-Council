import React, { useEffect, useState } from 'react';
import type { ChatSendOptions, PendingEntry } from '@shared/api';
import { Markdown } from './Markdown';
import { StatusBadge } from './StatusBadge';

export function KnowledgeTab({
  refresh,
  send,
  focusInput,
}: {
  refresh: number;
  send: (text: string, opts?: ChatSendOptions) => void;
  focusInput: () => void;
}): JSX.Element {
  const [index, setIndex] = useState<string | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(true);
  const [pending, setPending] = useState<PendingEntry[]>([]);
  const [selected, setSelected] = useState<PendingEntry | null>(null);
  const [content, setContent] = useState('');
  const [viewError, setViewError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    window.council.readFile('knowledge/INDEX.md').then((r) => {
      if (r.ok) {
        setIndex(r.content);
        setIndexError(null);
      } else {
        setIndex(null);
        setIndexError(r.error);
      }
    });
    window.council
      .listPending()
      .then(setPending)
      .catch(() => setPending([]));
  }, [refresh]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    window.council.readFile(selected.relPath).then((r) => {
      if (cancelled) return;
      setContent(r.ok ? r.content : '');
      setViewError(r.ok ? null : r.error);
    });
    return () => {
      cancelled = true;
    };
  }, [selected, refresh]);

  const approve = (id: string): void => {
    send('/contribute approve ' + id, { allowKnowledgeWrite: true });
    focusInput();
  };
  const reject = (id: string): void => {
    send(('/contribute reject ' + id + ' ' + reason.trim()).trim());
    setRejecting(null);
    setReason('');
    focusInput();
  };

  if (selected) {
    return (
      <div className="reader">
        <div className="reader-bar">
          <button className="btn ghost small" onClick={() => setSelected(null)}>
            ← Danh sách
          </button>
          <span className="muted ellipsis">{selected.id}</span>
        </div>
        <div className="reader-body">
          {viewError ? <div className="notice warn">{viewError}</div> : <Markdown>{content}</Markdown>}
        </div>
      </div>
    );
  }

  return (
    <div className="list-wrap">
      <div className="collapsible">
        <button className="collapse-head" onClick={() => setIndexOpen((o) => !o)}>
          <span>{indexOpen ? '▾' : '▸'}</span> Chỉ mục
        </button>
        {indexOpen &&
          (index !== null ? (
            <div className="index-body">
              <Markdown>{index}</Markdown>
            </div>
          ) : (
            <div className="muted pad">{indexError ?? 'Chưa có knowledge/INDEX.md'}</div>
          ))}
      </div>

      <div className="section-title pad-top">Đề xuất chờ duyệt</div>
      <div className="notice">Duyệt/Từ chối được gửi cho Claude — app không tự sửa file.</div>
      {pending.length === 0 ? (
        <div className="empty">Không có đề xuất nào.</div>
      ) : (
        <ul className="file-list">
          {pending.map((p) => (
            <li key={p.id} className="pending-item">
              <button className="file-item" onClick={() => setSelected(p)} title={p.relPath}>
                <span className="file-title">
                  <span className="mono">{p.id}</span> {p.title ?? p.name}
                </span>
                <span className="badges">
                  {p.classification && <StatusBadge kind="warn">{p.classification}</StatusBadge>}
                  <StatusBadge kind={p.status === 'pending' ? 'warn' : p.status === 'rejected' ? 'error' : 'ok'}>
                    {p.status ?? 'không rõ'}
                  </StatusBadge>
                </span>
              </button>
              {p.status === 'pending' && (
                <div className="item-actions">
                  {rejecting === p.id ? (
                    <>
                      <input
                        className="input"
                        autoFocus
                        placeholder="Lý do từ chối"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') reject(p.id);
                          if (e.key === 'Escape') {
                            setRejecting(null);
                            setReason('');
                          }
                        }}
                      />
                      <button className="btn danger small" onClick={() => reject(p.id)}>
                        Gửi
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn primary small" onClick={() => approve(p.id)}>
                        Duyệt
                      </button>
                      <button
                        className="btn ghost small"
                        onClick={() => {
                          setRejecting(p.id);
                          setReason('');
                        }}
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
