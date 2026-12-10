import React, { useEffect, useRef, useState } from 'react';
import { IKIOT_DIRS, type ChatSendOptions, type CouncilStatus } from '@shared/api';
import { StatusBadge } from './StatusBadge';

interface Props {
  status: CouncilStatus | null;
  onRefresh: () => void;
  onOpenSettings: () => void;
  focusInput: () => void;
  send: (text: string, opts?: ChatSendOptions) => void;
  chatActive: boolean;
  newChat: () => Promise<void>;
  restartTerminal: () => Promise<void>;
}

const COMMANDS: { skill: string; label: string; tip: string }[] = [
  { skill: 'generate-questions', label: 'Tạo câu hỏi', tip: 'Tạo bộ câu hỏi sâu về một chủ đề, ưu tiên theo rủi ro' },
  { skill: 'evaluate-answer', label: 'Chấm câu trả lời', tip: 'Chấm câu trả lời của bạn theo code thực tế' },
  { skill: 'challenge', label: 'Phản biện', tip: 'Phản biện một thiết kế hoặc quyết định' },
  { skill: 'contribute', label: 'Đóng góp kiến thức', tip: 'Quy trình 7 bước đề xuất kiến thức mới' },
  { skill: 'verify-knowledge', label: 'Kiểm chứng kiến thức', tip: 'Kiểm tra lại kiến thức so với code hiện tại' },
  { skill: 'session-report', label: 'Biên bản phiên', tip: 'Tạo và lưu biên bản phiên họp' },
];

function shorten(p: string): string {
  if (p.length <= 34) return p;
  return p.slice(0, 10) + '…' + p.slice(-22);
}

export function Sidebar({ status, onRefresh, onOpenSettings, focusInput, send, chatActive, newChat, restartTerminal }: Props): JSX.Element {
  const [confirmNew, setConfirmNew] = useState(false);
  const [topic, setTopic] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [arg, setArg] = useState('');
  const argRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (active) argRef.current?.focus();
  }, [active]);

  const startCouncil = (): void => {
    send(('/start-council ' + topic.trim()).trim());
    setTopic('');
    focusInput();
  };

  const sendSkill = (): void => {
    if (!active) return;
    send(('/' + active + ' ' + arg.trim()).trim());
    setActive(null);
    setArg('');
    focusInput();
  };

  const newSession = (): void => {
    if (!chatActive) {
      void restartTerminal();
      return;
    }
    if (!confirmNew) {
      setConfirmNew(true);
      return;
    }
    setConfirmNew(false);
    void newChat();
  };

  useEffect(() => {
    if (!confirmNew) return;
    const t = setTimeout(() => setConfirmNew(false), 4000);
    return () => clearTimeout(t);
  }, [confirmNew]);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">IKiot Council</div>

      <section className="side-section">
        <div className="section-title">
          <span>Trạng thái</span>
          <button className="btn ghost small" onClick={onRefresh}>
            Làm mới
          </button>
        </div>
        {!status ? (
          <div className="muted">Đang tải…</div>
        ) : (
          <div className="status-list">
            <div className="status-row" title={status.root ?? ''}>
              <span className="muted">Council</span>
              {status.root ? (
                <span className="mono ellipsis">{shorten(status.root)}</span>
              ) : (
                <StatusBadge kind="error">❌ Không tìm thấy</StatusBadge>
              )}
            </div>
            {IKIOT_DIRS.map((d) => (
              <div className="status-row" key={d}>
                <span className="mono">{d}</span>
                <StatusBadge kind={status.ikiotDirs[d] ? 'ok' : 'error'}>{status.ikiotDirs[d] ? '✅' : '❌'}</StatusBadge>
              </div>
            ))}
            {status.repos.map((r) => (
              <div className="status-row" key={r.name}>
                <span className="mono">{r.name}</span>
                <StatusBadge kind={r.isGit && r.branch ? 'ok' : 'warn'}>
                  {r.isGit ? (r.branch ?? 'detached') : 'không phải git'}
                </StatusBadge>
              </div>
            ))}
            <div className="status-row">
              <span className="muted">Claude</span>
              {status.claudeVersion ? (
                <StatusBadge kind="ok">✅ {status.claudeVersion}</StatusBadge>
              ) : (
                <StatusBadge kind="error">❌ Chưa cài</StatusBadge>
              )}
            </div>
            {status.apiKeySet && (
              <div className="notice warn">
                ⚠ Có ANTHROPIC_API_KEY trong môi trường. App đã gỡ khỏi terminal để dùng gói đăng ký Claude.
              </div>
            )}
          </div>
        )}
        <div className="btn-row">
          <button className={`btn ${confirmNew ? 'danger' : ''}`} onClick={newSession}>
            {confirmNew ? 'Bấm lần nữa để xác nhận' : 'Phiên mới'}
          </button>
          <button className="btn ghost" onClick={onOpenSettings}>
            Cài đặt
          </button>
        </div>
      </section>

      <section className="side-section">
        <div className="section-title">Bắt đầu họp</div>
        <input
          className="input"
          placeholder="Chủ đề (tuỳ chọn)"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') startCouncil();
          }}
        />
        <button className="btn primary block" onClick={startCouncil}>
          Bắt đầu họp
        </button>
      </section>

      <section className="side-section">
        <div className="section-title">Lệnh Council</div>
        <div className="cmd-list">
          {COMMANDS.map((c) => (
            <div key={c.skill}>
              <button
                className={`btn ghost cmd ${active === c.skill ? 'active' : ''}`}
                title={c.tip}
                onClick={() => {
                  setActive(active === c.skill ? null : c.skill);
                  setArg('');
                }}
              >
                <span>{c.label}</span>
                <span className="mono muted small-text">/{c.skill}</span>
              </button>
              {active === c.skill && (
                <div className="arg-row">
                  <input
                    ref={argRef}
                    className="input"
                    placeholder="Tham số (tuỳ chọn)"
                    value={arg}
                    onChange={(e) => setArg(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') sendSkill();
                      if (e.key === 'Escape') {
                        setActive(null);
                        setArg('');
                      }
                    }}
                  />
                  <button className="btn primary" onClick={sendSkill}>
                    Gửi
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
}
