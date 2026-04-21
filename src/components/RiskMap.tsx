/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Full-screen US choropleth with a live drill-down panel. Feature
 * toggles control which SCI input drives the colour fill (SCI /
 * TEPI / IAM / EnergyCPI / SAS) so the map stays useful beyond the
 * default composite score.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSCIData } from '../hooks/useSCIData';
import { useRegionDetail } from '../hooks/useRegionDetail';
import { useSciStore } from '../store/sciStore';
import { ChoroplethMap } from './common/ChoroplethMap';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { choroplethColor, formatMonth, riskLevelLabel } from '../lib/riskLevel';
import type { Driver, DriverFactor } from '../types/sci';

type Layer = 'SCI' | 'TEPI' | 'SAS' | 'UA' | 'IAM' | 'EnergyCPI';

const LAYERS: Array<{ id: Layer; icon: string; label: string }> = [
  { id: 'SCI', icon: 'public', label: 'Composite SCI' },
  { id: 'TEPI', icon: 'eco', label: 'Thermal Pressure' },
  { id: 'IAM', icon: 'payments', label: 'Inflation x Anxiety' },
  { id: 'EnergyCPI', icon: 'bolt', label: 'Energy CPI' },
  { id: 'SAS', icon: 'groups', label: 'Search Anxiety' },
];

export function RiskMap() {
  const sciAll = useSCIData();
  const selectedStateCode = useSciStore((s) => s.selectedStateCode);
  const setSelectedState = useSciStore((s) => s.setSelectedState);
  const [layer, setLayer] = useState<Layer>('SCI');
  const [hovered, setHovered] = useState<string | null>(null);
  const navigate = useNavigate();

  // Default selection = highest-risk state on first load.
  const activeCode = selectedStateCode ?? sciAll.data?.summary.highestRisk?.stateCode ?? null;
  const region = useRegionDetail(activeCode, 12);

  const scoreMap = useMemo(() => {
    if (!sciAll.data) return {};
    const map: Record<string, number> = {};
    for (const s of sciAll.data.states) {
      if (layer === 'SCI') {
        map[s.stateCode] = s.score;
      } else {
        const d = s.keyDrivers.find((k) => k.factor === (layer as DriverFactor));
        map[s.stateCode] = d ? d.contribution : 0;
      }
    }
    return map;
  }, [sciAll.data, layer]);

  if (sciAll.isError) {
    return (
      <section className="flex-1 p-8">
        <ErrorPanel
          message={(sciAll.error as Error).message}
          onRetry={() => sciAll.refetch()}
        />
      </section>
    );
  }

  const hoveredScore =
    hovered && sciAll.data
      ? sciAll.data.states.find((s) => s.stateCode === hovered)
      : null;

  return (
    <section className="flex-1 relative overflow-hidden bg-surface-container-lowest h-full w-full">
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,#0f1319_0%,#050608_80%)]">
        {sciAll.isLoading ? (
          <div className="w-full h-full flex items-center justify-center">
            <Skeleton className="w-[70%] h-[70%]" />
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center px-8">
            <ChoroplethMap
              scores={scoreMap}
              selectedState={activeCode}
              onStateClick={(code) => setSelectedState(code)}
              onStateHover={setHovered}
              height="90%"
            />
          </div>
        )}
      </div>

      <div className="absolute top-6 left-6 z-10 flex flex-col gap-4">
        <div className="bg-surface-container-low/80 backdrop-blur-md p-4 rounded-xl border border-outline-variant/10 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-headline font-bold text-xs uppercase tracking-widest text-primary">
              US Snapshot
            </h3>
            <span className="flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
          </div>
          <div className="flex gap-6">
            <div>
              <div className="text-[10px] text-on-surface-variant font-medium uppercase mb-1">
                Avg SCI
              </div>
              <div className="text-2xl font-headline font-bold text-on-surface">
                {sciAll.data?.summary.nationalAverage?.toFixed(1) ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-on-surface-variant font-medium uppercase mb-1">
                Red zone
              </div>
              <div className="text-2xl font-headline font-bold text-error">
                {sciAll.data?.summary.redZoneCount ?? '—'}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-low/80 backdrop-blur-md p-2 rounded-xl border border-outline-variant/10 flex flex-col gap-1">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLayer(l.id)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                layer === l.id
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              <span
                className="material-symbols-outlined text-sm"
                style={layer === l.id ? { fontVariationSettings: "'FILL' 1" } : {}}
              >
                {l.icon}
              </span>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {hoveredScore && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10 bg-surface-container-low/85 backdrop-blur-md px-4 py-2 rounded-full border border-outline-variant/10 text-xs flex items-center gap-3">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: choroplethColor(hoveredScore.score) }}
          />
          <span className="font-semibold">{hoveredScore.state}</span>
          <span className="text-on-surface-variant">SCI {hoveredScore.score.toFixed(1)}</span>
          <span
            className={
              hoveredScore.trendDelta >= 0 ? 'text-error' : 'text-secondary'
            }
          >
            Δ {hoveredScore.trendDelta >= 0 ? '+' : ''}
            {hoveredScore.trendDelta.toFixed(1)}
          </span>
        </div>
      )}

      <aside className="absolute top-0 right-0 h-full w-[400px] bg-surface-container-low/90 backdrop-blur-2xl border-l border-outline-variant/10 z-20 shadow-[-40px_0_60px_-10px_rgba(0,0,0,0.5)] flex flex-col">
        <div className="p-8 flex-1 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between mb-8">
            <div>
              <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em]">
                Selected state
              </span>
              <h2 className="text-3xl font-headline font-bold text-on-surface mt-1">
                {region.data?.state ?? (region.isLoading ? 'Loading…' : 'Select a state')}
              </h2>
              {region.data && (
                <span className="text-[10px] text-on-surface-variant mt-1 inline-block">
                  {formatMonth(region.data.lastUpdated)}
                </span>
              )}
            </div>
            {region.data && (
              <div
                className={`px-3 py-1.5 rounded-lg border ${
                  region.data.riskLevel === 'critical' || region.data.riskLevel === 'high'
                    ? 'bg-error/10 border-error/20 text-error'
                    : region.data.riskLevel === 'moderate'
                      ? 'bg-tertiary/10 border-tertiary/20 text-tertiary'
                      : 'bg-secondary/10 border-secondary/20 text-secondary'
                }`}
              >
                <span className="font-headline font-bold">
                  {riskLevelLabel(region.data.riskLevel)}
                </span>
              </div>
            )}
          </div>

          <div className="mb-8">
            <div className="flex items-baseline justify-between mb-4">
              <span className="text-xs text-on-surface-variant">Aggregate instability</span>
              <span className="text-2xl font-headline font-bold text-on-surface">
                {region.data ? region.data.score.toFixed(1) : '—'}
              </span>
            </div>
            <MiniSparkline
              loading={region.isLoading}
              values={region.data?.history.map((h) => h.score) ?? []}
            />
          </div>

          <div className="mb-8">
            <h3 className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-4">
              Driver breakdown
            </h3>
            {region.isLoading && <Skeleton className="h-40" />}
            {region.data && (
              <div className="flex flex-col gap-3">
                {region.data.keyDrivers.map((d) => (
                  <DriverRow key={d.factor} driver={d} />
                ))}
              </div>
            )}
          </div>

          {region.data && region.data.events.length > 0 && (
            <div className="flex-1">
              <h3 className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-4">
                Notable events
              </h3>
              <div className="space-y-3">
                {region.data.events.map((e) => (
                  <div
                    key={e.date + e.label}
                    className={`p-3 rounded-lg bg-surface-container-lowest/50 border-l-2 ${
                      e.category === 'climate'
                        ? 'border-error'
                        : e.category === 'economic'
                          ? 'border-tertiary'
                          : 'border-primary'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          e.category === 'climate'
                            ? 'text-error'
                            : e.category === 'economic'
                              ? 'text-tertiary'
                              : 'text-primary'
                        }`}
                      >
                        {e.category}
                      </span>
                      <span className="text-[10px] text-on-surface-variant">
                        {formatMonth(e.date)}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface leading-relaxed">{e.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-6 mt-auto border-t border-outline-variant/10">
          <button
            type="button"
            disabled={!activeCode}
            onClick={() => activeCode && navigate(`/region/${activeCode}`)}
            className="w-full bg-primary-container text-on-primary-container py-3 rounded-xl font-headline font-bold flex items-center justify-center gap-2 hover:shadow-[0_0_20px_rgba(0,229,255,0.3)] transition-all disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-lg">assessment</span>
            Open deep-dive report
          </button>
        </div>
      </aside>

      <div className="absolute bottom-6 left-6 z-10 bg-surface-container-low/80 backdrop-blur-md p-4 rounded-xl border border-outline-variant/10">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-error shadow-[0_0_8px_rgba(255,180,171,0.5)]"></div>
            <span className="text-[10px] font-medium text-on-surface-variant">
              Critical / High (≥ 60)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-tertiary shadow-[0_0_8px_rgba(255,234,192,0.5)]"></div>
            <span className="text-[10px] font-medium text-on-surface-variant">
              Moderate (30-59)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-secondary shadow-[0_0_8px_rgba(152,208,218,0.5)]"></div>
            <span className="text-[10px] font-medium text-on-surface-variant">Stable (&lt; 30)</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function MiniSparkline({ loading, values }: { loading: boolean; values: number[] }) {
  if (loading) return <Skeleton className="h-32 w-full" />;
  if (values.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-[10px] text-on-surface-variant">
        No history yet.
      </div>
    );
  }
  const max = Math.max(...values, 100);
  return (
    <div className="h-32 w-full flex items-end gap-1.5 px-1">
      {values.map((v, i) => {
        const h = Math.max(6, Math.round((v / max) * 100));
        const isPeak = v === Math.max(...values);
        return (
          <div
            key={i}
            className={`w-full rounded-t-sm ${
              isPeak
                ? 'bg-error'
                : v >= 60
                  ? 'bg-error/60'
                  : v >= 30
                    ? 'bg-tertiary/60'
                    : 'bg-surface-container-highest'
            }`}
            style={{ height: `${h}%` }}
            title={`SCI ${v.toFixed(1)}`}
          />
        );
      })}
    </div>
  );
}

function DriverRow({ driver }: { driver: Driver }) {
  const level =
    driver.contribution >= 40 ? 'critical' : driver.contribution >= 20 ? 'warning' : 'stable';
  const palette = {
    critical: {
      dot: 'bg-error',
      chip: 'text-on-error-container bg-error',
      label: 'Critical',
    },
    warning: {
      dot: 'bg-tertiary',
      chip: 'text-on-tertiary-container bg-tertiary-container',
      label: 'Warning',
    },
    stable: {
      dot: 'bg-secondary',
      chip: 'text-on-secondary-container bg-secondary-container',
      label: 'Stable',
    },
  }[level];
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-1.5 h-1.5 rounded-full ${palette.dot}`}></div>
        <span className="text-sm text-on-surface">{driver.label}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-on-surface-variant tabular-nums">
          {driver.contribution.toFixed(1)}%
        </span>
        <span
          className={`text-[10px] font-headline font-medium ${palette.chip} px-2 py-0.5 rounded`}
        >
          {palette.label}
        </span>
      </div>
    </div>
  );
}
