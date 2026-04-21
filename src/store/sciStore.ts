/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Zustand store for cross-page SCI UI state (selected state, month,
 * simulator inputs, comparison picks). Server data (scores, details)
 * lives in React Query, NOT here.
 */

import { create } from 'zustand';
import type { SimulatorInputs, SimulationResult } from '../types/sci';
import { currentMonthKey } from '../lib/riskLevel';

interface SciStore {
  selectedStateCode: string | null;
  selectedMonth: string;
  simulatorInputs: SimulatorInputs;
  simulationResult: SimulationResult | null;
  comparisonStates: string[];

  setSelectedState: (code: string | null) => void;
  setSelectedMonth: (month: string) => void;
  setSimulatorInput: <K extends keyof SimulatorInputs>(
    key: K,
    value: SimulatorInputs[K],
  ) => void;
  resetSimulatorInputs: (stateCode?: string) => void;
  setSimulationResult: (result: SimulationResult | null) => void;
  toggleComparisonState: (code: string) => void;
  clearComparisonStates: () => void;
}

const defaultSimulatorInputs = (stateCode = 'CA'): SimulatorInputs => ({
  stateCode,
  temperatureDelta: 0,
  inflationRate: 3.2,
  electricityMultiplier: 1,
  unemploymentAccel: 0,
  searchMultiplier: 1,
});

export const useSciStore = create<SciStore>((set) => ({
  selectedStateCode: null,
  selectedMonth: currentMonthKey(),
  simulatorInputs: defaultSimulatorInputs(),
  simulationResult: null,
  comparisonStates: [],

  setSelectedState: (code) => set({ selectedStateCode: code }),
  setSelectedMonth: (month) => set({ selectedMonth: month }),
  setSimulatorInput: (key, value) =>
    set((s) => ({ simulatorInputs: { ...s.simulatorInputs, [key]: value } })),
  resetSimulatorInputs: (stateCode) =>
    set((s) => ({
      simulatorInputs: defaultSimulatorInputs(
        stateCode ?? s.simulatorInputs.stateCode,
      ),
      simulationResult: null,
    })),
  setSimulationResult: (result) => set({ simulationResult: result }),
  toggleComparisonState: (code) =>
    set((s) => {
      const exists = s.comparisonStates.includes(code);
      if (exists) {
        return { comparisonStates: s.comparisonStates.filter((c) => c !== code) };
      }
      if (s.comparisonStates.length >= 4) return s;
      return { comparisonStates: [...s.comparisonStates, code] };
    }),
  clearComparisonStates: () => set({ comparisonStates: [] }),
}));
