/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Standalone Express server for production.
 *
 * Run with:  node --loader tsx src/server/index.ts
 *   or:       npm start (see package.json scripts)
 *
 * Serves the built Vite bundle from /dist AND mounts /api/* as the
 * same router used by the dev plugin. One process, no CORS.
 */

import express from 'express';
import path from 'node:path';
import url from 'node:url';
import { createApiRouter } from './routes';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const distDir = path.join(root, 'dist');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use('/api', createApiRouter());

app.use(express.static(distDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[sci] production server on http://localhost:${PORT}`);
  console.log(`[sci] python service: ${process.env.PYTHON_SERVICE_URL || 'http://localhost:8000'}`);
});
