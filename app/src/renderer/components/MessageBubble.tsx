import React, { useState } from 'react';
import type { ChatMessage } from '@shared/api';
import { Markdown } from './Markdown';
import { agentMeta } from './agents';

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function hasQuestions(text: string): boolean {
  return /câu hỏi[^\n]*\n+(?:[^\n]*\n)*?\s*1[.)]\s/i.test(text);
}

interface Props {
  message: ChatMessage;
  grouped: boolean; // same role as previous message: hide avatar/name
}

export function MessageBubble({ message, grouped }: Props): JSX.Element {
  const [open, setOpen] = useState(false);
  const time = <span className="msg-time">{fmtTime(message.ts)}</span>;

  if (message.role === 'system') {
    return (
      <div className="msg-row system">
        <div className={`sys-pill ${message.tone}`}>
          {message.text}
          {time}
        </div>
      </div>
    );
  }

  if (message.role === 'user') {
    return (
      <div className={`msg-row user ${grouped ? 'grouped' : ''}`}>
        {time}
        <div className="bubble user-bubble">{message.text}</div>
      </div>
    );
  }

  if (message.role === 'chairman') {
    const meta = agentMeta('chairman');
    return (
      <div className={`msg-row left ${grouped ? 'grouped' : ''}`}>
        <div className="avatar" style={{ background: meta.color + '33' }}>
          {grouped ? '' : meta.avatar}
        </div>
        <div className="msg-col">
          {!grouped && (
            <div className="msg-name">
              Chairman {message.skill && <span className="skill-chip">/{message.skill}</span>}
            </div>
          )}
          <div className={`bubble bot-bubble ${hasQuestions(message.text) ? 'has-questions' : ''}`}>
            <Markdown>{message.text}</Markdown>
          </div>
        </div>
        {time}
      </div>
    );
  }

  const meta = agentMeta(message.agent);
  const running = message.report === null;
  const last = message.activity[message.activity.length - 1];
  return (
    <div className={`msg-row left agent-row ${grouped ? 'grouped' : ''}`}>
      <div className="avatar" style={{ background: meta.color + '33' }}>
        {meta.avatar}
      </div>
      <div className="agent-card" style={{ borderLeftColor: meta.color }}>
        <div className="agent-head">
          <span className="agent-name" style={{ color: meta.color }}>
            {meta.label}
          </span>
          {running ? (
            <span className="agent-status">
              <span className="spinner" /> đang phân tích…
            </span>
          ) : (
            <span className={`agent-status ${message.isError ? 'err' : 'ok'}`}>{message.isError ? '⚠ Lỗi' : '✅ Xong'}</span>
          )}
        </div>
        {message.description && <div className="agent-desc">{message.description}</div>}
        {running && last && <div className="agent-activity mono">{last}</div>}
        {!running && (
          <>
            <button className="report-toggle" onClick={() => setOpen((o) => !o)}>
              Xem báo cáo {open ? '▾' : '▸'}
            </button>
            {open && (
              <div className="agent-report">
                <Markdown>{message.report ?? ''}</Markdown>
              </div>
            )}
          </>
        )}
      </div>
      {time}
    </div>
  );
}
