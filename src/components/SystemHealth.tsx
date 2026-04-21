/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * System Health page (/system-health).
 *
 * Wires every element of the page to the /api/health endpoint so the
 * operator sees live backend state: Python service & Redis status,
 * cache freshness, model version and pipeline health. Polls every
 * 15 seconds.
 */

import { useEffect, useState } from 'react';
import { useSystemHealth } from '../hooks/useSystemHealth';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import type { SystemHealth as SystemHealthT } from '../types/sci';

export function SystemHealth() {
  const { data, isLoading, isError, error, refetch, dataUpdatedAt } = useSystemHealth();
  return (
    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-surface-dim">
      <div className="max-w-screen-2xl mx-auto space-y-8">
        <header className="flex flex-wrap justify-between items-end gap-4">
          <div>
            <nav className="flex items-center gap-2 text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              <span>Operations</span>
              <span className="material-symbols-outlined text-xs">chevron_right</span>
              <span className="text-primary">System health</span>
            </nav>
            <h1 className="text-4xl font-headline font-bold text-on-background tracking-tight">
              SCI system health
            </h1>
            <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
              Live state of the Python ML service, Redis cache, data ingestion
              pipeline and inference model, polled every 15 seconds.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <LastUpdated ts={dataUpdatedAt} />
            <button
              type="button"
              onClick={() => refetch()}
              className="bg-surface-container-low px-4 py-2 rounded-lg text-on-surface-variant hover:text-primary-container transition-colors flex items-center gap-2 text-sm"
            >
              <span className="material-symbols-outlined text-base">refresh</span>
              Refresh
            </button>
          </div>
        </header>

        {isLoading && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <Skeleton className="lg:col-span-2 h-64" />
            <Skeleton className="h-64" />
          </section>
        )}

        {isError && (
          <ErrorPanel
            message={`Health endpoint unreachable: ${(error as Error).message}`}
            onRetry={refetch}
          />
        )}

        {data && <HealthDashboard data={data} />}
      </div>
    </div>
  );
}

function HealthDashboard({ data }: { data: SystemHealthT }) {
  const overall = data.status;
  return (
    <>
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 relative overflow-hidden rounded-xl bg-surface-container-low/70 backdrop-blur-md p-10 flex flex-col justify-between min-h-[320px] shadow-2xl border border-outline-variant/10">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <span
              className="material-symbols-outlined text-[160px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              shield_with_heart
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-4">
              <StatusPill status={overall} />
              <span
                className={`w-2 h-2 rounded-full animate-pulse shadow-[0_0_10px_currentColor] ${statusColorClass(overall)}`}
              />
            </div>
            <h1 className="text-7xl font-headline font-bold text-on-surface tracking-tighter">
              {overall === 'ok' ? 'OPERATIONAL' : overall === 'degraded' ? 'DEGRADED' : 'DOWN'}
            </h1>
            <p className="text-on-surface-variant mt-2 font-headline uppercase tracking-widest text-sm">
              Aggregate service state
            </p>
          </div>
          <div className="flex gap-12 mt-8 flex-wrap">
            <Stat label="Mode" value={data.demoMode ? 'Demo' : 'Live'} />
            <Stat label="Model" value={data.modelVersion} accent="secondary" />
            <Stat label="Cache" value={data.cacheFreshness} accent="tertiary" />
            <Stat label="Last ingest" value={data.lastIngest} />
          </div>
        </div>

        <div className="rounded-xl bg-surface-container-high/70 backdrop-blur-md p-8 flex flex-col gap-4 shadow-2xl border border-outline-variant/10">
          <h3 className="font-headline font-bold text-lg border-b border-outline-variant/10 pb-3">
            Core services
          </h3>
          <ServiceRow label="Python ML service" up={data.pythonServiceUp} />
          <ServiceRow label="Redis cache" up={data.redisUp} />
          <ServiceRow label="API gateway" up={true} />
          <div className="mt-auto pt-4 border-t border-outline-variant/10 text-[11px] text-on-surface-variant leading-relaxed">
            The gateway always reports up because it is the same process
            serving this page. Python and Redis rows come straight from{' '}
            <code className="text-primary-container">/api/health</code>.
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-surface-container-low/70 backdrop-blur-md p-8 shadow-2xl border border-outline-variant/10">
        <div className="flex justify-between items-center mb-6 flex-wrap gap-3">
          <div>
            <h3 className="font-headline font-bold text-lg text-on-surface">Pipelines</h3>
            <p className="text-xs text-on-surface-variant mt-1">
              Running: data ingestion, feature engineering, model scoring.
            </p>
          </div>
          <LegendDot />
        </div>
        {data.pipelines.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No pipeline data reported.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.pipelines.map((p) => (
              <PipelineCard key={p.name} name={p.name} state={p.state} throughput={p.throughput} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'secondary' | 'tertiary';
}) {
  const color =
    accent === 'secondary'
      ? 'text-secondary'
      : accent === 'tertiary'
        ? 'text-tertiary-container'
        : 'text-primary-container';
  return (
    <div>
      <p className={`${color} text-2xl font-headline font-bold truncate max-w-[220px]`}>
        {value || '—'}
      </p>
      <p className="text-[10px] uppercase text-on-surface-variant tracking-wider mt-1">
        {label}
      </p>
    </div>
  );
}

function StatusPill({ status }: { status: SystemHealthT['status'] }) {
  const label =
    status === 'ok' ? 'All systems nominal' : status === 'degraded' ? 'Degraded' : 'Outage';
  return (
    <span
      className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase ${pillClasses(status)}`}
    >
      {label}
    </span>
  );
}

function pillClasses(status: SystemHealthT['status']) {
  switch (status) {
    case 'ok':
      return 'bg-primary-container/10 text-primary-container';
    case 'degraded':
      return 'bg-tertiary-container/10 text-tertiary-container';
    default:
      return 'bg-error/10 text-error';
  }
}

function statusColorClass(status: SystemHealthT['status']) {
  switch (status) {
    case 'ok':
      return 'bg-primary-container text-primary-container';
    case 'degraded':
      return 'bg-tertiary-container text-tertiary-container';
    default:
      return 'bg-error text-error';
  }
}

function ServiceRow({ label, up }: { label: string; up: boolean }) {
  return (
    <div className="flex justify-between items-center bg-surface-container-highest/60 rounded-lg px-4 py-3">
      <span className="text-sm text-on-surface">{label}</span>
      <span
        className={`flex items-center gap-1.5 text-xs font-medium ${
          up ? 'text-primary-container' : 'text-error'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${up ? 'bg-primary-container animate-pulse' : 'bg-error'}`}
        />
        {up ? 'online' : 'down'}
      </span>
    </div>
  );
}

function LegendDot() {
  const entries: Array<{ label: string; color: string }> = [
    { label: 'running', color: 'bg-primary-container' },
    { label: 'idle', color: 'bg-tertiary-container' },
    { label: 'error', color: 'bg-error' },
  ];
  return (
    <div className="flex gap-3">
      {entries.map((e) => (
        <span
          key={e.label}
          className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-on-surface-variant font-bold"
        >
          <span className={`w-2 h-2 rounded-full ${e.color}`} />
          {e.label}
        </span>
      ))}
    </div>
  );
}

function PipelineCard({
  name,
  state,
  throughput,
}: {
  name: string;
  state: 'running' | 'idle' | 'error';
  throughput: string;
}) {
  const dotColor =
    state === 'running'
      ? 'bg-primary-container'
      : state === 'idle'
        ? 'bg-tertiary-container'
        : 'bg-error';
  return (
    <div className="bg-surface-container-highest/60 rounded-lg p-5 border border-outline-variant/10">
      <div className="flex justify-between items-start">
        <div>
          <div className="text-xs uppercase tracking-widest text-on-surface-variant">
            Pipeline
          </div>
          <div className="font-headline font-bold text-lg text-on-surface mt-1">{name}</div>
        </div>
        <span
          className={`w-2.5 h-2.5 rounded-full ${dotColor} ${state === 'running' ? 'animate-pulse' : ''}`}
        />
      </div>
      <div className="mt-6 flex justify-between items-center">
        <span className="text-[11px] uppercase tracking-widest text-on-surface-variant font-bold">
          {state}
        </span>
        <span className="text-xs font-mono text-primary-container">{throughput}</span>
      </div>
    </div>
  );
}

function LastUpdated({ ts }: { ts: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!ts) return null;
  const seconds = Math.max(0, Math.round((now - ts) / 1000));
  return (
    <span className="text-[11px] uppercase tracking-widest text-on-surface-variant">
      Updated {seconds}s ago
    </span>
  );
}
