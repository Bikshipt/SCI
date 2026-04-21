/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Fetch client for the FastAPI ML service. Centralizes base URL,
 * timeouts, and Redis caching (when REDIS_URL is configured).
 */

import type Redis from 'ioredis';

const DEFAULT_BASE = 'http://localhost:8000';
const TIMEOUT_MS = 20_000;

function baseUrl(): string {
  return process.env.PYTHON_SERVICE_URL || DEFAULT_BASE;
}

let redis: Redis | null = null;
let redisInitTried = false;

async function getRedis(): Promise<Redis | null> {
  if (redisInitTried) return redis;
  redisInitTried = true;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  try {
    const { default: Redis } = await import('ioredis');
    redis = new Redis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
    await redis.connect();
    return redis;
  } catch (err) {
    console.warn('[sci] Redis unavailable, caching disabled:', (err as Error).message);
    redis = null;
    return null;
  }
}

async function cacheGet<T>(key: string): Promise<T | null> {
  const r = await getRedis();
  if (!r) return null;
  try {
    const raw = await r.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function cacheSet<T>(key: string, value: T, ttlSeconds = 60): Promise<void> {
  const r = await getRedis();
  if (!r) return;
  try {
    await r.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    /* ignore cache write failures */
  }
}

async function timedFetch(url: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function pyGet<T>(
  path: string,
  params?: Record<string, string | number | undefined>,
  cacheTtl = 30,
): Promise<T> {
  const qs = params
    ? '?' +
      Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const key = `sci:${path}${qs}`;
  const cached = await cacheGet<T>(key);
  if (cached) return cached;

  const res = await timedFetch(`${baseUrl()}${path}${qs}`);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`python-service ${path} failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as T;
  await cacheSet(key, data, cacheTtl);
  return data;
}

export async function pyPost<T>(path: string, body: unknown): Promise<T> {
  const res = await timedFetch(`${baseUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`python-service ${path} failed (${res.status}): ${text}`);
  }
  return (await res.json()) as T;
}
