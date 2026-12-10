import React, { useEffect, useState } from 'react';
import type { ChatSendOptions } from '@shared/api';
import { SessionsTab } from './SessionsTab';
import { KnowledgeTab } from './KnowledgeTab';

export function RightPanel({ send, focusInput }: { send: (text: string, opts?: ChatSendOptions) => void; focusInput: () => void }): JSX.Element {
  const [tab, setTab] = useState<'sessions' | 'knowledge'>('sessions');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => window.council.onFilesChanged(() => setRefresh((n) => n + 1)), []);

  return (
    <aside className="right-panel">
      <div className="tabs">
        <button className={`tab ${tab === 'sessions' ? 'active' : ''}`} onClick={() => setTab('sessions')}>
          Biên bản họp
        </button>
        <button className={`tab ${tab === 'knowledge' ? 'active' : ''}`} onClick={() => setTab('knowledge')}>
          Knowledge
        </button>
      </div>
      <div className="tab-body">
        {tab === 'sessions' ? (
          <SessionsTab refresh={refresh} />
        ) : (
          <KnowledgeTab refresh={refresh} send={send} focusInput={focusInput} />
        )}
      </div>
    </aside>
  );
}
