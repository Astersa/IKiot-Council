// Pure reducer: folds ChatEvents into the message list. Used by main (to persist)
// and by the renderer (to display), so both always agree.
import type { ChatEvent, ChatMessage } from './api';

const MAX_ACTIVITY = 6;

export function applyChatEvent(messages: ChatMessage[], e: ChatEvent, now = Date.now()): ChatMessage[] {
  switch (e.kind) {
    case 'turn-start':
      return messages;
    case 'chairman-text':
      if (!e.text.trim()) return messages;
      return [...messages, { id: `${e.turnId}:c${messages.length}`, role: 'chairman', text: e.text, skill: e.skill, turnId: e.turnId, ts: now }];
    case 'skill':
      return messages;
    case 'agent-start':
      if (messages.some((m) => m.id === e.toolUseId)) return messages;
      return [
        ...messages,
        { id: e.toolUseId, role: 'agent', agent: e.agent, description: e.description, activity: [], report: null, isError: false, turnId: e.turnId, ts: now },
      ];
    case 'agent-activity':
      return messages.map((m) =>
        m.role === 'agent' && m.id === e.toolUseId ? { ...m, activity: [...m.activity, e.text].slice(-MAX_ACTIVITY) } : m,
      );
    case 'agent-done':
      return messages.map((m) => (m.role === 'agent' && m.id === e.toolUseId ? { ...m, report: e.report, isError: e.isError } : m));
    case 'tool':
      return messages;
    case 'denied':
      if (!e.items.length) return messages;
      return [
        ...messages,
        { id: `${e.turnId}:d${messages.length}`, role: 'system', tone: 'warn', text: `Bị chặn bởi quyền/hook: ${e.items.join(', ')}`, turnId: e.turnId, ts: now },
      ];
    case 'turn-end': {
      // Close agent cards that never reported (cancelled or crashed turn).
      const closed = messages.map((m) =>
        m.role === 'agent' && m.turnId === e.turnId && m.report === null ? { ...m, report: '(không có báo cáo)', isError: true } : m,
      );
      if (e.ok) return closed;
      return [...closed, { id: `${e.turnId}:end`, role: 'system', tone: 'error', text: e.error ?? 'Lượt bị lỗi.', turnId: e.turnId, ts: now }];
    }
    case 'error':
      return [...messages, { id: `${e.turnId}:e${messages.length}`, role: 'system', tone: 'error', text: e.text, turnId: e.turnId, ts: now }];
  }
}

/** Returns the skill name if text starts with "/<skill>", else null. */
export function skillOf(text: string): string | null {
  const m = /^\/([a-z][a-z0-9-]*)/.exec(text.trim());
  return m ? m[1] : null;
}
