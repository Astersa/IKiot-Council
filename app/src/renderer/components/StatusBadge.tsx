import React from 'react';

export type BadgeKind = 'ok' | 'warn' | 'error';

export function StatusBadge({
  kind,
  children,
  title,
}: {
  kind: BadgeKind;
  children: React.ReactNode;
  title?: string;
}): JSX.Element {
  return (
    <span className={`badge badge-${kind}`} title={title}>
      {children}
    </span>
  );
}
