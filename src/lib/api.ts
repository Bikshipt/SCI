/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tiny typed fetch wrapper. Every backend route returns
 * `{ data, error }` so we unwrap consistently here and throw on error
 * to integrate cleanly with React Query.
 */

import type {
  ApiEnvelope,
  SCIAllResponse,
  RegionDetail,
  SimulationResult,
  AlertsResponse,
  HistoryResponse,
  RawDataResponse,
  SimulatorInputs,
  SystemHealth,
} from '../types/sci';

const BASE = '/api';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  let payload: ApiEnvelope<T>;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    throw new Error(`Invalid JSON response from ${url} (${res.status})`);
  }

  if (!res.ok || payload.error !== null) {
    throw new Error(payload.error ?? `Request failed (${res.status})`);
  }
  return payload.data as T;
}

export const api = {
  sciAll: (month?: string) =>
    request<SCIAllResponse>(`${BASE}/sci/all${month ? `?month=${month}` : ''}`),

  sciRegion: (stateCode: string, month?: string, history = 6) =>
    request<RegionDetail>(
      `${BASE}/sci/${stateCode}?history=${history}${month ? `&month=${month}` : ''}`,
    ),

  alerts: (minScore = 60, sort: 'score_desc' | 'trend_desc' = 'score_desc') =>
    request<AlertsResponse>(`${BASE}/alerts?min_score=${minScore}&sort=${sort}`),

  history: (stateCode: string) =>
    request<HistoryResponse>(`${BASE}/history/${stateCode}`),

  rawData: (stateCode: string) =>
    request<RawDataResponse>(`${BASE}/data/raw/${stateCode}`),

  simulate: (inputs: SimulatorInputs) =>
    request<SimulationResult>(`${BASE}/simulate`, {
      method: 'POST',
      body: JSON.stringify(inputs),
    }),

  health: () => request<SystemHealth>(`${BASE}/health`),
};

export type ApiClient = typeof api;
