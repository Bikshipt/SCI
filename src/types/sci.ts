/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Core type definitions for the Silent Collapse Index (SCI) app.
 * Every interface here is shared between the Express API layer, the React
 * UI, and the FastAPI Python service response shapes.
 */

export type RiskLevel = 'stable' | 'moderate' | 'high' | 'critical';
export type Trend = 'rising' | 'falling' | 'stable';
export type DriverFactor = 'TEPI' | 'SAS' | 'UA' | 'IAM' | 'EnergyCPI';
export type UsRegion = 'Northeast' | 'South' | 'Midwest' | 'West';

export interface Driver {
  factor: DriverFactor;
  label: string;
  contribution: number;
  value: number;
  direction: 'increasing' | 'decreasing' | 'stable';
}

export interface SCIScore {
  state: string;
  stateCode: string;
  score: number;
  riskLevel: RiskLevel;
  trend: Trend;
  trendDelta: number;
  keyDrivers: Driver[];
  lastUpdated: string;
}

export interface MonthlyScore {
  month: string;
  score: number;
  riskLevel: RiskLevel;
  keyDrivers?: Driver[];
}

export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface RawFeatures {
  temperature: TimeSeriesPoint[];
  inflation: TimeSeriesPoint[];
  foodCpi: TimeSeriesPoint[];
  electricity: TimeSeriesPoint[];
  searchAnxiety: TimeSeriesPoint[];
  unemployment: TimeSeriesPoint[];
}

export interface SyntheticFeatures {
  tepi: TimeSeriesPoint[];
  sas: TimeSeriesPoint[];
  ua: TimeSeriesPoint[];
  iam: TimeSeriesPoint[];
}

export interface ShapValues {
  baseValue: number;
  features: Array<{
    factor: DriverFactor;
    label: string;
    value: number;
    shap: number;
  }>;
}

export interface LagInsight {
  leadingSignal: DriverFactor;
  target: 'SCI';
  lagDays: number;
  correlation: number;
  description: string;
}

export interface HistoricalEvent {
  date: string;
  label: string;
  category: 'climate' | 'economic' | 'social' | 'policy';
}

export interface RegionDetail extends SCIScore {
  history: MonthlyScore[];
  rawFeatures: RawFeatures;
  syntheticFeatures: SyntheticFeatures;
  shapValues: ShapValues;
  lagInsights: LagInsight[];
  events: HistoricalEvent[];
}

export interface SimulatorInputs {
  stateCode: string;
  temperatureDelta: number;
  inflationRate: number;
  electricityMultiplier: number;
  unemploymentAccel: number;
  searchMultiplier: number;
}

export interface SimulationResult {
  originalScore: number;
  simulatedScore: number;
  delta: number;
  originalDrivers: Driver[];
  newDrivers: Driver[];
  explanationText: string;
}

export interface Alert {
  state: string;
  stateCode: string;
  score: number;
  riskLevel: RiskLevel;
  primaryDriver: DriverFactor;
  primaryDriverLabel: string;
  trend: Trend;
  trendDelta: number;
  sparkline: number[];
  region: UsRegion;
}

export interface SCIAllResponse {
  month: string;
  states: SCIScore[];
  summary: {
    nationalAverage: number;
    highestRisk: { state: string; stateCode: string; score: number } | null;
    fastestRising: { state: string; stateCode: string; trendDelta: number } | null;
    redZoneCount: number;
  };
}

export interface AlertsResponse {
  alerts: Alert[];
  filters: {
    minScore: number;
    sort: 'score_desc' | 'trend_desc';
  };
}

export interface HistoryResponse {
  state: string;
  stateCode: string;
  history: MonthlyScore[];
}

export interface RawDataResponse {
  state: string;
  stateCode: string;
  raw: RawFeatures;
  synthetic: SyntheticFeatures;
}

export interface SystemHealth {
  status: 'ok' | 'degraded' | 'down';
  pythonServiceUp: boolean;
  redisUp: boolean;
  demoMode: boolean;
  cacheFreshness: string;
  modelVersion: string;
  lastIngest: string;
  pipelines: Array<{ name: string; state: 'running' | 'idle' | 'error'; throughput: string }>;
}

export type ApiEnvelope<T> = { data: T; error: null } | { data: null; error: string };
