/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dashboard: fuses /api/sci/all (national overview), /api/sci/:state
 * (drill-down for the hero panel & drivers), and /api/alerts (right
 * rail anomaly feed) into a single live page. Falls back to skeletons
 * on first load and renders an error panel if the service is down.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSCIData } from '../hooks/useSCIData';
import { useRegionDetail } from '../hooks/useRegionDetail';
import { useAlerts } from '../hooks/useAlerts';
import { useSciStore } from '../store/sciStore';
import { ChoroplethMap, ChoroplethLegend } from './common/ChoroplethMap';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { formatMonth, riskLevelLabel } from '../lib/riskLevel';
import type { Alert, Driver, MonthlyScore } from '../types/sci';

export function Dashboard() {
  const navigate = useNavigate();
  const selectedStateCode = useSciStore((s) => s.selectedStateCode);
  const setSelectedState = useSciStore((s) => s.setSelectedState);

  const sciAll = useSCIData();
  const alerts = useAlerts(55, 'trend_desc');

  // Pick the default drill-down: explicit selection, else the highest-risk state.
  const driveCode = useMemo(() => {
    if (selectedStateCode) return selectedStateCode;
    return sciAll.data?.summary.highestRisk?.stateCode ?? null;
  }, [selectedStateCode, sciAll.data]);

  const region = useRegionDetail(driveCode, 12);

  const scoreMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (sciAll.data) {
      for (const s of sciAll.data.states) map[s.stateCode] = s.score;
    }
    return map;
  }, [sciAll.data]);

  if (sciAll.isError) {
    return (
      <div className="p-8 max-w-[1600px] mx-auto">
        <ErrorPanel
          message={(sciAll.error as Error).message}
          onRetry={() => sciAll.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-8">
      <HeroPanel
        regionLoading={region.isLoading || sciAll.isLoading}
        region={region.data ?? null}
        onExplore={() => driveCode && navigate(`/region/${driveCode}`)}
      />

      <DriverStrip drivers={region.data?.keyDrivers ?? []} loading={region.isLoading} />

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface-container-low rounded-xl overflow-hidden shadow-xl flex flex-col">
          <div className="p-6 border-b border-outline-variant/10 flex items-center justify-between">
            <div>
              <h3 className="font-headline font-bold text-on-surface">US Instability Heatmap</h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Click any state to drill in. Colors reflect current SCI.
              </p>
            </div>
            <ChoroplethLegend />
          </div>
          <div className="relative flex-1 min-h-[420px] bg-[#0c0e12] flex items-center justify-center">
            {sciAll.isLoading ? (
              <Skeleton className="w-[90%] h-[380px]" />
            ) : (
              <ChoroplethMap
                scores={scoreMap}
                selectedState={driveCode}
                onStateClick={(code) => setSelectedState(code)}
              />
            )}
          </div>
          <div className="p-4 flex justify-between items-center text-xs text-on-surface-variant border-t border-outline-variant/10">
            <span>
              National avg:{' '}
              <span className="text-on-background font-semibold">
                {sciAll.data?.summary.nationalAverage?.toFixed(1) ?? '—'}
              </span>
            </span>
            <span>
              Red-zone states:{' '}
              <span className="text-error font-semibold">
                {sciAll.data?.summary.redZoneCount ?? '—'}
              </span>
            </span>
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => navigate('/risk-map')}
            >
              Open full-screen map →
            </button>
          </div>
        </div>

        <AnomalyFeed
          loading={alerts.isLoading}
          alerts={alerts.data?.alerts ?? []}
          onSelectState={(code) => {
            setSelectedState(code);
            navigate(`/region/${code}`);
          }}
        />
      </section>

      <TemporalChart
        loading={region.isLoading}
        history={region.data?.history ?? []}
        stateName={region.data?.state ?? ''}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero panel: radial score gauge + headline + current-month metrics.
// ---------------------------------------------------------------------------

function HeroPanel({
  regionLoading,
  region,
  onExplore,
}: {
  regionLoading: boolean;
  region: {
    state: string;
    score: number;
    riskLevel: 'stable' | 'moderate' | 'high' | 'critical';
    trendDelta: number;
    lastUpdated: string;
  } | null;
  onExplore: () => void;
}) {
  const score = region?.score ?? 0;
  const circumference = 2 * Math.PI * 88;
  const dashOffset = circumference * (1 - score / 100);
  const isRed = region?.riskLevel === 'critical' || region?.riskLevel === 'high';

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-surface-container-low p-8 rounded-xl relative overflow-hidden group shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 blur-[100px] rounded-full -mr-20 -mt-20 group-hover:bg-primary/10 transition-colors duration-700"></div>
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-12">
          <div className="relative flex items-center justify-center">
            <svg className="w-48 h-48 transform -rotate-90">
              <circle
                className="text-surface-container-highest"
                cx="96"
                cy="96"
                fill="transparent"
                r="88"
                stroke="currentColor"
                strokeWidth="12"
              />
              <circle
                className={isRed ? 'text-error' : 'text-primary-container'}
                cx="96"
                cy="96"
                fill="transparent"
                r="88"
                stroke="currentColor"
                strokeDasharray={circumference}
                strokeDashoffset={regionLoading ? circumference : dashOffset}
                strokeWidth="12"
                style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-headline font-bold text-primary">
                {regionLoading ? '—' : Math.round(score)}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-on-surface-variant">
                SCI Score
              </span>
            </div>
          </div>
          <div className="flex-1 space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-3xl font-headline font-bold text-on-surface tracking-tight">
                {regionLoading ? <Skeleton className="w-64 h-8" /> : region?.state}
              </h2>
              {region && <RiskBadge level={region.riskLevel} />}
            </div>
            <p className="text-on-surface-variant text-sm leading-relaxed max-w-lg">
              The Silent Collapse Index fuses climate, economic, and behavioral signals
              into a single 0-100 societal-stress score per state. Top-ranked state is
              surfaced by default; click any state on the map to re-anchor the view.
            </p>
            <div className="flex items-center gap-8 pt-4">
              <div>
                <p className="text-[10px] uppercase text-on-surface-variant tracking-widest mb-1">
                  Month-over-month
                </p>
                <div
                  className={`flex items-center gap-2 ${
                    (region?.trendDelta ?? 0) >= 0 ? 'text-error' : 'text-secondary'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">
                    {(region?.trendDelta ?? 0) >= 0 ? 'trending_up' : 'trending_down'}
                  </span>
                  <span className="text-xl font-headline font-bold">
                    {region ? `${region.trendDelta >= 0 ? '+' : ''}${region.trendDelta.toFixed(1)}` : '—'}
                  </span>
                </div>
              </div>
              <div className="w-px h-10 bg-outline-variant/30"></div>
              <div>
                <p className="text-[10px] uppercase text-on-surface-variant tracking-widest mb-1">
                  As of
                </p>
                <div className="flex items-center gap-2 text-secondary">
                  <span className="material-symbols-outlined text-xl">verified</span>
                  <span className="text-xl font-headline font-bold">
                    {region ? formatMonth(region.lastUpdated) : '—'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onExplore}
              className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-primary-container hover:underline"
            >
              Open deep-dive
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </button>
          </div>
        </div>
      </div>

      <SnapshotCard />
    </section>
  );
}

function RiskBadge({ level }: { level: 'stable' | 'moderate' | 'high' | 'critical' }) {
  const color =
    level === 'critical' || level === 'high'
      ? 'bg-error/10 border-error/20 text-error'
      : level === 'moderate'
        ? 'bg-tertiary/10 border-tertiary/20 text-tertiary'
        : 'bg-secondary/10 border-secondary/20 text-secondary';
  const dot =
    level === 'critical' || level === 'high'
      ? 'bg-error'
      : level === 'moderate'
        ? 'bg-tertiary'
        : 'bg-secondary';
  return (
    <span
      className={`px-3 py-1 ${color} border text-[10px] font-bold uppercase tracking-wider rounded-full flex items-center gap-1`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot} animate-pulse`}></span>
      {riskLevelLabel(level)}
    </span>
  );
}

function SnapshotCard() {
  const sciAll = useSCIData();
  const summary = sciAll.data?.summary;
  const highest = summary?.highestRisk;
  const fastest = summary?.fastestRising;

  return (
    <div className="bg-surface-container-low p-6 rounded-xl flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex justify-between items-start">
          <h3 className="text-on-surface font-headline font-semibold">National snapshot</h3>
          <span className="material-symbols-outlined text-on-surface-variant">sensors</span>
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="text-on-surface-variant">National SCI average</span>
            <span className="text-primary-fixed-dim">
              {summary?.nationalAverage?.toFixed(1) ?? '—'}
            </span>
          </div>
          <div className="h-1 bg-surface-container-highest rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-container transition-all"
              style={{
                width: `${Math.min(100, ((summary?.nationalAverage ?? 0) / 100) * 100)}%`,
              }}
            />
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-on-surface-variant">Red-zone states (≥ 60)</span>
            <span className="text-primary-fixed-dim">{summary?.redZoneCount ?? '—'} / 51</span>
          </div>
          <div className="h-1 bg-surface-container-highest rounded-full overflow-hidden">
            <div
              className="h-full bg-error transition-all"
              style={{
                width: `${Math.min(100, ((summary?.redZoneCount ?? 0) / 51) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>
      <div className="pt-6 border-t border-outline-variant/10 space-y-3">
        {highest && (
          <div className="flex items-center gap-4 p-3 rounded-lg bg-surface-container-lowest/50">
            <div className="w-10 h-10 rounded bg-error/10 flex items-center justify-center">
              <span
                className="material-symbols-outlined text-error"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                warning
              </span>
            </div>
            <div>
              <p className="text-xs font-bold text-error uppercase">Highest risk</p>
              <p className="text-[11px] text-on-surface-variant">
                {highest.state} · SCI {highest.score.toFixed(1)}
              </p>
            </div>
          </div>
        )}
        {fastest && (
          <div className="flex items-center gap-4 p-3 rounded-lg bg-surface-container-lowest/50">
            <div className="w-10 h-10 rounded bg-tertiary/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-tertiary">trending_up</span>
            </div>
            <div>
              <p className="text-xs font-bold text-tertiary uppercase">Fastest rising</p>
              <p className="text-[11px] text-on-surface-variant">
                {fastest.state} · Δ {fastest.trendDelta >= 0 ? '+' : ''}
                {fastest.trendDelta.toFixed(1)} MoM
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Driver strip
// ---------------------------------------------------------------------------

function DriverStrip({ drivers, loading }: { drivers: Driver[]; loading: boolean }) {
  const cards = loading ? Array.from({ length: 3 }, (_, i) => ({ skeleton: i })) : drivers.slice(0, 3);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-headline font-bold text-on-surface">Primary instability vectors</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((c, idx) => {
          if ('skeleton' in c) return <Skeleton key={`s-${idx}`} className="h-44 rounded-xl" />;
          return <DriverCard key={c.factor} driver={c} accent={idx} />;
        })}
      </div>
    </section>
  );
}

function DriverCard({ driver, accent }: { driver: Driver; accent: number }) {
  const palette = [
    { bar: 'bg-error/30', highlight: 'bg-error/60', trend: 'text-error' },
    { bar: 'bg-tertiary/30', highlight: 'bg-tertiary/60', trend: 'text-tertiary' },
    { bar: 'bg-secondary/30', highlight: 'bg-secondary/60', trend: 'text-secondary' },
  ][accent % 3];

  const bars = 8;
  return (
    <div className="bg-surface-container-low p-6 rounded-xl hover:bg-surface-container-high transition-colors cursor-default group">
      <div className="flex justify-between items-start mb-6">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">
            {driver.factor}
          </p>
          <h4 className="text-xl font-headline font-bold text-on-surface">{driver.label}</h4>
        </div>
        <div className="text-right">
          <span className={`text-xs font-bold ${palette.trend}`}>
            {driver.value.toFixed(2)}
          </span>
          <p className="text-[10px] text-on-surface-variant capitalize">{driver.direction}</p>
        </div>
      </div>
      <div className="h-12 flex items-end gap-1 mb-4">
        {Array.from({ length: bars }).map((_, i) => {
          const h = Math.max(8, Math.round((i + 1) * (driver.contribution / 100) * 14));
          const isLast = i >= bars - 2;
          return (
            <div
              key={i}
              className={`flex-1 ${isLast ? palette.highlight : palette.bar} rounded-t-sm`}
              style={{ height: `${h}px` }}
            />
          );
        })}
      </div>
      <div className="flex justify-between items-center pt-4 border-t border-outline-variant/10">
        <span className="text-[10px] text-on-surface-variant uppercase">Impact weight</span>
        <span className="text-xs font-headline font-bold text-primary">
          {driver.contribution.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Anomaly feed (fed by /api/alerts)
// ---------------------------------------------------------------------------

function AnomalyFeed({
  loading,
  alerts,
  onSelectState,
}: {
  loading: boolean;
  alerts: Alert[];
  onSelectState: (code: string) => void;
}) {
  const [ackIds, setAckIds] = useState<Set<string>>(new Set());
  const visible = alerts.filter((a) => !ackIds.has(a.stateCode)).slice(0, 8);

  return (
    <div className="bg-surface-container-low rounded-xl shadow-xl flex flex-col">
      <div className="p-6 border-b border-outline-variant/10 flex items-center justify-between">
        <h3 className="font-headline font-bold text-on-surface">Anomaly detection</h3>
        <span className="text-[10px] text-on-surface-variant uppercase tracking-wider">
          {visible.length} live
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[460px] custom-scrollbar">
        {loading &&
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        {!loading && visible.length === 0 && (
          <div className="text-xs text-on-surface-variant text-center py-10">
            All clear. No states above threshold.
          </div>
        )}
        {visible.map((a) => (
          <button
            key={a.stateCode}
            type="button"
            onClick={() => onSelectState(a.stateCode)}
            className={`w-full text-left p-4 bg-surface-container-lowest border-l-2 ${
              a.riskLevel === 'critical'
                ? 'border-error'
                : a.riskLevel === 'high'
                  ? 'border-error/70'
                  : 'border-tertiary'
            } hover:bg-surface-container-highest transition-colors`}
          >
            <div className="flex justify-between items-start mb-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-widest ${
                  a.riskLevel === 'critical'
                    ? 'text-error'
                    : a.riskLevel === 'high'
                      ? 'text-error'
                      : 'text-tertiary'
                }`}
              >
                {riskLevelLabel(a.riskLevel)}
              </span>
              <span className="text-[10px] text-on-surface-variant font-mono">
                Δ {a.trendDelta >= 0 ? '+' : ''}
                {a.trendDelta.toFixed(1)}
              </span>
            </div>
            <h5 className="text-sm font-bold text-on-surface mb-1">
              {a.state} · SCI {a.score.toFixed(1)}
            </h5>
            <p className="text-[11px] text-on-surface-variant mb-3">
              Dominant driver: {a.primaryDriverLabel}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[9px] px-1.5 py-0.5 bg-surface-container-high text-on-surface-variant rounded">
                {a.region}
              </span>
              <span className="text-[9px] px-1.5 py-0.5 bg-surface-container-high text-on-surface-variant rounded uppercase">
                {a.primaryDriver}
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="p-4 bg-surface-container-lowest/50 border-t border-outline-variant/10">
        <button
          type="button"
          onClick={() => setAckIds(new Set(alerts.map((a) => a.stateCode)))}
          className="w-full text-xs text-on-surface-variant hover:text-primary py-1 transition-colors"
        >
          Acknowledge all
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Temporal chart: SCI vs. raw drivers
// ---------------------------------------------------------------------------

function TemporalChart({
  loading,
  history,
  stateName,
}: {
  loading: boolean;
  history: MonthlyScore[];
  stateName: string;
}) {
  const data = useMemo(
    () =>
      history.map((h) => ({
        month: formatMonth(h.month),
        sci: h.score,
      })),
    [history],
  );

  return (
    <section className="bg-surface-container-low p-8 rounded-xl shadow-xl">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-headline font-bold text-on-surface">
            Temporal cross-correlation
          </h2>
          <p className="text-xs text-on-surface-variant">
            {stateName ? `${stateName} · ` : ''}rolling SCI score (last {history.length} months)
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-primary-container"></span>
            <span className="text-[10px] text-on-surface-variant uppercase">SCI Score</span>
          </div>
        </div>
      </div>
      <div className="relative h-64 w-full">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-full text-xs text-on-surface-variant">
            No history available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="sciGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00e5ff" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#00e5ff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#3b494c" opacity={0.2} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#bac9cc', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#bac9cc', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                domain={[0, 100]}
              />
              <Tooltip
                contentStyle={{
                  background: '#1e2024',
                  border: '1px solid #3b494c',
                  borderRadius: 8,
                  color: '#e2e2e8',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="sci"
                stroke="#00e5ff"
                strokeWidth={3}
                fill="url(#sciGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

// Recharts' Line import is kept to avoid tree-shake breakage in some builds.
export const __keepLine = Line;
