export interface AgentMeta {
  label: string;
  avatar: string;
  color: string;
}

export const AGENT_META: Record<string, AgentMeta> = {
  chairman: { label: 'Chủ tọa', avatar: '🪑', color: '#d97757' },
  'business-analyst': { label: 'Business Analyst', avatar: '📋', color: '#6aa9ff' },
  'solution-architect': { label: 'Solution Architect', avatar: '🏛', color: '#b48cff' },
  'backend-engineer': { label: 'Backend Engineer', avatar: '⚙', color: '#59c48c' },
  'frontend-engineer': { label: 'Frontend Engineer', avatar: '🖥', color: '#4fc3d9' },
  'mobile-engineer': { label: 'Mobile Engineer', avatar: '📱', color: '#e889c2' },
  'database-architect': { label: 'Database Architect', avatar: '🗄', color: '#e0b453' },
  'qa-engineer': { label: 'QA Engineer', avatar: '🧪', color: '#9ccc65' },
  'security-engineer': { label: 'Security Engineer', avatar: '🔒', color: '#ef6b6b' },
  'devops-engineer': { label: 'DevOps Engineer', avatar: '🚀', color: '#8fa3b8' },
};

export function agentMeta(name: string): AgentMeta {
  return AGENT_META[name] ?? { label: name, avatar: '🤖', color: '#9a9893' };
}
