import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatSendOptions } from '@shared/api';
import { applyChatEvent } from '@shared/chatReducer';
import { MessageBubble } from './MessageBubble';
import { agentMeta } from './agents';

export interface ChatHandle {
  send(text: string, opts?: ChatSendOptions): void;
  newChat(): Promise<void>;
  focus(): void;
}

const CHIPS: { label: string; insert: string }[] = [
  { label: 'Bắt đầu họp', insert: '/start-council ' },
  { label: 'Câu hỏi', insert: '/generate-questions ' },
  { label: 'Chấm câu trả lời', insert: '/evaluate-answer ' },
  { label: 'Phản biện', insert: '/challenge ' },
  { label: 'Đóng góp', insert: '/contribute ' },
  { label: 'Kiểm chứng', insert: '/verify-knowledge ' },
  { label: 'Biên bản', insert: '/session-report' },
];

export const ChatView = forwardRef<ChatHandle, Record<string, never>>(function ChatView(_props, ref) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [newBelow, setNewBelow] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    let alive = true;
    window.council
      .chatLoad()
      .then((s) => {
        if (!alive) return;
        setMessages(s.messages);
        setBusy(s.busy);
      })
      .catch((e: unknown) => console.error(e));
    const off = window.council.onChatEvent((e) => {
      setMessages((m) => applyChatEvent(m, e));
      if (e.kind === 'turn-start') setBusy(true);
      if (e.kind === 'turn-end') setBusy(false);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  // auto-grow textarea
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 180) + 'px';
  }, [draft]);

  // auto-scroll unless the user scrolled up
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (stickRef.current) el.scrollTop = el.scrollHeight;
    else setNewBelow(true);
  }, [messages, busy]);

  const onScroll = (): void => {
    const el = listRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    stickRef.current = atBottom;
    if (atBottom) setNewBelow(false);
  };

  const scrollBottom = (): void => {
    const el = listRef.current;
    if (!el) return;
    stickRef.current = true;
    el.scrollTop = el.scrollHeight;
    setNewBelow(false);
  };

  const pushSystem = useCallback((text: string): void => {
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'system', tone: 'error', text, ts: Date.now() }]);
  }, []);

  const doSend = useCallback(
    (text: string, opts?: ChatSendOptions): void => {
      const t = text.trim();
      if (!t) return;
      stickRef.current = true;
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'user', text: t, ts: Date.now() }]);
      window.council
        .chatSend(t, opts)
        .then((r) => {
          if (!r.ok) pushSystem(r.error ?? 'Không gửi được tin nhắn.');
        })
        .catch((e: unknown) => pushSystem(String(e)));
    },
    [pushSystem],
  );

  useImperativeHandle(
    ref,
    () => ({
      send: doSend,
      newChat: async () => {
        const s = await window.council.chatNew();
        setMessages(s.messages);
        setBusy(s.busy);
      },
      focus: () => taRef.current?.focus(),
    }),
    [doSend],
  );

  const submit = (): void => {
    if (busy || !draft.trim()) return;
    doSend(draft);
    setDraft('');
  };

  const insertChip = (text: string): void => {
    setDraft(text);
    requestAnimationFrame(() => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(text.length, text.length);
    });
  };

  // typing indicator
  const running = messages.filter((m) => m.role === 'agent' && m.report === null);
  let typing: string | null = null;
  if (busy) {
    typing =
      running.length > 0
        ? running.map((m) => (m.role === 'agent' ? agentMeta(m.agent).label : '')).join(', ') + ' đang phân tích…'
        : 'Chairman đang soạn…';
  }

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef} onScroll={onScroll}>
        {messages.length === 0 ? (
          <div className="chat-empty">
            <div className="empty-card">
              <div className="empty-icon">🪑</div>
              <div className="empty-title">Chào mừng đến phòng họp IKiot Council</div>
              <div>
                Gõ chủ đề rồi bấm <b>Bắt đầu họp</b>, ví dụ: <code>/start-council quy trình chuyển kho</code>
              </div>
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <MessageBubble key={m.id} message={m} grouped={i > 0 && messages[i - 1].role === m.role && m.role !== 'system'} />
          ))
        )}
        {typing && (
          <div className="typing">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span>{typing}</span>
          </div>
        )}
      </div>
      {newBelow && (
        <button className="new-pill" onClick={scrollBottom}>
          ↓ Tin mới
        </button>
      )}
      <div className="composer">
        <div className="chips">
          {CHIPS.map((c) => (
            <button key={c.insert} className="chip" onClick={() => insertChip(c.insert)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="composer-row">
          <textarea
            ref={taRef}
            className="composer-input"
            rows={1}
            placeholder="Nhập tin nhắn hoặc lệnh /…  (Enter = gửi, Shift+Enter = xuống dòng)"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
          />
          {busy && (
            <button className="btn danger" onClick={() => window.council.chatCancel()}>
              ■ Dừng
            </button>
          )}
          <button className="btn primary" disabled={busy || !draft.trim()} onClick={submit}>
            Gửi
          </button>
        </div>
      </div>
    </div>
  );
});
