/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Historical Analysis page (/history).
 *
 * - Left rail: state picker + comparison chips (max 4).
 * - Hero chart: overlayed SCI time-series (Recharts) for the selected
 *   state plus any comparison states.
 * - Correlation matrix computed client-side over the 24-month history.
 * - Play button scrubs a timeline marker for month-by-month playback.
 * - CSV export button downloads the currently-rendered series.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { useSciStore } from '../store/sciStore';
import { useHistory } from '../hooks/useHistory';
import { useRawData } from '../hooks/useRawData';
import { StateSelect } from './common/StateSelect';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { formatMonth } from '../lib/riskLevel';
import { stateByCode, US_STATES } from '../lib/usStates';
import type { HistoryResponse } from '../types/sci';

const COMPARE_COLORS = ['#00e5ff', '#fec931', '#98d0da', '#ffb4ab'];

export function TrendsAnalysis() {
  const [params, setParams] = useSearchParams();
  const primaryState = (params.get('state') ?? 'CA').toUpperCase();

  const comparisonStates = useSciStore((s) => s.comparisonStates);
  const toggleComparisonState = useSciStore((s) => s.toggleComparisonState);
  const clearComparisonStates = useSciStore((s) => s.clearComparisonStates);

  const allStates = useMemo(
    () => [primaryState, ...comparisonStates.filter((c) => c !== primaryState)].slice(0, 4),
    [primaryState, comparisonStates],
  );

  const histories = useQueries({
    queries: allStates.map((code) => ({
      queryKey: ['sci', 'history', code],
      queryFn: () => api.history(code),
      staleTime: 5 * 60_000,
    })),
  });

  const primaryHistory = useHistory(primaryState);
  const rawPrimary = useRawData(primaryState);

  const merged = useMemo(() => {
    // Assume all histories share the same month index; use the first.
    const base = histories[0]?.data as HistoryResponse | undefined;
    if (!base) return [];
    return base.history.map((row, i) => {
      const point: Record<string, string | number> = { month: row.month, label: formatMonth(row.month) };
      histories.forEach((h, idx) => {
        const code = allStates[idx];
        const data = h.data as HistoryResponse | undefined;
        if (data && data.history[i]) point[code] = data.history[i].score;
      });
      return point;
    });
  }, [histories, allStates]);

  const [playIndex, setPlayIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const playTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) {
      if (playTimer.current) {
        window.clearInterval(playTimer.current);
        playTimer.current = null;
      }
      return;
    }
    if (!merged.length) return;
    setPlayIndex(0);
    playTimer.current = window.setInterval(() => {
      setPlayIndex((prev) => {
        if (prev == null) return 0;
        if (prev >= merged.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 380);
    return () => {
      if (playTimer.current) {
        window.clearInterval(playTimer.current);
        playTimer.current = null;
      }
    };
  }, [playing, merged.length]);

  const activeLabel = playIndex != null && merged[playIndex] ? merged[playIndex].label : null;

  // Correlation matrix: SCI / temperature / electricity / inflation / search / unemp.
  const corrMatrix = useMemo(() => {
    if (!rawPrimary.data || !primaryHistory.data) return null;
    const sci = primaryHistory.data.history.map((h) => h.score);
    const streams: Array<[string, number[]]> = [
      ['SCI', sci],
      ['Temp', rawPrimary.data.raw.temperature.map((p) => p.value)],
      ['Energy', rawPrimary.data.raw.electricity.map((p) => p.value)],
      ['Inflation', rawPrimary.data.raw.inflation.map((p) => p.value)],
      ['SearchAnx', rawPrimary.data.raw.searchAnxiety.map((p) => p.value)],
      ['Unemp', rawPrimary.data.raw.unemployment.map((p) => p.value)],
    ];
    const n = Math.min(...streams.map(([, arr]) => arr.length));
    const trimmed = streams.map(([k, arr]) => [k, arr.slice(-n)] as [string, number[]]);
    const pearson = (a: number[], b: number[]): number => {
      const ma = a.reduce((s, v) => s + v, 0) / a.length;
      const mb = b.reduce((s, v) => s + v, 0) / b.length;
      let num = 0;
      let da = 0;
      let db = 0;
      for (let i = 0; i < a.length; i++) {
        const va = a[i] - ma;
        const vb = b[i] - mb;
        num += va * vb;
        da += va * va;
        db += vb * vb;
      }
      const denom = Math.sqrt(da * db);
      return denom === 0 ? 0 : num / denom;
    };
    return trimmed.map(([rk, ra]) =>
      trimmed.map(([ck, ca]) => ({
        row: rk,
        col: ck,
        r: pearson(ra, ca),
      })),
    );
  }, [rawPrimary.data, primaryHistory.data]);

  const onExport = () => {
    if (!merged.length) return;
    const keys = Object.keys(merged[0]).filter((k) => k !== 'label');
    const header = keys.join(',');
    const rows = merged.map((r) => keys.map((k) => r[k] ?? '').join(','));
    const blob = new Blob([`${header}\n${rows.join('\n')}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sci_history_${allStates.join('-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loading = histories.some((h) => h.isLoading);
  const anyError = histories.find((h) => h.isError);

  return (
    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-surface-dim">
      <div className="flex justify-between items-end mb-10 flex-wrap gap-6">
        <div>
          <nav className="flex items-center gap-2 text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
            <span>Archive</span>
            <span className="material-symbols-outlined text-xs">chevron_right</span>
            <span>Intelligence</span>
            <span className="material-symbols-outlined text-xs">chevron_right</span>
            <span className="text-primary">Historical analysis</span>
          </nav>
          <h2 className="text-4xl font-headline font-bold text-on-background tracking-tight">
            Historical SCI &amp; <span className="text-primary-container">macro correlations</span>
          </h2>
          <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
            Compare any US state against up to three others over the last 24 months.
            Play the timeline to animate month-by-month movement, or export the
            current series as CSV.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="min-w-[240px]">
            <StateSelect
              value={primaryState}
              onChange={(code) => setParams({ state: code })}
            />
          </div>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="bg-surface-container-low px-4 py-2 rounded-lg text-on-surface-variant hover:text-primary-container transition-colors flex items-center gap-2 text-sm"
          >
            <span className="material-symbols-outlined">
              {playing ? 'pause_circle' : 'play_circle'}
            </span>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onExport}
            className="bg-surface-container-low p-2.5 rounded-lg text-on-surface-variant hover:text-primary-container transition-colors"
            title="Export current series as CSV"
          >
            <span className="material-symbols-outlined">ios_share</span>
          </button>
        </div>
      </div>

      {anyError && (
        <ErrorPanel message={(anyError.error as Error).message} />
      )}

      <section className="bg-surface-container-low/70 backdrop-blur-md rounded-xl p-8 mb-8 relative overflow-hidden border border-outline-variant/10 shadow-xl">
        <div className="flex justify-between items-start mb-8 flex-wrap gap-4">
          <div>
            <h3 className="text-lg font-headline font-semibold text-on-surface mb-1">
              Index divergence analysis
            </h3>
            <p className="text-sm text-on-surface-variant">
              24-month SCI trajectories for the selected cohort.
            </p>
          </div>
          <CompareChipRow
            activeState={primaryState}
            comparison={comparisonStates}
            onToggle={(code) => toggleComparisonState(code)}
            onClear={() => clearComparisonStates()}
          />
        </div>

        <div className="h-80 w-full">
          {loading ? (
            <Skeleton className="w-full h-full" />
          ) : merged.length === 0 ? (
            <div className="text-xs text-on-surface-variant">No history yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={merged}>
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
                <Legend
                  wrapperStyle={{ fontSize: 11, color: '#bac9cc', paddingTop: 12 }}
                />
                {allStates.map((code, idx) => (
                  <Line
                    key={code}
                    type="monotone"
                    dataKey={code}
                    name={`${stateByCode(code)?.name ?? code}`}
                    stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                    strokeWidth={idx === 0 ? 3 : 2}
                    dot={false}
                    strokeOpacity={idx === 0 ? 1 : 0.75}
                  />
                ))}
                {activeLabel && (
                  <ReferenceLine
                    x={activeLabel}
                    stroke="#00e5ff"
                    strokeDasharray="4 4"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="grid grid-cols-12 gap-8 mb-8">
        <div className="col-span-12 xl:col-span-12 bg-surface-container-low/70 backdrop-blur-md rounded-xl p-8 border border-outline-variant/10 shadow-xl">
          <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-headline font-semibold text-on-surface mb-1">
                Cross-factor correlation matrix
              </h3>
              <p className="text-sm text-on-surface-variant">
                {stateByCode(primaryState)?.name ?? primaryState} · Pearson r computed over 24 months.
              </p>
            </div>
            <div className="flex gap-2 text-[10px] font-bold text-on-surface-variant uppercase items-center">
              <span>Inverse</span>
              <div className="w-32 h-3 rounded-full bg-gradient-to-r from-secondary-container via-surface-container-high to-primary-container"></div>
              <span>Direct</span>
            </div>
          </div>
          {corrMatrix ? (
            <CorrelationMatrix matrix={corrMatrix} />
          ) : (
            <Skeleton className="w-full h-64" />
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <div className="bg-surface-container-low/70 backdrop-blur-md rounded-xl p-8 h-96 relative flex flex-col border border-outline-variant/10 shadow-xl">
          <div className="mb-6">
            <h3 className="text-lg font-headline font-semibold text-on-surface mb-1">
              Cohort ranking
            </h3>
            <p className="text-sm text-on-surface-variant">
              Current SCI vs. start of the window for every state in the cohort.
            </p>
          </div>
          <CohortRanking merged={merged} codes={allStates} />
        </div>

        <div className="bg-surface-container-low/70 backdrop-blur-md rounded-xl p-8 h-96 flex flex-col border border-outline-variant/10 shadow-xl">
          <div className="mb-6">
            <h3 className="text-lg font-headline font-semibold text-on-surface mb-1">
              Timeline scrubber
            </h3>
            <p className="text-sm text-on-surface-variant">
              Jump to any month to read the cohort snapshot.
            </p>
          </div>
          <TimelineScrubber
            merged={merged}
            index={playIndex}
            onChange={(i) => setPlayIndex(i)}
            codes={allStates}
          />
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------

function CompareChipRow({
  activeState,
  comparison,
  onToggle,
  onClear,
}: {
  activeState: string;
  comparison: string[];
  onToggle: (code: string) => void;
  onClear: () => void;
}) {
  const [picker, setPicker] = useState(false);
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span
        className="px-3 py-1 rounded-full text-[11px] font-semibold bg-primary-container text-on-primary-container"
      >
        {stateByCode(activeState)?.name ?? activeState}
      </span>
      {comparison.map((c, i) => (
        <button
          key={c}
          type="button"
          onClick={() => onToggle(c)}
          className="px-3 py-1 rounded-full text-[11px] font-semibold border flex items-center gap-1"
          style={{
            color: COMPARE_COLORS[(i + 1) % COMPARE_COLORS.length],
            borderColor: `${COMPARE_COLORS[(i + 1) % COMPARE_COLORS.length]}40`,
          }}
        >
          {stateByCode(c)?.name ?? c}
          <span className="material-symbols-outlined text-xs">close</span>
        </button>
      ))}
      <div className="relative">
        <button
          type="button"
          disabled={comparison.length >= 3}
          onClick={() => setPicker((p) => !p)}
          className="px-3 py-1 rounded-full text-[11px] font-medium text-on-surface-variant border border-outline-variant/30 hover:text-primary-container hover:border-primary-container/50 transition-colors disabled:opacity-40"
        >
          + Compare
        </button>
        {picker && (
          <div className="absolute right-0 top-8 z-20 w-64 max-h-64 overflow-y-auto custom-scrollbar bg-surface-container-high border border-outline-variant/20 rounded-lg shadow-xl p-2">
            {US_STATES.filter((s) => s.code !== activeState && !comparison.includes(s.code)).map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => {
                  onToggle(s.code);
                  setPicker(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs hover:bg-surface-container-highest rounded"
              >
                {s.name} ({s.code})
              </button>
            ))}
          </div>
        )}
      </div>
      {comparison.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="text-[10px] text-on-surface-variant underline ml-2"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

function CorrelationMatrix({
  matrix,
}: {
  matrix: Array<Array<{ row: string; col: string; r: number }>>;
}) {
  const labels = matrix.map((row) => row[0].row);
  return (
    <div className="overflow-x-auto">
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `auto repeat(${labels.length}, minmax(80px, 1fr))` }}
      >
        <div />
        {labels.map((l) => (
          <div
            key={l}
            className="h-12 flex items-center justify-center text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-center"
          >
            {l}
          </div>
        ))}
        {matrix.map((row, r) => (
          <Row key={labels[r]} label={labels[r]} cells={row} />
        ))}
      </div>
    </div>
  );
}

function Row({ label, cells }: { label: string; cells: Array<{ r: number }> }) {
  return (
    <>
      <div className="h-16 flex items-center pr-4 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-right justify-end">
        {label}
      </div>
      {cells.map((c, i) => {
        const absR = Math.abs(c.r);
        const positive = c.r >= 0;
        const bgOpacity = 0.12 + absR * 0.8;
        const bg = positive
          ? `rgba(0, 229, 255, ${bgOpacity})`
          : `rgba(152, 208, 218, ${bgOpacity})`;
        return (
          <div
            key={i}
            className="h-16 flex items-center justify-center font-headline text-[13px] rounded"
            style={{ backgroundColor: bg, color: positive ? '#e2e2e8' : '#0c0e12' }}
            title={`r = ${c.r.toFixed(3)}`}
          >
            {c.r.toFixed(2)}
          </div>
        );
      })}
    </>
  );
}

function CohortRanking({
  merged,
  codes,
}: {
  merged: Array<Record<string, string | number>>;
  codes: string[];
}) {
  if (!merged.length) return <Skeleton className="w-full h-full" />;
  const first = merged[0];
  const last = merged[merged.length - 1];
  const rows = codes
    .map((c, i) => {
      const start = Number(first[c] ?? 0);
      const end = Number(last[c] ?? 0);
      return {
        code: c,
        name: stateByCode(c)?.name ?? c,
        start,
        end,
        delta: end - start,
        color: COMPARE_COLORS[i % COMPARE_COLORS.length],
      };
    })
    .sort((a, b) => b.end - a.end);

  const maxEnd = Math.max(100, ...rows.map((r) => r.end));
  return (
    <div className="flex-1 space-y-3">
      {rows.map((r) => (
        <div key={r.code} className="text-xs">
          <div className="flex justify-between items-center mb-1">
            <span className="font-medium text-on-surface" style={{ color: r.color }}>
              {r.name}
            </span>
            <span className="tabular-nums text-on-surface-variant">
              {r.end.toFixed(1)} ({r.delta >= 0 ? '+' : ''}
              {r.delta.toFixed(1)})
            </span>
          </div>
          <div className="h-2 w-full bg-surface-container-lowest rounded-full overflow-hidden">
            <div
              className="h-full transition-all"
              style={{
                width: `${(r.end / maxEnd) * 100}%`,
                backgroundColor: r.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function TimelineScrubber({
  merged,
  index,
  onChange,
  codes,
}: {
  merged: Array<Record<string, string | number>>;
  index: number | null;
  onChange: (i: number) => void;
  codes: string[];
}) {
  if (!merged.length) return <Skeleton className="w-full h-full" />;
  const safeIdx = index == null ? merged.length - 1 : Math.min(merged.length - 1, Math.max(0, index));
  const current = merged[safeIdx];
  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-1 bg-surface-container-lowest/40 rounded-lg p-4">
        <div className="text-[10px] text-on-surface-variant uppercase mb-2">Cohort @ {current.label}</div>
        <div className="space-y-2">
          {codes.map((c, i) => (
            <div
              key={c}
              className="flex justify-between items-center text-xs"
              style={{ color: COMPARE_COLORS[i % COMPARE_COLORS.length] }}
            >
              <span>{stateByCode(c)?.name ?? c}</span>
              <span className="tabular-nums">
                {Number(current[c] ?? 0).toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={merged.length - 1}
        value={safeIdx}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full custom-range mt-4"
      />
      <div className="flex justify-between text-[10px] text-on-surface-variant font-bold uppercase tracking-widest px-1 mt-2">
        <span>{merged[0].label}</span>
        <span>{merged[Math.floor(merged.length / 2)]?.label}</span>
        <span>{merged[merged.length - 1].label}</span>
      </div>
    </div>
  );
}
