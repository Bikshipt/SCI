/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { SimulatorInputs, SimulationResult } from '../types/sci';
import { useSciStore } from '../store/sciStore';

export function useSimulation() {
  const setSimulationResult = useSciStore((s) => s.setSimulationResult);

  return useMutation<SimulationResult, Error, SimulatorInputs>({
    mutationFn: (inputs) => api.simulate(inputs),
    onSuccess: (data) => setSimulationResult(data),
  });
}
