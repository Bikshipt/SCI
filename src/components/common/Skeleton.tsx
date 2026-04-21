/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={clsx(
        'animate-pulse rounded-md bg-surface-container-high/60',
        className,
      )}
    />
  );
}
