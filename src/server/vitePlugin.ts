/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vite plugin: mounts the Express API router on /api/* during dev and
 * preview. Uses a `pre` hook so our routes resolve before Vite's
 * HTML fallback.
 */

import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import express from 'express';
import { createApiRouter } from './routes';

function buildHandler() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRouter());
  return app;
}

export function sciApiPlugin(): Plugin {
  const handler = buildHandler();
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void,
  ) => {
    if (req.url && req.url.startsWith('/api')) {
      return handler(req as express.Request, res as express.Response, next);
    }
    next();
  };

  return {
    name: 'sci-api-plugin',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
