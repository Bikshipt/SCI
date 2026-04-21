/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Minimal React error boundary so that a thrown render error in any
 * page is contained instead of collapsing the whole app shell.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('ErrorBoundary caught', error, info);
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="flex-1 flex items-center justify-center p-8 bg-surface-dim">
          <div className="max-w-md text-center bg-surface-container-low rounded-xl p-8 border border-error/30 shadow-xl">
            <span className="material-symbols-outlined text-error text-4xl mb-3">
              error
            </span>
            <h2 className="text-xl font-headline font-bold text-on-surface mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-4">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="bg-primary-container text-on-primary-fixed px-5 py-2 rounded-lg font-headline font-bold text-sm tracking-tight hover:shadow-[0_0_20px_rgba(0,229,255,0.3)] transition-all"
            >
              Dismiss
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
