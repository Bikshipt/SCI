"""Feature engineering: raw streams -> synthetic stress indices.

All functions are pure and operate on dated DataFrames aligned by
`date` (YYYY-MM). The composite feature matrix returned by
`build_feature_matrix` is what the XGBoost model consumes.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from services import data_fetcher


def _align(*frames: pd.DataFrame) -> pd.DataFrame:
    merged = frames[0].rename(columns={"value": "v0"})
    for i, f in enumerate(frames[1:], start=1):
        merged = merged.merge(f.rename(columns={"value": f"v{i}"}), on="date", how="inner")
    return merged


def _zscore(series: pd.Series) -> pd.Series:
    mu = series.mean()
    sd = series.std(ddof=0)
    if sd == 0 or np.isnan(sd):
        return pd.Series(np.zeros(len(series)), index=series.index)
    return (series - mu) / sd


def compute_tepi(temp_df: pd.DataFrame, electricity_df: pd.DataFrame) -> pd.DataFrame:
    """Thermal-Economic Pressure Index = z(temp_anom) * z(electricity)."""
    merged = _align(temp_df, electricity_df)
    tepi = _zscore(merged["v0"]) * _zscore(merged["v1"])
    return pd.DataFrame({"date": merged["date"], "value": np.round(tepi, 3)})


def compute_sas(trends_df: pd.DataFrame) -> pd.DataFrame:
    """Search Anxiety Score - already normalized 0-100 at fetch time."""
    return pd.DataFrame({"date": trends_df["date"], "value": np.round(trends_df["value"], 2)})


def compute_unemployment_accel(unemployment_df: pd.DataFrame) -> pd.DataFrame:
    """Month-over-month acceleration of the unemployment rate."""
    s = unemployment_df["value"].astype(float)
    diff = s.diff().fillna(0.0)
    accel = diff.diff().fillna(0.0)
    return pd.DataFrame({"date": unemployment_df["date"], "value": np.round(accel, 3)})


def compute_iam(food_cpi_df: pd.DataFrame, sas_series: pd.DataFrame) -> pd.DataFrame:
    """Inflation-Anxiety Multiplier = food_cpi * (sas / 100)."""
    merged = _align(food_cpi_df, sas_series)
    iam = merged["v0"] * (merged["v1"] / 100.0)
    return pd.DataFrame({"date": merged["date"], "value": np.round(iam, 3)})


def build_feature_matrix(state_code: str, months: int = 24) -> pd.DataFrame:
    """Assemble every raw + synthetic feature for one state by month."""
    temp = data_fetcher.fetch_temperature_anomalies(state_code, months)
    infl = data_fetcher.fetch_inflation(state_code, months)
    food = data_fetcher.fetch_food_cpi(state_code, months)
    elec = data_fetcher.fetch_eia_electricity(state_code, months)
    sas_raw = data_fetcher.fetch_google_trends(state_code, months=months)
    unemp = data_fetcher.fetch_unemployment(state_code, months)

    tepi = compute_tepi(temp, elec)
    sas = compute_sas(sas_raw)
    ua = compute_unemployment_accel(unemp)
    iam = compute_iam(food, sas)

    frames = {
        "temperature": temp,
        "inflation": infl,
        "food_cpi": food,
        "electricity": elec,
        "search_anxiety": sas_raw,
        "unemployment": unemp,
        "TEPI": tepi,
        "SAS": sas,
        "UA": ua,
        "IAM": iam,
    }

    base = frames["temperature"][["date"]].copy()
    for name, df in frames.items():
        base = base.merge(df.rename(columns={"value": name}), on="date", how="inner")
    for col in FEATURE_COLS:
        base[col] = pd.to_numeric(base[col], errors="coerce").fillna(0.0).astype(float)
    return base


FEATURE_COLS = [
    "temperature",
    "inflation",
    "food_cpi",
    "electricity",
    "search_anxiety",
    "unemployment",
    "TEPI",
    "SAS",
    "UA",
    "IAM",
]

MODEL_FEATURE_LABELS = {
    "TEPI": "Thermal-Economic Pressure",
    "SAS": "Search Anxiety",
    "UA": "Unemployment Acceleration",
    "IAM": "Inflation-Anxiety Multiplier",
    "EnergyCPI": "Energy CPI",
}
