/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface ErrorPanelProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorPanel({ title = 'Unable to load data', message, onRetry }: ErrorPanelProps) {
  return (
    <div className="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-on-error-container">
      <div className="font-semibold mb-1">{title}</div>
      <div className="text-on-surface-variant">{message}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 text-xs font-semibold text-primary-container hover:underline"
        >
          Retry
        </button>
      )}
    </div>
  );
}
