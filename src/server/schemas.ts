/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Zod request schemas shared by the Express sidecar. These guard every
 * proxy route so bad inputs never reach the Python service.
 */

import { z } from 'zod';

export const StateCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2}$/, 'state must be a 2-letter postal code')
  .transform((s) => s.toUpperCase());

export const MonthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM')
  .optional();

export const HistoryCountSchema = z
  .coerce.number()
  .int()
  .min(1)
  .max(24)
  .default(6);

export const AlertsQuerySchema = z.object({
  min_score: z.coerce.number().min(0).max(100).default(60),
  sort: z.enum(['score_desc', 'trend_desc']).default('score_desc'),
});

export const SimulateBodySchema = z.object({
  state: StateCodeSchema,
  temperature_delta: z.number().min(-3).max(5).default(0),
  inflation_rate: z.number().min(0).max(15).default(3.2),
  electricity_multiplier: z.number().min(0.5).max(2.5).default(1),
  unemployment_accel: z.number().min(-2).max(5).default(0),
  search_multiplier: z.number().min(0.5).max(3).default(1),
});

export type SimulateBody = z.infer<typeof SimulateBodySchema>;
