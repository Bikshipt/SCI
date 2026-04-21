/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 p-8 rounded-xl border border-dashed border-outline-variant text-on-surface-variant ${className ?? ''}`}
    >
      {icon && <div className="text-primary-container">{icon}</div>}
      <div>
        <div className="text-sm font-semibold text-on-background">{title}</div>
        {description && <div className="text-xs mt-1 max-w-md">{description}</div>}
      </div>
      {action}
    </div>
  );
}
