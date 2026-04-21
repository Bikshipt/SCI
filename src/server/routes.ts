/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * The six spec API routes wired into an Express router. Each validates
 * input with zod, calls the Python ML service, and wraps the response
 * in the `{ data, error }` envelope that the frontend api client expects.
 */

import { Router, type Request, type Response } from 'express';
import { z, ZodError } from 'zod';
import {
  AlertsQuerySchema,
  HistoryCountSchema,
  MonthSchema,
  SimulateBodySchema,
  StateCodeSchema,
} from './schemas';
import { pyGet, pyPost } from './pythonClient';

function ok<T>(data: T): { data: T; error: null } {
  return { data, error: null };
}

function fail(message: string): { data: null; error: string } {
  return { data: null, error: message };
}

function sendError(res: Response, err: unknown, status = 500) {
  if (err instanceof ZodError) {
    res.status(400).json(fail(err.issues.map((i) => i.message).join('; ')));
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  res.status(status).json(fail(msg));
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/sci/all', async (req: Request, res: Response) => {
    try {
      const month = MonthSchema.parse(req.query.month || undefined);
      const data = await pyGet('/sci/all', { month }, 30);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/alerts', async (req: Request, res: Response) => {
    try {
      const q = AlertsQuerySchema.parse(req.query);
      const data = await pyGet('/sci/alerts', q, 30);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/history/:state', async (req: Request, res: Response) => {
    try {
      const state = StateCodeSchema.parse(req.params.state);
      const data = await pyGet(`/sci/history/${state}`, undefined, 60);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/data/raw/:state', async (req: Request, res: Response) => {
    try {
      const state = StateCodeSchema.parse(req.params.state);
      const data = await pyGet(`/data/raw/${state}`, undefined, 60);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/health', async (_req: Request, res: Response) => {
    try {
      const data = await pyGet('/health', undefined, 10);
      res.json(ok(data));
    } catch (err) {
      // Health check should never throw: return a "down" payload instead.
      res.json(
        ok({
          status: 'down',
          pythonServiceUp: false,
          redisUp: false,
          demoMode: (process.env.DEMO_MODE || 'true').toLowerCase() === 'true',
          cacheFreshness: 'unknown',
          modelVersion: 'unknown',
          lastIngest: 'unknown',
          pipelines: [],
        }),
      );
    }
  });

  router.post('/simulate', async (req: Request, res: Response) => {
    try {
      const body = SimulateBodySchema.parse(req.body);
      const data = await pyPost('/simulate', body);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  // Declared last so it doesn't shadow /sci/all or /sci/history/* above.
  router.get('/sci/:state', async (req: Request, res: Response) => {
    try {
      const state = StateCodeSchema.parse(req.params.state);
      const history = HistoryCountSchema.parse(req.query.history ?? 6);
      const month = MonthSchema.parse(req.query.month || undefined);
      const data = await pyGet(`/sci/${state}`, { history, month }, 30);
      res.json(ok(data));
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}

// Unused re-export so `z` is consumed; keeps tree-shakers happy.
export const __zodOk = z;
