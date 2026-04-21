"""Response composition helpers.

Given a state's feature matrix, produces the JSON-ready dicts that
the four routers surface. Centralized so /sci/all, /sci/{state}, and
/simulate stay consistent.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from services import explainer, feature_engineer, lag_analyzer, model
from states import get_state

CRITICAL = 80
HIGH = 60
MODERATE = 30


def _risk_level(score: float) -> str:
    if score >= CRITICAL:
        return "critical"
    if score >= HIGH:
        return "high"
    if score >= MODERATE:
        return "moderate"
    return "stable"


def _trend(history_scores: list[float]) -> tuple[str, float]:
    if len(history_scores) < 2:
        return "stable", 0.0
    last = history_scores[-1]
    prev = history_scores[-2]
    delta = round(last - prev, 2)
    if delta > 1.5:
        return "rising", delta
    if delta < -1.5:
        return "falling", delta
    return "stable", delta


def _ts(df: pd.DataFrame, col: str) -> list[dict[str, Any]]:
    return [
        {"date": str(row["date"]), "value": round(float(row[col]), 3)}
        for _, row in df.iterrows()
    ]


def score_state_core(state_code: str) -> dict[str, Any]:
    """Return the minimal {score, trend, drivers} payload used by /sci/all."""
    state = get_state(state_code)
    fm = feature_engineer.build_feature_matrix(state_code)
    preds = model.predict_from_matrix(fm)
    current_score = float(preds[-1])
    history = [round(float(p), 2) for p in preds]
    trend_dir, trend_delta = _trend(history)
    drivers = explainer.top_drivers(fm.iloc[-1])[:5]
    return {
        "state": state.name,
        "stateCode": state.code,
        "score": round(current_score, 2),
        "riskLevel": _risk_level(current_score),
        "trend": trend_dir,
        "trendDelta": trend_delta,
        "keyDrivers": drivers,
        "lastUpdated": str(fm["date"].iloc[-1]),
    }


def score_state_detailed(state_code: str, history_months: int = 6) -> dict[str, Any]:
    state = get_state(state_code)
    fm = feature_engineer.build_feature_matrix(state_code)
    preds = model.predict_from_matrix(fm)
    current_score = float(preds[-1])
    trend_dir, trend_delta = _trend([float(p) for p in preds])

    recent_fm = fm.tail(history_months).reset_index(drop=True)
    recent_preds = preds[-history_months:]
    history = [
        {
            "month": str(row["date"]),
            "score": round(float(recent_preds[i]), 2),
            "riskLevel": _risk_level(float(recent_preds[i])),
        }
        for i, (_, row) in enumerate(recent_fm.iterrows())
    ]

    raw_features = {
        "temperature": _ts(fm, "temperature"),
        "inflation": _ts(fm, "inflation"),
        "foodCpi": _ts(fm, "food_cpi"),
        "electricity": _ts(fm, "electricity"),
        "searchAnxiety": _ts(fm, "search_anxiety"),
        "unemployment": _ts(fm, "unemployment"),
    }
    synthetic_features = {
        "tepi": _ts(fm, "TEPI"),
        "sas": _ts(fm, "SAS"),
        "ua": _ts(fm, "UA"),
        "iam": _ts(fm, "IAM"),
    }

    lag_insights = lag_analyzer.compute_lag_insights(fm)
    shap_payload = explainer.shap_payload(fm.iloc[-1])
    drivers = explainer.top_drivers(fm.iloc[-1])

    events = _notable_events(fm, preds)

    return {
        "state": state.name,
        "stateCode": state.code,
        "score": round(current_score, 2),
        "riskLevel": _risk_level(current_score),
        "trend": trend_dir,
        "trendDelta": trend_delta,
        "keyDrivers": drivers,
        "lastUpdated": str(fm["date"].iloc[-1]),
        "history": history,
        "rawFeatures": raw_features,
        "syntheticFeatures": synthetic_features,
        "shapValues": shap_payload,
        "lagInsights": lag_insights,
        "events": events,
    }


def _notable_events(fm: pd.DataFrame, preds: np.ndarray) -> list[dict[str, Any]]:
    """Label a handful of notable months so the deep-dive chart has
    real callout annotations (spec: 'Aug 2023: Heat emergency declared')."""
    events: list[dict[str, Any]] = []
    if len(preds) == 0:
        return events

    max_idx = int(np.argmax(preds))
    events.append(
        {
            "date": str(fm["date"].iloc[max_idx]),
            "label": f"Peak SCI {preds[max_idx]:.1f} - compound stress crest",
            "category": "social",
        }
    )

    temp_max = int(fm["temperature"].idxmax())
    if fm["temperature"].iloc[temp_max] > 2:
        events.append(
            {
                "date": str(fm["date"].iloc[temp_max]),
                "label": f"Heat anomaly peak (+{fm['temperature'].iloc[temp_max]:.1f}°C)",
                "category": "climate",
            }
        )

    elec_max = int(fm["electricity"].idxmax())
    events.append(
        {
            "date": str(fm["date"].iloc[elec_max]),
            "label": f"Electricity cost crest ({fm['electricity'].iloc[elec_max]:.1f}¢/kWh)",
            "category": "economic",
        }
    )

    # dedupe by date
    seen = set()
    unique = []
    for e in events:
        if e["date"] in seen:
            continue
        seen.add(e["date"])
        unique.append(e)
    return unique
