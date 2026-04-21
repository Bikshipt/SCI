/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure helpers for mapping a 0-100 SCI score to a risk level, a display
 * label, and the theme color tokens used by the existing UI.
 */

import type { RiskLevel } from '../types/sci';

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 30) return 'moderate';
  return 'stable';
}

export function riskLevelLabel(level: RiskLevel): string {
  switch (level) {
    case 'critical':
      return 'Critical';
    case 'high':
      return 'High Risk';
    case 'moderate':
      return 'Moderate';
    case 'stable':
      return 'Stable';
  }
}

export interface RiskTheme {
  text: string;
  bg: string;
  border: string;
  dot: string;
  hex: string;
}

export function riskTheme(level: RiskLevel): RiskTheme {
  switch (level) {
    case 'critical':
    case 'high':
      return {
        text: 'text-error',
        bg: 'bg-error/10',
        border: 'border-error/20',
        dot: 'bg-error',
        hex: '#ffb4ab',
      };
    case 'moderate':
      return {
        text: 'text-tertiary',
        bg: 'bg-tertiary/10',
        border: 'border-tertiary/20',
        dot: 'bg-tertiary',
        hex: '#fec931',
      };
    case 'stable':
      return {
        text: 'text-secondary',
        bg: 'bg-secondary/10',
        border: 'border-secondary/20',
        dot: 'bg-secondary',
        hex: '#98d0da',
      };
  }
}

export function choroplethColor(score: number | null | undefined): string {
  if (score == null || Number.isNaN(score)) return '#1e2024';
  if (score >= 80) return '#7f1d1d';
  if (score >= 60) return '#ffb4ab';
  if (score >= 45) return '#fec931';
  if (score >= 30) return '#ffeac0';
  return '#98d0da';
}

export function formatMonth(month: string): string {
  const [y, m] = month.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function currentMonthKey(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${m}`;
}
