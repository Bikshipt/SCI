"""Cross-correlation lag analysis.

For each leading signal (SAS, TEPI, IAM), find the lag (in months,
translated to days) that maximizes Pearson correlation with the
computed SCI series. Surfaces a short natural-language insight per
relationship for the Region Deep Dive page.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from services import feature_engineer, model as model_svc

MAX_LAG_MONTHS = 6
DAYS_PER_MONTH = 30


def _cross_correlation(x: pd.Series, y: pd.Series, max_lag: int) -> tuple[int, float]:
    """Return (best_lag, best_corr) where x leads y by best_lag months."""
    best_lag = 0
    best_corr = 0.0
    for lag in range(1, max_lag + 1):
        if lag >= len(x):
            break
        x_shifted = x.iloc[:-lag].reset_index(drop=True)
        y_aligned = y.iloc[lag:].reset_index(drop=True)
        if x_shifted.std() == 0 or y_aligned.std() == 0:
            continue
        corr = float(np.corrcoef(x_shifted, y_aligned)[0, 1])
        if abs(corr) > abs(best_corr):
            best_corr = corr
            best_lag = lag
    return best_lag, best_corr


def compute_lag_insights(feature_matrix: pd.DataFrame) -> list[dict[str, Any]]:
    if len(feature_matrix) < 6:
        return []
    sci_series = pd.Series(model_svc.predict_from_matrix(feature_matrix))

    signals = [
        ("SAS", "Search Anxiety"),
        ("TEPI", "Thermal-Economic Pressure"),
        ("IAM", "Inflation-Anxiety Multiplier"),
    ]
    insights: list[dict[str, Any]] = []
    for key, label in signals:
        lag_months, corr = _cross_correlation(feature_matrix[key], sci_series, MAX_LAG_MONTHS)
        if lag_months == 0 or abs(corr) < 0.2:
            continue
        direction = "precedes" if corr > 0 else "inversely precedes"
        insights.append(
            {
                "leadingSignal": key,
                "target": "SCI",
                "lagDays": lag_months * DAYS_PER_MONTH,
                "correlation": round(corr, 3),
                "description": (
                    f"{label} {direction} SCI movements by ~{lag_months * DAYS_PER_MONTH} days "
                    f"(r={corr:+.2f})."
                ),
            }
        )
    insights.sort(key=lambda d: abs(d["correlation"]), reverse=True)
    return insights
