/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scenario Simulator: five sliders (temp, inflation, electricity,
 * unemployment acceleration, search anxiety) + state picker. Calls
 * /api/simulate and renders the delta, new drivers, and the
 * Python-generated natural-language explanation.
 */

import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSciStore } from '../store/sciStore';
import { useSimulation } from '../hooks/useSimulation';
import { useRegionDetail } from '../hooks/useRegionDetail';
import { StateSelect } from './common/StateSelect';
import { Skeleton } from './common/Skeleton';
import { ErrorPanel } from './common/ErrorPanel';
import { riskLevelLabel, scoreToRiskLevel } from '../lib/riskLevel';
import type { SimulatorInputs } from '../types/sci';

interface SliderSpec {
  key: keyof Omit<SimulatorInputs, 'stateCode'>;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  help: string;
}

const SLIDERS: SliderSpec[] = [
  {
    key: 'temperatureDelta',
    label: 'Temperature anomaly',
    min: -3,
    max: 5,
    step: 0.1,
    format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°C`,
    help: 'Shift the state’s monthly temperature anomaly baseline.',
  },
  {
    key: 'inflationRate',
    label: 'Inflation rate (YoY)',
    min: 0,
    max: 15,
    step: 0.1,
    format: (v) => `${v.toFixed(1)}%`,
    help: 'Override the state’s YoY CPI print for the simulated month.',
  },
  {
    key: 'electricityMultiplier',
    label: 'Electricity cost multiplier',
    min: 0.5,
    max: 2.5,
    step: 0.01,
    format: (v) => `×${v.toFixed(2)}`,
    help: 'Multiplier applied to the state’s monthly residential ¢/kWh.',
  },
  {
    key: 'unemploymentAccel',
    label: 'Unemployment acceleration',
    min: -2,
    max: 5,
    step: 0.1,
    format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`,
    help: 'Additive shock to the unemployment rate (percentage points).',
  },
  {
    key: 'searchMultiplier',
    label: 'Search anxiety multiplier',
    min: 0.5,
    max: 3,
    step: 0.05,
    format: (v) => `×${v.toFixed(2)}`,
    help: 'Scales the state’s composite Google Trends anxiety score.',
  },
];

export function ScenarioSimulator() {
  const [params, setParams] = useSearchParams();
  const urlState = params.get('state');

  const inputs = useSciStore((s) => s.simulatorInputs);
  const setInput = useSciStore((s) => s.setSimulatorInput);
  const resetInputs = useSciStore((s) => s.resetSimulatorInputs);
  const result = useSciStore((s) => s.simulationResult);

  useEffect(() => {
    if (urlState && urlState.toUpperCase() !== inputs.stateCode) {
      resetInputs(urlState.toUpperCase());
    }
  }, [urlState, inputs.stateCode, resetInputs]);

  const baseline = useRegionDetail(inputs.stateCode, 1);
  const simulation = useSimulation();

  const riskLevel = scoreToRiskLevel(result?.simulatedScore ?? baseline.data?.score ?? 0);

  const riskColor = useMemo(() => {
    switch (riskLevel) {
      case 'critical':
      case 'high':
        return 'text-error';
      case 'moderate':
        return 'text-tertiary';
      default:
        return 'text-secondary';
    }
  }, [riskLevel]);

  return (
    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar grid grid-cols-1 lg:grid-cols-12 gap-6 bg-surface-dim">
      <section className="lg:col-span-4 flex flex-col gap-6">
        <div className="bg-surface-container-low p-6 rounded-xl shadow-lg border border-outline-variant/10">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-headline font-bold text-primary-fixed-dim tracking-tight">
              Simulator inputs
            </h2>
            <span className="material-symbols-outlined text-on-surface-variant text-sm">tune</span>
          </div>
          <div className="space-y-8">
            <div>
              <label
                htmlFor="sim-state"
                className="block text-xs font-label text-on-surface-variant uppercase tracking-widest mb-3"
              >
                Target state
              </label>
              <StateSelect
                id="sim-state"
                value={inputs.stateCode}
                onChange={(code) => {
                  resetInputs(code);
                  setParams({ state: code });
                }}
              />
            </div>
            <div className="space-y-6">
              {SLIDERS.map((s) => {
                const v = inputs[s.key];
                return (
                  <div key={s.key} className="space-y-2">
                    <div className="flex justify-between items-end">
                      <label htmlFor={`slider-${s.key}`} className="text-sm font-medium text-on-surface">
                        {s.label}
                      </label>
                      <span className="text-xs font-headline text-primary-container tabular-nums">
                        {s.format(v)}
                      </span>
                    </div>
                    <input
                      id={`slider-${s.key}`}
                      className="w-full custom-range"
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={v}
                      onChange={(e) => setInput(s.key, Number(e.target.value))}
                    />
                    <p className="text-[10px] text-on-surface-variant">{s.help}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={simulation.isPending}
                onClick={() => simulation.mutate(inputs)}
                className="w-full bg-primary-container text-on-primary-container py-4 rounded-xl font-headline font-bold text-lg hover:shadow-[0_0_25px_rgba(0,229,255,0.3)] transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-60"
              >
                <span className={`material-symbols-outlined ${simulation.isPending ? 'animate-spin' : ''}`}>
                  {simulation.isPending ? 'progress_activity' : 'refresh'}
                </span>
                {simulation.isPending ? 'Simulating…' : 'Run simulation'}
              </button>
              <button
                type="button"
                onClick={() => resetInputs(inputs.stateCode)}
                className="w-full bg-surface-container text-on-surface-variant py-2.5 rounded-xl text-xs font-medium hover:bg-surface-container-high transition-colors"
              >
                Reset inputs
              </button>
            </div>
            {simulation.isError && (
              <ErrorPanel message={(simulation.error as Error).message} />
            )}
          </div>
        </div>

        <div className="bg-surface-container-low p-6 rounded-xl border border-outline-variant/10 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 bg-gradient-to-br from-primary to-transparent pointer-events-none"></div>
          <h3 className="text-xs font-label text-on-surface-variant uppercase tracking-widest mb-4">
            Current baseline
          </h3>
          {baseline.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : baseline.data ? (
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-surface-container-high border border-outline-variant/20">
                <span className="material-symbols-outlined text-secondary">history</span>
              </div>
              <div>
                <p className="text-sm font-medium text-on-surface">
                  {baseline.data.state} · SCI {baseline.data.score.toFixed(1)}
                </p>
                <p className="text-xs text-on-surface-variant">
                  Current risk: {riskLevelLabel(baseline.data.riskLevel)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-on-surface-variant">Select a state to load baseline.</p>
          )}
        </div>
      </section>

      <section className="lg:col-span-8 flex flex-col gap-6">
        <div className="bg-surface-container-low p-8 rounded-xl shadow-lg border border-outline-variant/10 min-h-[400px] flex flex-col">
          <div className="flex justify-between items-start mb-12">
            <div>
              <h2 className="text-xl font-headline font-bold text-on-surface tracking-tight mb-1">
                Simulated SCI score
              </h2>
              <p className="text-sm text-on-surface-variant">
                Counterfactual projection for {baseline.data?.state ?? inputs.stateCode}.
              </p>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-xs font-label text-on-surface-variant uppercase tracking-widest mb-1">
                Status
              </span>
              <div
                className={`flex items-center gap-2 px-3 py-1 rounded-full border ${
                  riskLevel === 'critical' || riskLevel === 'high'
                    ? 'bg-error/10 border-error/20'
                    : riskLevel === 'moderate'
                      ? 'bg-tertiary/10 border-tertiary/20'
                      : 'bg-secondary/10 border-secondary/20'
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    riskLevel === 'critical' || riskLevel === 'high'
                      ? 'bg-error'
                      : riskLevel === 'moderate'
                        ? 'bg-tertiary'
                        : 'bg-secondary'
                  }`}
                ></div>
                <span className={`text-xs font-bold uppercase tracking-tighter ${riskColor}`}>
                  {riskLevelLabel(riskLevel)}
                </span>
              </div>
            </div>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center relative">
            <div className="text-center relative z-10">
              <p className="text-9xl font-headline font-bold text-primary-container leading-none tabular-nums tracking-tighter">
                {result ? result.simulatedScore.toFixed(1) : baseline.data?.score.toFixed(1) ?? '—'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                {result && (
                  <div className={`flex items-center gap-1 ${result.delta >= 0 ? 'text-error' : 'text-secondary'}`}>
                    <span className="material-symbols-outlined text-lg">
                      {result.delta >= 0 ? 'trending_up' : 'trending_down'}
                    </span>
                    <span className="text-2xl font-headline font-bold">
                      {result.delta >= 0 ? '+' : ''}
                      {result.delta.toFixed(1)}
                    </span>
                  </div>
                )}
                <span className="text-on-surface-variant text-lg">
                  {result ? 'vs. baseline' : 'baseline (run to simulate)'}
                </span>
              </div>
            </div>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
              <div className="w-[300px] h-[300px] bg-primary-container/10 blur-[100px] rounded-full"></div>
            </div>
            <SimulationComparison
              baseline={baseline.data?.score}
              simulated={result?.simulatedScore}
            />
          </div>
        </div>

        <div className="bg-surface-container-low p-6 rounded-xl border border-outline-variant/10 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-6">
              <span className="material-symbols-outlined text-primary-container">psychology</span>
              <h3 className="text-xs font-label text-on-surface-variant uppercase tracking-widest">
                Intelligence summary
              </h3>
            </div>
            {result ? (
              <p className="text-on-surface text-lg font-light leading-relaxed">
                {result.explanationText}
              </p>
            ) : (
              <p className="text-on-surface-variant text-sm">
                Adjust the sliders and press Run simulation to get a natural-language rationale
                and an updated driver ranking for this state.
              </p>
            )}
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-label text-on-surface-variant uppercase tracking-widest mb-2">
              <span>Post-simulation drivers</span>
              <span>Weight</span>
            </div>
            {(result?.newDrivers ?? baseline.data?.keyDrivers ?? []).slice(0, 5).map((d) => (
              <div key={d.factor} className="group">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-on-surface">{d.label}</span>
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {d.contribution.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-surface-container-lowest rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      d.contribution >= 35
                        ? 'bg-error'
                        : d.contribution >= 20
                          ? 'bg-tertiary-container'
                          : 'bg-secondary'
                    }`}
                    style={{ width: `${Math.min(100, d.contribution)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function SimulationComparison({
  baseline,
  simulated,
}: {
  baseline: number | undefined;
  simulated: number | undefined;
}) {
  if (baseline == null) return null;
  const bars = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const v = simulated != null ? baseline + (simulated - baseline) * t : baseline;
    return { v, isSim: i === 6 && simulated != null };
  });
  const max = Math.max(100, ...bars.map((b) => b.v));
  return (
    <div className="w-full mt-12 grid grid-cols-7 gap-1 h-32 items-end px-4">
      {bars.map((b, i) => (
        <div
          key={i}
          className={`rounded-t-sm ${
            b.isSim
              ? 'bg-error shadow-[0_0_15px_rgba(255,180,171,0.45)]'
              : i === 0
                ? 'bg-primary-container/80'
                : 'bg-surface-container-highest'
          }`}
          style={{ height: `${Math.max(8, (b.v / max) * 100)}%` }}
          title={`${b.v.toFixed(1)}`}
        />
      ))}
    </div>
  );
}
