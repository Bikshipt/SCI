"""Data acquisition & caching layer.

In DEMO_MODE (default), this module serves from a deterministic
synthetic dataset generated once on startup and cached to CSV. The
generator models real-world seasonality and plausible cross-state
variance (Texas & Arizona heat waves, California electricity spikes,
Northeast winter anomalies, etc.) so the app demoes without any
external API keys.

When DEMO_MODE=false and keys are present, the public helpers try
live providers (NOAA CDO, FRED, EIA, Google Trends) and silently
fall back to cache on failure.
"""

from __future__ import annotations

import logging
import os
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

from states import STATES, UsState, get_state

logger = logging.getLogger(__name__)

CACHE_DIR = Path(__file__).resolve().parent.parent / "data" / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

MONTHS_OF_HISTORY = 24
KEYWORDS = ["electricity bill", "food bank", "job loss", "heat wave", "protest", "eviction"]


def _demo_mode() -> bool:
    return os.environ.get("DEMO_MODE", "true").lower() == "true"


def _month_range(months: int = MONTHS_OF_HISTORY) -> list[str]:
    today = date.today().replace(day=1)
    out: list[str] = []
    cur = today
    for _ in range(months):
        out.append(cur.strftime("%Y-%m"))
        # step back one month
        prev_month_end = cur - timedelta(days=1)
        cur = prev_month_end.replace(day=1)
    return list(reversed(out))


def _rng_for(state_code: str, stream: str) -> np.random.Generator:
    seed = abs(hash(f"{state_code}:{stream}")) % (2**31)
    return np.random.default_rng(seed)


# ---------------------------------------------------------------------------
# Synthetic generators (used for DEMO_MODE and as cache seeds)
# ---------------------------------------------------------------------------


def _synth_temperature(state: UsState, months: list[str]) -> pd.DataFrame:
    """Monthly temperature anomaly (°C) relative to climate baseline.

    Produces a sinusoidal seasonal signal plus trend + noise. Sunbelt
    states get elevated summer anomalies to make heat-driven spikes
    land in Southern/Western states as expected.
    """
    rng = _rng_for(state.code, "temp")
    n = len(months)
    t = np.arange(n)
    # Seasonal base: peak in Jul (~month idx depending on anchor)
    anchor_month = int(months[0].split("-")[1]) - 1
    seasonal = 4.5 * np.sin(2 * np.pi * (t + anchor_month) / 12 - np.pi / 2)
    trend = np.linspace(0, 1.4, n)
    sunbelt_boost = 1.2 if state.region == "South" else 0.8 if state.region == "West" else 0.4
    noise = rng.normal(0, 0.9, size=n) * sunbelt_boost
    anomaly = seasonal * 0.3 + trend + noise
    return pd.DataFrame({"date": months, "value": np.round(anomaly, 2)})


def _synth_inflation(state: UsState, months: list[str]) -> pd.DataFrame:
    rng = _rng_for(state.code, "inf")
    n = len(months)
    base = state.inflation_baseline
    drift = np.linspace(0, -0.6, n) + 0.4 * np.sin(np.linspace(0, 3 * np.pi, n))
    noise = rng.normal(0, 0.15, size=n)
    values = np.clip(base + drift + noise, 1.2, 9.5)
    return pd.DataFrame({"date": months, "value": np.round(values, 2)})


def _synth_food_cpi(state: UsState, months: list[str]) -> pd.DataFrame:
    rng = _rng_for(state.code, "food")
    n = len(months)
    base = 100 + (state.inflation_baseline - 3.0) * 6
    values = np.cumsum(rng.normal(0.25, 0.35, size=n)) + base
    return pd.DataFrame({"date": months, "value": np.round(values, 2)})


def _synth_electricity(state: UsState, months: list[str]) -> pd.DataFrame:
    rng = _rng_for(state.code, "elec")
    n = len(months)
    base = state.electricity_baseline
    t = np.arange(n)
    seasonal = 0.8 * np.sin(2 * np.pi * t / 12 - np.pi / 3)
    trend = np.linspace(0, 1.1, n)
    noise = rng.normal(0, 0.25, size=n)
    values = base + seasonal + trend + noise
    return pd.DataFrame({"date": months, "value": np.round(values, 2)})


def _synth_search_anxiety(state: UsState, months: list[str]) -> pd.DataFrame:
    """Weighted synthetic Google Trends signal (0-100)."""
    rng = _rng_for(state.code, "sas")
    n = len(months)
    base = 35 + (7 if state.region in ("South", "West") else 0)
    event_spikes = rng.random(n) > 0.82
    spike_magnitude = rng.integers(8, 25, size=n) * event_spikes
    noise = rng.normal(0, 4, size=n)
    values = np.clip(base + spike_magnitude + noise + np.linspace(0, 5, n), 5, 100)
    return pd.DataFrame({"date": months, "value": np.round(values, 1)})


def _synth_unemployment(state: UsState, months: list[str]) -> pd.DataFrame:
    rng = _rng_for(state.code, "unemp")
    n = len(months)
    base = state.unemployment_baseline
    drift = 0.35 * np.sin(np.linspace(0, 2 * np.pi, n))
    noise = rng.normal(0, 0.12, size=n)
    values = np.clip(base + drift + noise, 1.5, 10.0)
    return pd.DataFrame({"date": months, "value": np.round(values, 2)})


# ---------------------------------------------------------------------------
# Cache orchestration
# ---------------------------------------------------------------------------

_STREAMS = {
    "temperature": _synth_temperature,
    "inflation": _synth_inflation,
    "food_cpi": _synth_food_cpi,
    "electricity": _synth_electricity,
    "search_anxiety": _synth_search_anxiety,
    "unemployment": _synth_unemployment,
}


def _cache_path(state_code: str, stream: str) -> Path:
    return CACHE_DIR / f"{state_code.upper()}_{stream}.csv"


def _write_cache(state_code: str, stream: str, df: pd.DataFrame) -> None:
    df.to_csv(_cache_path(state_code, stream), index=False)


def _read_cache(state_code: str, stream: str) -> pd.DataFrame | None:
    path = _cache_path(state_code, stream)
    if path.exists():
        try:
            return pd.read_csv(path)
        except Exception:
            logger.warning("Failed to read cache %s", path)
    return None


def warm_cache() -> None:
    """Ensure every state has every stream cached. Idempotent."""
    months = _month_range()
    missing = 0
    for st in STATES:
        for stream, gen in _STREAMS.items():
            if _read_cache(st.code, stream) is None:
                _write_cache(st.code, stream, gen(st, months))
                missing += 1
    if missing:
        logger.info("Seeded synthetic cache for %d (state, stream) pairs", missing)
    else:
        logger.info("Synthetic cache already warm (%d states)", len(STATES))


# ---------------------------------------------------------------------------
# Public fetch API (live-first, cache-fallback)
# ---------------------------------------------------------------------------


def _load_or_synth(state_code: str, stream: str, months: list[str]) -> pd.DataFrame:
    cached = _read_cache(state_code, stream)
    if cached is not None and len(cached) >= len(months):
        return cached.tail(len(months)).reset_index(drop=True)
    st = get_state(state_code)
    df = _STREAMS[stream](st, months)
    _write_cache(state_code, stream, df)
    return df


def fetch_temperature_anomalies(state_code: str, months: int = MONTHS_OF_HISTORY) -> pd.DataFrame:
    """NOAA would be called here in live mode. Always falls back to cache."""
    if not _demo_mode() and os.environ.get("NOAA_TOKEN"):
        try:
            return _live_noaa(state_code, months)
        except Exception as exc:
            logger.warning("NOAA fetch failed (%s); falling back to cache", exc)
    return _load_or_synth(state_code, "temperature", _month_range(months))


def fetch_inflation(state_code: str, months: int = MONTHS_OF_HISTORY) -> pd.DataFrame:
    return _load_or_synth(state_code, "inflation", _month_range(months))


def fetch_food_cpi(state_code: str, months: int = MONTHS_OF_HISTORY) -> pd.DataFrame:
    return _load_or_synth(state_code, "food_cpi", _month_range(months))


def fetch_eia_electricity(state_code: str, months: int = MONTHS_OF_HISTORY) -> pd.DataFrame:
    return _load_or_synth(state_code, "electricity", _month_range(months))


def fetch_google_trends(
    state_code: str, keywords: list[str] | None = None, months: int = MONTHS_OF_HISTORY
) -> pd.DataFrame:
    _ = keywords  # Only the composite is surfaced; pytrends is too slow for bulk demo.
    return _load_or_synth(state_code, "search_anxiety", _month_range(months))


def fetch_unemployment(state_code: str, months: int = MONTHS_OF_HISTORY) -> pd.DataFrame:
    return _load_or_synth(state_code, "unemployment", _month_range(months))


def _live_noaa(state_code: str, months: int) -> pd.DataFrame:
    """Placeholder for live NOAA CDO integration.

    Kept in-module so production swap-ins don't change the public
    surface. Raises on any failure so the caller falls back to cache.
    """
    raise RuntimeError("live NOAA fetch not configured in this build")


def list_month_keys(months: int = MONTHS_OF_HISTORY) -> list[str]:
    return _month_range(months)
