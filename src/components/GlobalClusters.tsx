/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Region Deep Dive (`/region/:state`).
 *
 * Reuses the original "Global Clusters" layout shell but rewires every
 * panel to pull from /api/sci/:state and /api/data/raw/:state:
 *  - Hero: state headline + key correlation (lag analyzer).
 *  - Driver strip: SHAP-ranked driver cards.
 *  - Propagation panel -> Lag-driven leading signals.
 *  - Temporal chart: SCI history + annotated events.
 */

import { useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRegionDetail } from '../hooks/useRegionDetail';
import { useRawData } from '../hooks/useRawData';
import { useSciStore } from '../store/sciStore';
import { StateSelect } from './common/StateSelect';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { formatMonth, riskLevelLabel } from '../lib/riskLevel';
import { stateByCode } from '../lib/usStates';
import type { Driver } from '../types/sci';

const DRIVER_ICONS: Record<string, string> = {
  TEPI: 'energy_savings_leaf',
  SAS: 'groups',
  UA: 'work_off',
  IAM: 'shopping_cart',
  EnergyCPI: 'bolt',
};

export function GlobalClusters() {
  const { state: stateParam } = useParams<{ state?: string }>();
  const navigate = useNavigate();
  const selectedStateCode = useSciStore((s) => s.selectedStateCode);
  const setSelectedState = useSciStore((s) => s.setSelectedState);

  const stateCode = (stateParam ?? selectedStateCode ?? 'CA').toUpperCase();

  useEffect(() => {
    if (stateCode !== selectedStateCode) setSelectedState(stateCode);
  }, [stateCode, selectedStateCode, setSelectedState]);

  const region = useRegionDetail(stateCode, 24);
  const raw = useRawData(stateCode);

  const history = region.data?.history ?? [];
  const events = region.data?.events ?? [];

  const historyData = useMemo(
    () =>
      history.map((h) => ({
        month: h.month,
        label: formatMonth(h.month),
        sci: h.score,
      })),
    [history],
  );

  const topLag = region.data?.lagInsights[0];

  return (
    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-surface-dim">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex items-center gap-6">
          <h1 className="text-on-surface font-black text-xl tracking-tight uppercase">
            Region Deep Dive
          </h1>
          <div className="h-4 w-px bg-outline-variant/30"></div>
          <div className="flex items-center gap-2 text-primary font-headline text-xs tracking-[0.2em]">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_10px_rgba(0,229,255,0.7)]"></span>
            LIVE MONITORING
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="min-w-[260px]">
            <StateSelect
              value={stateCode}
              onChange={(code) => {
                setSelectedState(code);
                navigate(`/region/${code}`);
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => navigate(`/simulator?state=${stateCode}`)}
            className="px-4 py-2 rounded-lg border border-primary/20 text-primary text-xs font-bold tracking-widest uppercase hover:bg-primary/10 transition-colors"
          >
            Simulate
          </button>
          <button
            type="button"
            onClick={() => navigate(`/history?state=${stateCode}`)}
            className="px-4 py-2 rounded-lg border border-outline-variant/20 text-on-surface-variant text-xs font-bold tracking-widest uppercase hover:bg-surface-container-high transition-colors"
          >
            History
          </button>
        </div>
      </div>

      {region.isError ? (
        <ErrorPanel
          message={(region.error as Error).message}
          onRetry={() => region.refetch()}
        />
      ) : (
        <>
          <HeroSection
            loading={region.isLoading}
            stateName={region.data?.state ?? stateByCode(stateCode)?.name ?? stateCode}
            stateCode={stateCode}
            score={region.data?.score ?? 0}
            riskLevel={region.data?.riskLevel}
            trendDelta={region.data?.trendDelta ?? 0}
            topLag={topLag}
          />

          <div className="grid grid-cols-12 gap-8 mt-8">
            <DriverStrip drivers={region.data?.keyDrivers ?? []} loading={region.isLoading} />
            <PropagationPanel
              loading={region.isLoading}
              insights={region.data?.lagInsights ?? []}
              stateName={region.data?.state ?? stateCode}
            />
          </div>

          <section className="mt-8">
            <div className="bg-surface-container-low rounded-xl p-8 border border-outline-variant/10">
              <div className="flex items-center justify-between mb-10 flex-wrap gap-4">
                <div>
                  <h3 className="text-sm font-headline font-bold tracking-widest text-on-surface-variant uppercase">
                    Temporal evolution
                  </h3>
                  <p className="text-xs text-on-surface-variant/60 mt-1 uppercase tracking-tighter">
                    {history.length}-month retrospective · SCI with annotated events
                  </p>
                </div>
                <div className="text-[10px] text-on-surface-variant flex items-center gap-3">
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-3 h-0.5 bg-primary-container" /> SCI
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-error" />{' '}
                    event
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                {region.isLoading ? (
                  <Skeleton className="w-full h-full" />
                ) : historyData.length === 0 ? (
                  <div className="text-xs text-on-surface-variant">No history available.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={historyData}>
                      <defs>
                        <linearGradient id="sciGradientDeep" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#00e5ff" stopOpacity={0.4} />
                          <stop offset="100%" stopColor="#00e5ff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#3b494c" opacity={0.2} />
                      <XAxis
                        dataKey="label"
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
                        fill="url(#sciGradientDeep)"
                      />
                      {events.map((e) => (
                        <ReferenceLine
                          key={`${e.date}-${e.label}`}
                          x={formatMonth(e.date)}
                          stroke="#ffb4ab"
                          strokeDasharray="4 4"
                          label={{
                            position: 'top',
                            value: e.category.toUpperCase(),
                            fill: '#ffb4ab',
                            fontSize: 9,
                          }}
                        />
                      ))}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                {events.map((e) => (
                  <div
                    key={`${e.date}-${e.label}`}
                    className="p-4 rounded-lg bg-surface-container-lowest/60 border-l-2 border-error"
                  >
                    <div className="text-[10px] uppercase text-error font-bold tracking-widest mb-1">
                      {e.category}
                    </div>
                    <div className="text-xs text-on-surface-variant">{formatMonth(e.date)}</div>
                    <div className="text-sm text-on-surface mt-1">{e.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <RawStreamsSection loading={raw.isLoading} data={raw.data ?? null} />
        </>
      )}
    </div>
  );
}

function HeroSection({
  loading,
  stateName,
  stateCode,
  score,
  riskLevel,
  trendDelta,
  topLag,
}: {
  loading: boolean;
  stateName: string;
  stateCode: string;
  score: number;
  riskLevel?: 'stable' | 'moderate' | 'high' | 'critical';
  trendDelta: number;
  topLag?: {
    leadingSignal: string;
    correlation: number;
    lagDays: number;
    description: string;
  };
}) {
  return (
    <section className="grid grid-cols-1 mb-8">
      <div className="relative w-full min-h-[400px] bg-surface-container-low rounded-xl overflow-hidden shadow-2xl border border-outline-variant/10">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent"></div>
        </div>
        <div className="relative inset-0 p-8 flex flex-col gap-6">
          <div className="flex justify-between items-start flex-wrap gap-4">
            <div className="space-y-1">
              <div className="text-primary text-xs font-headline font-bold tracking-[0.3em] uppercase">
                State focus
              </div>
              <h2 className="text-3xl font-headline font-bold text-on-surface">
                {loading ? <Skeleton className="w-80 h-8" /> : `${stateName} · ${stateCode}`}
              </h2>
              <div className="flex items-center gap-4 mt-2 flex-wrap">
                {riskLevel && (
                  <span
                    className={`text-[10px] px-2 py-1 rounded font-bold uppercase tracking-tighter ${
                      riskLevel === 'critical' || riskLevel === 'high'
                        ? 'bg-error/10 text-error'
                        : riskLevel === 'moderate'
                          ? 'bg-tertiary/10 text-tertiary'
                          : 'bg-secondary/10 text-secondary'
                    }`}
                  >
                    {riskLevelLabel(riskLevel)}
                  </span>
                )}
                <span className="bg-primary/10 text-primary text-[10px] px-2 py-1 rounded font-bold uppercase tracking-tighter">
                  Δ {trendDelta >= 0 ? '+' : ''}
                  {trendDelta.toFixed(1)} MoM
                </span>
              </div>
            </div>
            <div className="bg-surface-container-highest/60 backdrop-blur-md p-4 rounded-lg border border-outline-variant/10 min-w-[220px]">
              <div className="text-xs text-on-surface-variant font-headline mb-2">
                CORRELATION INDEX
              </div>
              {loading ? (
                <Skeleton className="w-24 h-8" />
              ) : topLag ? (
                <div className="flex items-end gap-2">
                  <div className="text-4xl font-headline font-bold text-primary">
                    {topLag.correlation.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-primary/60 mb-1">
                    {topLag.leadingSignal} → SCI · lag ~{topLag.lagDays}d
                  </div>
                </div>
              ) : (
                <div className="text-xs text-on-surface-variant">No strong lag detected.</div>
              )}
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <ScoreGauge score={score} loading={loading} riskLevel={riskLevel} />
          </div>

          <div className="text-xs text-on-surface-variant max-w-3xl leading-relaxed">
            {loading
              ? 'Loading explainability report…'
              : topLag
                ? topLag.description
                : 'SCI for this state is stable relative to leading signals over the last 24 months.'}
          </div>
        </div>
      </div>
    </section>
  );
}

function ScoreGauge({
  score,
  loading,
  riskLevel,
}: {
  score: number;
  loading: boolean;
  riskLevel?: 'stable' | 'moderate' | 'high' | 'critical';
}) {
  const circumference = 2 * Math.PI * 70;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, score)) / 100);
  const isRed = riskLevel === 'critical' || riskLevel === 'high';
  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-40 h-40 transform -rotate-90">
        <circle
          className="text-surface-container-highest"
          cx="80"
          cy="80"
          r="70"
          fill="transparent"
          stroke="currentColor"
          strokeWidth="10"
        />
        <circle
          className={isRed ? 'text-error' : 'text-primary-container'}
          cx="80"
          cy="80"
          r="70"
          fill="transparent"
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={loading ? circumference : dashOffset}
          strokeWidth="10"
          style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-headline font-bold text-primary">
          {loading ? '—' : Math.round(score)}
        </span>
        <span className="text-[10px] uppercase tracking-widest text-on-surface-variant">
          SCI Score
        </span>
      </div>
    </div>
  );
}

function DriverStrip({ drivers, loading }: { drivers: Driver[]; loading: boolean }) {
  return (
    <div className="col-span-12 lg:col-span-7 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-headline font-bold tracking-widest text-on-surface-variant uppercase">
          Driver composition
        </h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36" />)}
        {drivers.slice(0, 4).map((d) => (
          <DriverCard key={d.factor} driver={d} />
        ))}
      </div>
    </div>
  );
}

function DriverCard({ driver }: { driver: Driver }) {
  const intensity = driver.contribution;
  const tone =
    intensity >= 40 ? 'error' : intensity >= 25 ? 'tertiary' : intensity >= 12 ? 'primary' : 'secondary';
  const bg = {
    error: 'bg-error/5 text-error',
    tertiary: 'bg-tertiary/5 text-tertiary',
    primary: 'bg-primary/5 text-primary',
    secondary: 'bg-secondary/5 text-secondary',
  }[tone];
  const bar = {
    error: 'bg-error',
    tertiary: 'bg-tertiary',
    primary: 'bg-primary',
    secondary: 'bg-secondary',
  }[tone];
  const barBg = {
    error: 'bg-error/10',
    tertiary: 'bg-tertiary/10',
    primary: 'bg-primary/10',
    secondary: 'bg-secondary/10',
  }[tone];
  return (
    <div className="p-6 bg-surface-container-low rounded-xl border border-outline-variant/10">
      <div className="flex justify-between items-start mb-6">
        <div className={`p-2 rounded-lg ${bg}`}>
          <span className="material-symbols-outlined">
            {DRIVER_ICONS[driver.factor] ?? 'insights'}
          </span>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-on-surface-variant font-headline uppercase tracking-widest">
            Weight
          </div>
          <div className={`text-2xl font-headline font-bold ${
            tone === 'error'
              ? 'text-error'
              : tone === 'tertiary'
                ? 'text-tertiary'
                : 'text-primary'
          }`}>
            {driver.contribution.toFixed(1)}%
          </div>
        </div>
      </div>
      <h4 className="font-headline font-bold text-on-surface mb-1">{driver.label}</h4>
      <p className="text-xs text-on-surface-variant mb-4 leading-relaxed">
        Current value {driver.value.toFixed(2)} · direction {driver.direction}
      </p>
      <div className={`h-2 w-full ${barBg} rounded-full overflow-hidden`}>
        <div
          className={`h-full ${bar}`}
          style={{ width: `${Math.min(100, driver.contribution)}%` }}
        />
      </div>
    </div>
  );
}

function PropagationPanel({
  loading,
  insights,
  stateName,
}: {
  loading: boolean;
  insights: Array<{
    leadingSignal: string;
    target: string;
    lagDays: number;
    correlation: number;
    description: string;
  }>;
  stateName: string;
}) {
  return (
    <div className="col-span-12 lg:col-span-5 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-headline font-bold tracking-widest text-on-surface-variant uppercase">
          Leading-signal analysis
        </h3>
      </div>
      <div className="bg-surface-container-high rounded-xl p-8 space-y-6 relative overflow-hidden border border-outline-variant/10">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -mr-16 -mt-16"></div>
        <div className="relative z-10">
          <div className="text-[10px] text-primary font-headline font-bold tracking-widest uppercase mb-2">
            {stateName} · lead/lag structure
          </div>
          <p className="text-xs text-on-surface-variant max-w-sm">
            Which inputs best predict SCI for this state, and with how much
            lead-time? Correlations are computed on the last 24 monthly
            observations.
          </p>
        </div>
        <div className="space-y-6">
          {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
          {!loading && insights.length === 0 && (
            <p className="text-xs text-on-surface-variant">
              No statistically meaningful lag detected for this state.
            </p>
          )}
          {insights.map((lag) => {
            const strength = Math.abs(lag.correlation);
            const tone = strength > 0.6 ? 'error' : strength > 0.35 ? 'tertiary' : 'secondary';
            return (
              <div key={lag.leadingSignal} className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-on-surface uppercase tracking-tight">
                    {lag.leadingSignal} → SCI
                  </span>
                  <span
                    className={
                      tone === 'error'
                        ? 'text-error'
                        : tone === 'tertiary'
                          ? 'text-tertiary'
                          : 'text-secondary'
                    }
                  >
                    r = {lag.correlation.toFixed(2)}
                  </span>
                </div>
                <div className="h-2 w-full bg-surface-container-lowest rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      tone === 'error'
                        ? 'bg-error'
                        : tone === 'tertiary'
                          ? 'bg-tertiary'
                          : 'bg-secondary'
                    }`}
                    style={{ width: `${Math.min(100, strength * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-on-surface-variant italic">
                  <span>{lag.description.split('(')[0].trim()}</span>
                  <span>Lead: ~{lag.lagDays} days</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RawStreamsSection({
  loading,
  data,
}: {
  loading: boolean;
  data: {
    raw: {
      temperature: Array<{ date: string; value: number }>;
      electricity: Array<{ date: string; value: number }>;
      searchAnxiety: Array<{ date: string; value: number }>;
      unemployment: Array<{ date: string; value: number }>;
    };
  } | null;
}) {
  const streams: Array<{
    key: keyof NonNullable<typeof data>['raw'];
    label: string;
    unit: string;
    color: string;
  }> = [
    { key: 'temperature', label: 'Temperature anomaly', unit: '°C', color: '#ffb4ab' },
    { key: 'electricity', label: 'Electricity price', unit: '¢/kWh', color: '#fec931' },
    { key: 'searchAnxiety', label: 'Search anxiety', unit: 'pts', color: '#c3f5ff' },
    { key: 'unemployment', label: 'Unemployment', unit: '%', color: '#98d0da' },
  ];

  return (
    <section className="mt-8">
      <div className="bg-surface-container-low rounded-xl p-8 border border-outline-variant/10">
        <h3 className="text-sm font-headline font-bold tracking-widest text-on-surface-variant uppercase mb-6">
          Raw input streams (24 months)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {streams.map((s) => (
            <div key={s.key} className="bg-surface-container-lowest/40 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-on-surface font-medium">{s.label}</span>
                <span className="text-[10px] text-on-surface-variant">{s.unit}</span>
              </div>
              <div className="h-24">
                {loading || !data ? (
                  <Skeleton className="w-full h-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.raw[s.key]}>
                      <defs>
                        <linearGradient id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={s.color} stopOpacity={0.6} />
                          <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <Tooltip
                        contentStyle={{
                          background: '#1e2024',
                          border: '1px solid #3b494c',
                          borderRadius: 8,
                          color: '#e2e2e8',
                          fontSize: 11,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={s.color}
                        strokeWidth={2}
                        fill={`url(#grad-${s.key})`}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
