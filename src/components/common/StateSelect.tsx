/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Minimal-chrome native select styled with our dark theme. Used in
 * simulator / history / deep-dive headers where we don't want to pull
 * a fully-themed Radix select implementation.
 */

import type { ChangeEventHandler } from 'react';
import { US_STATES } from '../../lib/usStates';

interface StateSelectProps {
  value: string;
  onChange: (stateCode: string) => void;
  className?: string;
  includeNational?: boolean;
  id?: string;
}

export function StateSelect({ value, onChange, className, includeNational, id }: StateSelectProps) {
  const handle: ChangeEventHandler<HTMLSelectElement> = (e) => onChange(e.target.value);
  return (
    <select
      id={id}
      value={value}
      onChange={handle}
      className={
        className ??
        'w-full bg-surface-container border border-outline-variant rounded-lg px-3 py-2 text-sm text-on-background focus:outline-none focus:ring-1 focus:ring-primary-container'
      }
    >
      {includeNational && <option value="">National (all states)</option>}
      {US_STATES.map((s) => (
        <option key={s.code} value={s.code}>
          {s.name} ({s.code})
        </option>
      ))}
    </select>
  );
}
