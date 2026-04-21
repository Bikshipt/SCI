/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * API access & documentation page.
 *
 * Documents the six real SCI endpoints served by the Express sidecar
 * and provides a live "Try it" runner that issues the request from the
 * browser and renders the JSON response. Also includes a curl snippet
 * for every endpoint and a live status strip wired to /api/health.
 */

import { useMemo, useState } from 'react';
import { useSystemHealth } from '../hooks/useSystemHealth';

type HttpMethod = 'GET' | 'POST';

interface EndpointSpec {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
  description: string;
  params: Array<{ name: string; type: string; required: boolean; description: string }>;
  defaultInputs: Record<string, string>;
  buildUrl: (inputs: Record<string, string>) => string;
  buildBody?: (inputs: Record<string, string>) => string | null;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    id: 'sci_all',
    method: 'GET',
    path: '/api/sci/all',
    summary: 'National snapshot',
    description:
      'SCI score, risk level, primary driver and sparkline for every US state plus a national summary.',
    params: [],
    defaultInputs: {},
    buildUrl: () => `/api/sci/all`,
  },
  {
    id: 'sci_state',
    method: 'GET',
    path: '/api/sci/:state',
    summary: 'State deep dive',
    description:
      'Full detail for a single state: drivers, 24-month history, raw + synthetic features, SHAP values, lag insights and annotated events.',
    params: [
      { name: 'state', type: 'string (2-letter code)', required: true, description: 'US state code, e.g. CA.' },
      { name: 'month', type: 'string (YYYY-MM)', required: false, description: 'Optional focus month.' },
    ],
    defaultInputs: { state: 'CA', month: '' },
    buildUrl: (i) => {
      const qs = i.month ? `?month=${i.month}` : '';
      return `/api/sci/${i.state || 'CA'}${qs}`;
    },
  },
  {
    id: 'alerts',
    method: 'GET',
    path: '/api/sci/alerts',
    summary: 'Stress threshold roll-up',
    description:
      'All states above `minScore`, sorted by absolute score or the fastest-rising trend.',
    params: [
      { name: 'minScore', type: 'number (0-100)', required: false, description: 'Threshold. Defaults to 60.' },
      { name: 'sort', type: '"score_desc" | "trend_desc"', required: false, description: 'Ranking mode.' },
    ],
    defaultInputs: { minScore: '60', sort: 'score_desc' },
    buildUrl: (i) =>
      `/api/sci/alerts?minScore=${i.minScore || 60}&sort=${i.sort || 'score_desc'}`,
  },
  {
    id: 'history',
    method: 'GET',
    path: '/api/sci/history/:state',
    summary: 'Historical scores',
    description: '24-month SCI time series for a given state, with optional window length.',
    params: [
      { name: 'state', type: 'string (2-letter code)', required: true, description: 'US state code, e.g. CA.' },
      { name: 'count', type: 'number (1-60)', required: false, description: 'Number of months. Defaults to 24.' },
    ],
    defaultInputs: { state: 'CA', count: '24' },
    buildUrl: (i) =>
      `/api/sci/history/${i.state || 'CA'}?count=${i.count || 24}`,
  },
  {
    id: 'raw',
    method: 'GET',
    path: '/api/data/raw/:state',
    summary: 'Raw + synthetic streams',
    description:
      'Monthly raw features (temperature, electricity, inflation, search anxiety, unemployment) and their derived synthetic counterparts for a state.',
    params: [
      { name: 'state', type: 'string (2-letter code)', required: true, description: 'US state code, e.g. CA.' },
    ],
    defaultInputs: { state: 'CA' },
    buildUrl: (i) => `/api/data/raw/${i.state || 'CA'}`,
  },
  {
    id: 'simulate',
    method: 'POST',
    path: '/api/simulate',
    summary: 'Scenario simulation',
    description:
      'Re-score a state after perturbing climate, economic and behavioural inputs. Returns the original and simulated SCI along with the top drivers and a natural-language explanation.',
    params: [
      { name: 'stateCode', type: 'string (2-letter code)', required: true, description: 'US state code, e.g. CA.' },
      { name: 'temperatureDelta', type: 'number (°C)', required: false, description: 'Additive delta vs. baseline.' },
      { name: 'inflationRate', type: 'number (%)', required: false, description: 'Absolute inflation rate.' },
      { name: 'electricityMultiplier', type: 'number', required: false, description: 'Multiplies the energy CPI.' },
      { name: 'unemploymentAccel', type: 'number', required: false, description: 'Additive monthly acceleration.' },
      { name: 'searchMultiplier', type: 'number', required: false, description: 'Multiplies search-anxiety volume.' },
    ],
    defaultInputs: {
      stateCode: 'CA',
      temperatureDelta: '2.5',
      inflationRate: '5',
      electricityMultiplier: '1.2',
      unemploymentAccel: '0.3',
      searchMultiplier: '1.3',
    },
    buildUrl: () => `/api/simulate`,
    buildBody: (i) =>
      JSON.stringify(
        {
          stateCode: i.stateCode || 'CA',
          temperatureDelta: Number(i.temperatureDelta || 0),
          inflationRate: Number(i.inflationRate || 3.2),
          electricityMultiplier: Number(i.electricityMultiplier || 1),
          unemploymentAccel: Number(i.unemploymentAccel || 0),
          searchMultiplier: Number(i.searchMultiplier || 1),
        },
        null,
        2,
      ),
  },
  {
    id: 'health',
    method: 'GET',
    path: '/api/health',
    summary: 'System health',
    description: 'Liveness of the Python ML service and API sidecar, cache freshness, and model version.',
    params: [],
    defaultInputs: {},
    buildUrl: () => `/api/health`,
  },
];

export function ApiAccess() {
  const [activeId, setActiveId] = useState<string>(ENDPOINTS[0].id);
  const active = ENDPOINTS.find((e) => e.id === activeId) ?? ENDPOINTS[0];

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-on-surface tracking-tight">
            API access &amp; documentation
          </h1>
          <p className="text-on-surface-variant text-sm mt-1 max-w-2xl">
            Integrate the Silent Collapse Index directly into your systems. All
            endpoints return a JSON envelope of <code className="text-primary-container">{'{ data, error }'}</code>.
          </p>
        </div>
        <VersionChip />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-surface-container-low rounded-xl shadow-xl overflow-hidden">
            <div className="p-4 border-b border-outline-variant/10">
              <h3 className="font-headline font-bold text-on-surface text-sm uppercase tracking-wider">
                Endpoints
              </h3>
            </div>
            <nav className="flex flex-col">
              {ENDPOINTS.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setActiveId(ep.id)}
                  className={`px-5 py-3 text-left text-sm font-medium transition-colors border-l-2 flex items-center gap-3 ${
                    activeId === ep.id
                      ? 'border-primary-container bg-primary-container/5 text-primary-container'
                      : 'border-transparent text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface'
                  }`}
                >
                  <MethodBadge method={ep.method} />
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[11px] truncate">{ep.path}</div>
                    <div className="text-[10px] uppercase tracking-widest opacity-70 mt-0.5">
                      {ep.summary}
                    </div>
                  </div>
                </button>
              ))}
            </nav>
          </div>

          <SystemStatusCard />
        </div>

        <div className="lg:col-span-9">
          <EndpointPanel endpoint={active} />
        </div>
      </div>
    </div>
  );
}

function VersionChip() {
  return (
    <div className="flex gap-2">
      <span className="px-3 py-1.5 bg-surface-container-high text-on-surface-variant text-xs font-mono rounded-full border border-outline-variant/20">
        v1.0.0
      </span>
    </div>
  );
}

function MethodBadge({ method }: { method: HttpMethod }) {
  const cls =
    method === 'GET'
      ? 'bg-primary-container/20 text-primary-container'
      : 'bg-secondary-container/30 text-secondary-container';
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-widest ${cls}`}>
      {method}
    </span>
  );
}

// ---------------------------------------------------------------------------

function EndpointPanel({ endpoint }: { endpoint: EndpointSpec }) {
  const [inputs, setInputs] = useState<Record<string, string>>(endpoint.defaultInputs);
  const [response, setResponse] = useState<string | null>(null);
  const [status, setStatus] = useState<{ code?: number; ms?: number; error?: string } | null>(null);
  const [running, setRunning] = useState(false);

  const keyReset = endpoint.id;
  const safeInputs = useMemo(() => {
    const merged: Record<string, string> = { ...endpoint.defaultInputs, ...inputs };
    // On endpoint change, drop inputs not declared for the endpoint.
    Object.keys(merged).forEach((k) => {
      if (!(k in endpoint.defaultInputs)) delete merged[k];
    });
    return merged;
  }, [endpoint, inputs]);

  // Reset local state whenever the endpoint id changes.
  useMemo(() => {
    setInputs(endpoint.defaultInputs);
    setResponse(null);
    setStatus(null);
    return null;
  }, [keyReset, endpoint.defaultInputs]);

  const url = endpoint.buildUrl(safeInputs);
  const body = endpoint.buildBody ? endpoint.buildBody(safeInputs) : null;
  const curl = buildCurl(endpoint.method, url, body);

  const run = async () => {
    setRunning(true);
    setStatus(null);
    setResponse(null);
    const start = performance.now();
    try {
      const res = await fetch(url, {
        method: endpoint.method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ?? undefined,
      });
      const ms = Math.round(performance.now() - start);
      const text = await res.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        /* leave raw */
      }
      setResponse(pretty);
      setStatus({ code: res.status, ms });
    } catch (err) {
      const ms = Math.round(performance.now() - start);
      setStatus({ ms, error: (err as Error).message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="bg-surface-container-low rounded-xl shadow-xl overflow-hidden">
      <div className="p-6 border-b border-outline-variant/10 bg-surface-container-lowest flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <MethodBadge method={endpoint.method} />
          <code className="text-sm text-on-surface font-mono">{endpoint.path}</code>
        </div>
        <span className="text-[10px] uppercase tracking-widest text-on-surface-variant">
          {endpoint.summary}
        </span>
      </div>

      <div className="p-6 space-y-6">
        <p className="text-sm text-on-surface-variant leading-relaxed">{endpoint.description}</p>

        {endpoint.params.length > 0 && (
          <div>
            <h4 className="text-xs font-bold text-on-surface uppercase tracking-wider mb-3">
              Parameters
            </h4>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-on-surface-variant border-b border-outline-variant/10">
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Required</th>
                  <th className="pb-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {endpoint.params.map((p) => (
                  <tr key={p.name} className="border-b border-outline-variant/5">
                    <td className="py-2 font-mono text-xs text-primary-container">{p.name}</td>
                    <td className="py-2 text-on-surface-variant text-xs">{p.type}</td>
                    <td className="py-2 text-on-surface-variant text-xs">
                      {p.required ? 'yes' : 'no'}
                    </td>
                    <td className="py-2 text-on-surface-variant">{p.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <h4 className="text-xs font-bold text-on-surface uppercase tracking-wider mb-3">
            Try it
          </h4>
          <div className="bg-surface-container-lowest rounded-lg p-5 border border-outline-variant/10 space-y-4">
            {endpoint.params.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {endpoint.params.map((p) => (
                  <label key={p.name} className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant">
                      {p.name}
                    </span>
                    <input
                      type="text"
                      value={safeInputs[p.name] ?? ''}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, [p.name]: e.target.value }))
                      }
                      className="bg-surface-container-high border border-outline-variant/30 rounded px-3 py-2 text-sm font-mono text-on-surface focus:outline-none focus:border-primary-container"
                      placeholder={p.type}
                    />
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">No parameters.</p>
            )}
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={run}
                disabled={running}
                className="bg-primary-container text-on-primary-fixed px-5 py-2 rounded-lg font-headline font-bold text-sm tracking-tight hover:shadow-[0_0_20px_rgba(0,229,255,0.3)] transition-all disabled:opacity-60"
              >
                {running ? 'Running…' : 'Send request'}
              </button>
              <code className="text-[11px] font-mono text-on-surface-variant truncate">
                {endpoint.method} {url}
              </code>
              {status && (
                <span
                  className={`text-[10px] font-bold uppercase tracking-widest ${
                    status.error
                      ? 'text-error'
                      : status.code && status.code < 400
                        ? 'text-primary-container'
                        : 'text-tertiary-container'
                  }`}
                >
                  {status.error ? 'ERROR' : `${status.code}`} · {status.ms}ms
                </span>
              )}
            </div>
            {status?.error && (
              <div className="text-xs text-error">{status.error}</div>
            )}
            {response && <CodeBlock label="Response" code={response} />}
          </div>
        </div>

        <CodeBlock label="curl" code={curl} />
      </div>
    </div>
  );
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <h5 className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant">
          {label}
        </h5>
        <button
          type="button"
          onClick={onCopy}
          className="text-[10px] uppercase tracking-widest text-on-surface-variant hover:text-primary-container transition-colors flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-xs">
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="bg-[#0c0e12] p-4 rounded-lg text-xs font-mono text-[#bac9cc] overflow-x-auto border border-outline-variant/10 max-h-96">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function buildCurl(method: HttpMethod, url: string, body: string | null) {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const full = `${origin}${url}`;
  if (method === 'GET') return `curl "${full}"`;
  return [
    `curl -X ${method} "${full}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '${body ?? '{}'}'`,
  ].join('\n');
}

// ---------------------------------------------------------------------------

function SystemStatusCard() {
  const { data, isLoading, isError } = useSystemHealth();
  return (
    <div className="bg-surface-container-low p-6 rounded-xl shadow-xl">
      <h3 className="font-headline font-bold text-on-surface mb-4 text-sm uppercase tracking-wider">
        System status
      </h3>
      {isLoading && (
        <p className="text-xs text-on-surface-variant">Pinging /api/health…</p>
      )}
      {isError && (
        <p className="text-xs text-error">Health endpoint unreachable.</p>
      )}
      {data && (
        <div className="space-y-3">
          <StatusRow label="API Gateway" ok={data.status === 'ok'} detail={data.status} />
          <StatusRow
            label="Python service"
            ok={data.pythonServiceUp}
            detail={data.pythonServiceUp ? 'online' : 'down'}
          />
          {data.pipelines.slice(0, 2).map((p) => (
            <StatusRow
              key={p.name}
              label={p.name}
              ok={p.state !== 'error'}
              detail={p.state}
            />
          ))}
          <div className="mt-4 pt-3 border-t border-outline-variant/10 space-y-1.5">
            <StatusMeta label="Mode" value={data.demoMode ? 'Demo' : 'Live'} />
            <StatusMeta label="Cache" value={data.cacheFreshness ?? '—'} />
            <StatusMeta label="Model" value={data.modelVersion ?? '—'} />
          </div>
        </div>
      )}
    </div>
  );
}

function StatusRow({
  label,
  ok,
  detail,
}: {
  label: string;
  ok: boolean;
  detail: string;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-on-surface-variant">{label}</span>
      <span
        className={`flex items-center gap-1.5 text-xs font-medium ${
          ok ? 'text-primary-container' : 'text-error'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${ok ? 'bg-primary-container animate-pulse' : 'bg-error'}`}
        />
        {detail}
      </span>
    </div>
  );
}

function StatusMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-on-surface-variant">{label}</span>
      <span className="text-on-surface font-mono">{value}</span>
    </div>
  );
}
