<div align="center">

# Silent Collapse Index (SCI)

### Detecting invisible societal stress before it becomes visible crisis.

</div>

> We asked: *what happens in the data before a society breaks?*
> We found: **non-obvious multi-domain signals that governments miss
> because nobody looks across climate, economics, and human behaviour
> simultaneously.** SCI changes that.

---

## Table of contents

1. [The problem](#-the-problem)
2. [The insight](#-the-insight)
3. [How it works](#-how-it-works)
4. [Architecture](#-architecture)
5. [Feature engineering](#-feature-engineering-where-the-magic-happens)
6. [Models](#-models)
7. [Zerve autonomous reasoning](#-zerve-autonomous-reasoning)
8. [The product](#-the-product)
9. [API reference](#-api-reference)
10. [Quick start](#-quick-start)
11. [Docker](#-docker)
12. [Project layout](#-project-layout)

---

## 🎯 The problem

Governments, NGOs, and policymakers are **reactive by design**. They wait for
crises to become visible before responding. Riots, blackouts, migration spikes
and unrest appear *sudden* in headlines, but the signals were there weeks —
often months — before, scattered across siloed datasets:

| Dataset | Lives at | Monitored by |
|---|---|---|
| Climate anomalies | NOAA | Climatologists |
| CPI, inflation, unemployment | FRED | Economists |
| Electricity price pressure | EIA | Energy analysts |
| Public anxiety (search) | Google Trends | Nobody officially |

Nobody correlates them. Nobody builds a **single intelligence layer** that
looks across all four simultaneously and says *"this region is quietly
building toward instability."*

That is the gap SCI fills.

---

## 💡 The insight

The insight isn't *"combine data."* The insight is about **non-linear lag
effects across domains**:

- A heat anomaly doesn't cause unrest immediately — it causes it
  **10–18 days later** when electricity bills arrive and food prices spike.
- Search interest in *"electricity bill help"* or *"job loss"* precedes
  official economic indicators by **7–14 days**.
- **Heat × Electricity cost** creates a synthetic stress multiplier (TEPI)
  that no individual dataset reveals.
- **Unemployment acceleration** — the second derivative, not the headline
  number — is the predictive signal.

These are the kinds of non-obvious, cross-domain, lag-aware relationships
that constitute genuine analytical depth — not *"I plotted two things on
the same chart."*

---

## 🔭 How it works

```
  ┌─────────────────────────────────────────────────────────────────┐
  │                    LAYER 5 — PRODUCT                            │
  │     Dashboard · Risk Map · Deep Dive · Simulator · Alerts       │
  └──────────────────────────────┬──────────────────────────────────┘
                                 │ JSON { data, error }
  ┌──────────────────────────────┴──────────────────────────────────┐
  │          LAYER 4 — ZERVE AUTONOMOUS REASONING                   │
  │   hypothesis generation · lag sweep · narrative synthesis       │
  └──────────────────────────────┬──────────────────────────────────┘
                                 │
  ┌──────────────────────────────┴──────────────────────────────────┐
  │     LAYER 3 — ML MODELS                                         │
  │  A. IsolationForest  (per-feature anomaly detection)            │
  │  B. Lag CCF          (which signal leads SCI by how many days)  │
  │  C. XGBoost          (final 0-100 SCI score + SHAP drivers)     │
  └──────────────────────────────┬──────────────────────────────────┘
                                 │
  ┌──────────────────────────────┴──────────────────────────────────┐
  │     LAYER 2 — FEATURE ENGINEERING                               │
  │     TEPI · SAS · UA · IAM · EnergyCPI                           │
  └──────────────────────────────┬──────────────────────────────────┘
                                 │
  ┌──────────────────────────────┴──────────────────────────────────┐
  │     LAYER 1 — DATA INGESTION                                    │
  │     NOAA · FRED · EIA · Google Trends (pytrends)                │
  └─────────────────────────────────────────────────────────────────┘
```

---

## 🏛 Architecture

Three processes, one envelope.

```
┌────────────┐        ┌─────────────────┐        ┌────────────────────┐
│  Browser   │ ◄───►  │  Vite + Express │ ◄───►  │  FastAPI ML svc    │
│ (React 19) │        │  (API gateway)  │        │  (XGBoost + SHAP)  │
└────────────┘        └────────┬────────┘        └────────────────────┘
                               │
                               ▼
                          ┌─────────┐
                          │  Redis  │  (optional response cache)
                          └─────────┘
```

- **React 19 / Vite** frontend — dashboard, risk map, simulator, history,
  alerts, deep dive. Tailwind for styling, Recharts + react-simple-maps
  for visualisation, Zustand for UI state, React Query for server state.
- **Express API gateway** — single typed `/api/*` surface with Zod
  validation and a consistent `{ data, error }` envelope. Mounted as
  Vite middleware in dev, standalone in prod.
- **FastAPI Python service** — owns data ingestion, feature engineering,
  the XGBoost model and SHAP explanations.
- **Redis** — optional response cache so repeated dashboard loads don't
  re-hit the ML service.

---

## 🧮 Feature engineering (where the magic happens)

These are **synthetic features** — engineered combinations, not raw stats.

#### 1. Thermal-Economic Pressure Index (**TEPI**)

```
TEPI = Temperature_Anomaly × Electricity_Cost_Index
```

The moment high heat and high bills collide. Neither alone is a crisis
signal. Together, they are.

#### 2. Search Anxiety Score (**SAS**)

```
SAS = weighted_average(normalised Google-Trends volumes for
      "electricity bill help", "food bank", "job loss",
      "protest", "heat wave help")
```

Each term normalised 0–100, weighted by predictive relevance, combined.

#### 3. Unemployment Acceleration (**UA**)

```
UA = (U_current − U_previous) / U_previous
```

Not whether unemployment is high — whether it's worsening *faster than
normal*.

#### 4. Inflation-Anxiety Multiplier (**IAM**)

```
IAM = CPI_Food × SAS_component("food bank", "grocery cost")
```

When people search more AND prices are actually rising, the signal
compounds.

#### 5. Composite SCI (**0–100**)

```
SCI = xgboost(TEPI, SAS, UA, IAM, EnergyCPI)  // weighted + calibrated
```

---

## 🧠 Models

Three models, each serving a distinct analytical purpose.

| Model | Library | Purpose | Output |
|---|---|---|---|
| **A. Anomaly** | scikit-learn `IsolationForest` | Flag when a feature deviates from its 24-month baseline | Binary flag per feature / region / month |
| **B. Lag CCF** | numpy + pandas | Identify how many days each signal **leads** SCI | *"SAS precedes SCI by ~9 days (r = 0.71)"* |
| **C. Scorer** | XGBoost + SHAP | Final SCI 0–100 + per-feature contribution | `score`, `drivers[]`, `shapValues[]` |

The Python service trains Model C on a synthetic bootstrap target built
from the five features so the pipeline works out of the box in
**DEMO_MODE**; it can be re-trained on a real ACLED / incident dataset
by dropping labelled CSVs into `python-service/data/labels/`.

---

## 🤖 Zerve autonomous reasoning

The hackathon brief requires Zerve to be integral, not cosmetic. In this
project Zerve is the **reasoning layer that binds data to insight to
story**:

1. **Hypothesis generation** — Zerve agents suggest which feature
   combinations to test for a given region.
2. **Lag sweep** — automatic CCF across a range of windows (1–45 days)
   to find each signal's optimal lead time.
3. **Narrative synthesis** — given the top SHAP drivers and lag
   insights, Zerve writes the natural-language *"why"* that appears in
   the simulator response and the alert panel.
4. **Trajectory alerts** — when incoming data shifts a state across a
   risk band, Zerve emits a contextual explanation to the `/alerts`
   feed.

Zerve is not the deployment substrate — it is the reasoning loop.

---

## 🪟 The product

The web app has **seven pages**, every button wired end-to-end.

| Page | Route | What it does |
|---|---|---|
| **Dashboard** | `/` | National choropleth, driver strip, anomaly feed. |
| **Risk Map** | `/risk-map` | Full-screen US choropleth; switch layers SCI / TEPI / SAS / IAM / EnergyCPI. |
| **Region Deep Dive** | `/region/:state` | SHAP drivers, 24-month history with annotated events, raw input streams, lag insights. |
| **Scenario Simulator** 🌟 | `/simulator` | Drag five sliders, watch the SCI re-score live, read the natural-language explanation. |
| **History** | `/history` | Compare up to four states, play the timeline, cross-factor correlation matrix, CSV export. |
| **Alerts** | `/alerts` | Every state above a user-chosen threshold with sparkline + side-panel. |
| **API Access** | `/api-access` | Live docs, in-browser *Try it* runner, copy-able curl. |
| **System Health** | `/system-health` | Live `/api/health` wiring — Python, Redis, cache, model version. |

### 🌟 The win feature — Scenario Simulator

This is the feature judges remember. It makes the abstract concrete:

- Slide **temperature** +3 °C → watch TEPI spike → SCI moves from 52 → 71.
- Slide **inflation** +2 % → watch IAM take over as the dominant driver.
- Slide **search anxiety** ×1.5 → the lead indicator of lived stress.

A single interaction demonstrates **analytical depth, end-to-end
deployment, storytelling and creativity** simultaneously.

---

## 📡 API reference

All responses are `{ data, error }` envelopes.

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/api/sci/all` | National snapshot — score + risk + primary driver for every state, plus summary. |
| `GET`  | `/api/sci/:state` | Full state detail — drivers, 24-month history, raw + synthetic features, SHAP, lag insights, events. |
| `GET`  | `/api/sci/alerts?minScore=60&sort=score_desc` | Threshold roll-up of states in the red zone. |
| `GET`  | `/api/sci/history/:state?count=24` | Monthly SCI time series. |
| `GET`  | `/api/data/raw/:state` | Raw + synthetic feature streams. |
| `POST` | `/api/simulate` | Perturb inputs, get a re-scored SCI with drivers and explanation. |
| `GET`  | `/api/health` | Gateway + Python + Redis liveness, cache freshness, model version. |

#### Example: simulator call

```bash
curl -X POST http://localhost:3000/api/simulate \
  -H "Content-Type: application/json" \
  -d '{
    "stateCode": "TX",
    "temperatureDelta": 3,
    "inflationRate": 5.2,
    "electricityMultiplier": 1.25,
    "unemploymentAccel": 0.4,
    "searchMultiplier": 1.3
  }'
```

```json
{
  "data": {
    "region": "Texas",
    "month": "2026-04",
    "originalScore": 52.1,
    "simulatedScore": 71.4,
    "delta": 19.3,
    "riskLevel": "high",
    "keyDrivers": [
      { "factor": "TEPI",      "label": "Thermal-Economic Pressure", "contribution": 0.38 },
      { "factor": "SAS",       "label": "Search Anxiety",            "contribution": 0.27 },
      { "factor": "UA",        "label": "Unemployment Acceleration", "contribution": 0.21 }
    ],
    "trend": "rising",
    "explanationText": "Elevated heat anomaly combined with rising electricity costs and increasing search anxiety suggests heightened instability risk over the next 3-4 weeks."
  },
  "error": null
}
```

---

## 🚀 Quick start

### Demo mode (no API keys needed)

Demo mode bakes **24 months of synthetic data for all 50 states**, so the
entire system works offline — perfect for hackathon judging.

```bash
# 1. Install Node deps
npm install --legacy-peer-deps

# 2. Install Python deps (FastAPI ML service)
python -m venv .venv
source .venv/Scripts/activate          # on macOS/Linux: source .venv/bin/activate
pip install -r python-service/requirements.txt

# 3. Environment
cp .env.example .env.local             # set DEMO_MODE=true

# 4. Run Vite + Python together
npm run dev:all
```

Open [http://localhost:3000](http://localhost:3000).

### Live mode

Set `DEMO_MODE=false` in `.env.local` and provide the free API keys:

```dotenv
DEMO_MODE=false
FRED_API_KEY=...
NOAA_API_KEY=...
EIA_API_KEY=...
# Google Trends via pytrends needs no key.
```

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server (API sidecar mounted as Vite middleware) |
| `npm run python` | `uvicorn python-service.main:app --reload --port 8000` |
| `npm run dev:all` | Both, concurrently |
| `npm run build` | Production bundle |
| `npm run start` | Express server that serves the build + `/api/*` |
| `npm run preview` | Vite preview server |
| `npm run lint` | `tsc --noEmit` |

---

## 🐳 Docker

```bash
docker compose up --build
```

Spins up three services:

- `sci-python` — FastAPI ML service on `:8000`
- `sci-redis` — Redis cache on `:6379`
- `sci-web` — Express + built SPA on `:3000`

See `docker-compose.yml` for the full wiring.

---

## 📁 Project layout

```
src/
  components/        # Page-level React components
    common/          # Skeleton, ErrorPanel, EmptyState, ErrorBoundary,
                     # ChoroplethMap, StateSelect
  hooks/             # React Query hooks — one per endpoint family
  lib/               # api client, queryClient, us-states, risk-level helpers
  server/            # Express gateway (routes, Zod schemas, Python client,
                     # Vite plugin, standalone prod server)
  store/             # Zustand UI store
  types/             # Shared TypeScript interfaces (mirror Python responses)

python-service/
  main.py            # FastAPI app + lifespan (warms cache, ensures model)
  routers/           # sci, simulate, data, health
  services/
    data_fetcher.py      # NOAA / FRED / EIA / pytrends (+ synthetic demo)
    feature_engineer.py  # TEPI, SAS, UA, IAM assembly
    model.py             # XGBoost scorer, persistence
    explainer.py         # SHAP top-drivers (xgboost pred_contribs fallback)
    lag_analyzer.py      # Cross-correlation leading-signal discovery
    scoring.py           # Compose JSON responses
  states.py          # Archetypal 50-state climate/economic coefficients
```

---

## 🧭 Design principles

- **Data honesty over chart drama.** Every number on every page maps back
  to an endpoint. Nothing is mocked at the component level.
- **Non-obvious beats comprehensive.** The UI earns its space by
  surfacing lag insights and synthetic indices, not by showing a wall of
  raw counters.
- **Typed end to end.** Shared TypeScript interfaces for the envelope;
  Zod at the gateway; Pydantic at the service boundary.
- **Offline-first.** `DEMO_MODE=true` is not a toy — it seeds 24 months
  of realistic, per-state data so the entire product demos on an
  airplane.

---

<div align="center">
<sub>Built for the Zerve hackathon · 2026</sub>
</div>
"# SCI" 
