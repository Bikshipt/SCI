/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Alerts page (/alerts).
 *
 * Lists every state currently above the chosen SCI threshold with its
 * primary driver, 24-month sparkline, and risk level. A user can click
 * a row to see the full context (drivers, events) in a right-side panel
 * and jump to the region deep-dive.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAlerts } from '../hooks/useAlerts';
import { useRegionDetail } from '../hooks/useRegionDetail';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { EmptyState } from './common/EmptyState';
import { riskTheme, riskLevelLabel, formatMonth } from '../lib/riskLevel';
import type { Alert, DriverFactor, Trend } from '../types/sci';

const DRIVER_FILTERS: Array<{ value: 'all' | DriverFactor; label: string }> = [
  { value: 'all', label: 'All drivers' },
  { value: 'TEPI', label: 'Thermal + energy' },
  { value: 'SAS', label: 'Search anxiety' },
  { value: 'UA', label: 'Unemployment' },
  { value: 'IAM', label: 'Inflation' },
  { value: 'EnergyCPI', label: 'Energy CPI' },
];

export function IncidentReport() {
  const [minScore, setMinScore] = useState(60);
  const [sort, setSort] = useState<'score_desc' | 'trend_desc'>('score_desc');
  const [driverFilter, setDriverFilter] = useState<'all' | DriverFactor>('all');
  const [selected, setSelected] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useAlerts(minScore, sort);
  const alerts = data?.alerts ?? [];

  const visibleAlerts = useMemo(
    () =>
      driverFilter === 'all'
        ? alerts
        : alerts.filter((a) => a.primaryDriver === driverFilter),
    [alerts, driverFilter],
  );

  const topAlert = visibleAlerts[0] ?? null;
  const activeCode = selected ?? topAlert?.stateCode ?? null;
  const activeAlert = visibleAlerts.find((a) => a.stateCode === activeCode) ?? topAlert;

  return (
    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-surface-dim">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="font-headline font-bold text-primary-container tracking-widest text-sm">
              SCI · ALERTS
            </span>
            <span className="px-3 py-1 bg-tertiary-container/10 text-tertiary-container text-[10px] font-bold tracking-widest rounded-full uppercase border border-tertiary-container/20">
              LIVE
            </span>
            <span className="px-3 py-1 bg-error/10 text-error text-[10px] font-bold tracking-widest rounded-full uppercase border border-error/20">
              {visibleAlerts.filter((a) => a.riskLevel === 'critical' || a.riskLevel === 'high').length} HIGH+
            </span>
          </div>
          <h2 className="text-4xl md:text-5xl font-headline font-bold tracking-tighter text-on-surface">
            States above the stress threshold
          </h2>
          <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
            Real-time roll-up of SCI alerts across all 50 states. Filter by driver
            or sort by the fastest-rising to surface the leading signals worth
            investigating next.
          </p>
        </div>
        <div className="flex gap-3 flex-wrap items-center">
          <Threshold value={minScore} onChange={setMinScore} />
          <SortToggle value={sort} onChange={setSort} />
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {DRIVER_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setDriverFilter(f.value)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors border ${
              driverFilter === f.value
                ? 'bg-primary-container text-on-primary-fixed border-primary-container'
                : 'border-outline-variant/30 text-on-surface-variant hover:text-primary-container hover:border-primary-container/40'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-8 space-y-3">
          {isLoading && (
            <>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </>
          )}
          {isError && (
            <ErrorPanel message={(error as Error).message} onRetry={refetch} />
          )}
          {!isLoading && !isError && visibleAlerts.length === 0 && (
            <EmptyState
              title="No alerts above this threshold"
              description="Lower the minimum score or change the driver filter to widen the scan."
            />
          )}
          {visibleAlerts.map((alert) => (
            <AlertRow
              key={alert.stateCode}
              alert={alert}
              active={alert.stateCode === activeCode}
              onClick={() => setSelected(alert.stateCode)}
            />
          ))}
        </section>

        <aside className="lg:col-span-4">
          {activeAlert ? (
            <AlertDetail alert={activeAlert} />
          ) : (
            <EmptyState
              title="Select an alert"
              description="Click any row to see its full driver and event context."
            />
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Threshold({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="bg-surface-container-low px-4 py-2 rounded-lg flex items-center gap-3">
      <span className="text-[10px] font-bold uppercase text-on-surface-variant tracking-widest">
        Min SCI
      </span>
      <input
        type="range"
        min={30}
        max={90}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-32 custom-range"
      />
      <span className="text-xs font-bold text-primary-container tabular-nums w-8 text-right">
        {value}
      </span>
    </div>
  );
}

function SortToggle({
  value,
  onChange,
}: {
  value: 'score_desc' | 'trend_desc';
  onChange: (v: 'score_desc' | 'trend_desc') => void;
}) {
  return (
    <div className="bg-surface-container-low rounded-lg p-1 flex text-[11px] font-bold uppercase tracking-widest">
      {(['score_desc', 'trend_desc'] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`px-3 py-1.5 rounded-md transition-colors ${
            value === v
              ? 'bg-primary-container text-on-primary-fixed'
              : 'text-on-surface-variant hover:text-primary-container'
          }`}
        >
          {v === 'score_desc' ? 'Score' : 'Rising'}
        </button>
      ))}
    </div>
  );
}

function AlertRow({
  alert,
  active,
  onClick,
}: {
  alert: Alert;
  active: boolean;
  onClick: () => void;
}) {
  const theme = riskTheme(alert.riskLevel);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left bg-surface-container-low rounded-xl p-5 border transition-all ${
        active
          ? 'border-primary-container shadow-[0_0_20px_rgba(0,229,255,0.15)]'
          : 'border-outline-variant/10 hover:border-primary-container/30'
      }`}
    >
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest"
              style={{
                backgroundColor: `${theme.hex}22`,
                color: theme.hex,
                border: `1px solid ${theme.hex}55`,
              }}
            >
              {riskLevelLabel(alert.riskLevel)}
            </span>
            <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-widest">
              {alert.region}
            </span>
            <TrendPill trend={alert.trend} delta={alert.trendDelta} />
          </div>
          <h3 className="text-xl font-headline font-bold text-on-surface tracking-tight truncate">
            {alert.state}
          </h3>
          <p className="text-xs text-on-surface-variant mt-1 truncate">
            Top driver · <span className="text-primary-container">{alert.primaryDriverLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-4 flex-shrink-0">
          <Sparkline data={alert.sparkline} color={theme.hex} />
          <div className="text-right">
            <div
              className="font-headline text-3xl font-bold tracking-tight tabular-nums"
              style={{ color: theme.hex }}
            >
              {alert.score.toFixed(1)}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-on-surface-variant">
              SCI
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}

function TrendPill({ trend, delta }: { trend: Trend; delta: number }) {
  const colors: Record<Trend, string> = {
    rising: 'text-error',
    falling: 'text-primary-container',
    stable: 'text-on-surface-variant',
  };
  const icon: Record<Trend, string> = {
    rising: 'trending_up',
    falling: 'trending_down',
    stable: 'trending_flat',
  };
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-widest ${colors[trend]}`}>
      <span className="material-symbols-outlined text-xs">{icon[trend]}</span>
      {delta > 0 ? '+' : ''}
      {delta.toFixed(1)}
    </span>
  );
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data.length) return null;
  const w = 96;
  const h = 28;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const step = w / (data.length - 1 || 1);
  const points = data
    .map((v, i) => `${i * step},${h - ((v - min) / range) * h}`)
    .join(' ');
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------

function AlertDetail({ alert }: { alert: Alert }) {
  const navigate = useNavigate();
  const { data: detail, isLoading } = useRegionDetail(alert.stateCode);
  const theme = riskTheme(alert.riskLevel);

  return (
    <div className="sticky top-8 space-y-5">
      <section className="bg-surface-container-high rounded-xl p-6 shadow-xl border border-outline-variant/10">
        <div className="flex items-center gap-2 mb-3">
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest"
            style={{
              backgroundColor: `${theme.hex}22`,
              color: theme.hex,
              border: `1px solid ${theme.hex}55`,
            }}
          >
            {riskLevelLabel(alert.riskLevel)}
          </span>
          <TrendPill trend={alert.trend} delta={alert.trendDelta} />
        </div>
        <h3 className="text-2xl font-headline font-bold tracking-tight">
          {alert.state}
        </h3>
        <div className="flex items-baseline gap-3 mt-3">
          <span
            className="text-5xl font-headline font-bold tabular-nums"
            style={{ color: theme.hex }}
          >
            {alert.score.toFixed(1)}
          </span>
          <span className="text-xs text-on-surface-variant uppercase tracking-widest">
            SCI score
          </span>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/region/${alert.stateCode}`)}
          className="mt-5 w-full bg-primary-container text-on-primary-fixed px-4 py-2.5 rounded-lg font-headline font-bold text-sm tracking-tight hover:shadow-[0_0_20px_rgba(0,229,255,0.3)] transition-all"
        >
          Open deep dive
        </button>
      </section>

      <section className="bg-surface-container-high rounded-xl p-6 shadow-xl border border-outline-variant/10">
        <h4 className="font-headline text-xs font-bold text-on-surface-variant mb-4 uppercase tracking-widest">
          Top drivers
        </h4>
        {isLoading && <Skeleton className="h-20 w-full" />}
        {!isLoading && detail && (
          <div className="space-y-3">
            {detail.keyDrivers.slice(0, 4).map((d) => (
              <div key={d.factor}>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="text-on-surface">{d.label}</span>
                  <span className="text-primary-container tabular-nums">
                    {(d.contribution * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-1 bg-surface-container-lowest rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-container"
                    style={{ width: `${Math.min(100, d.contribution * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-surface-container-high rounded-xl p-6 shadow-xl border border-outline-variant/10">
        <h4 className="font-headline text-xs font-bold text-on-surface-variant mb-4 uppercase tracking-widest">
          Notable events
        </h4>
        {isLoading && <Skeleton className="h-16 w-full" />}
        {!isLoading && detail && detail.events.length === 0 && (
          <p className="text-xs text-on-surface-variant">
            No annotated events in the 24-month window.
          </p>
        )}
        {!isLoading && detail && detail.events.length > 0 && (
          <ul className="space-y-3">
            {detail.events.slice(0, 4).map((e, idx) => (
              <li key={idx} className="flex gap-3">
                <span
                  className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                  style={{ backgroundColor: theme.hex }}
                />
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-on-surface-variant">
                    {formatMonth(e.date)} · {e.category}
                  </div>
                  <p className="text-xs text-on-surface leading-relaxed">
                    {e.label}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
