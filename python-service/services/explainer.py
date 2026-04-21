"""SHAP explainability + driver-contribution derivation.

Produces two consumer-facing outputs:
  1. `shap_values(row)` - raw per-feature SHAP attributions for one month.
  2. `top_drivers(row)` - the 5 spec-defined drivers (TEPI/SAS/UA/IAM/
     EnergyCPI) ranked by absolute SHAP contribution and normalized to
     a 0-100% impact weight.
"""

from __future__ import annotations

import logging
from typing import Any

import numpy as np
import pandas as pd

try:
    import shap as _shap  # type: ignore

    _SHAP_AVAILABLE = True
except Exception as _exc:  # pragma: no cover - env-specific
    _shap = None  # type: ignore
    _SHAP_AVAILABLE = False
    logging.getLogger(__name__).warning(
        "shap unavailable (%s); falling back to XGBoost feature contributions", _exc
    )

from services import feature_engineer, model as model_svc

SPEC_DRIVER_MAP: dict[str, list[str]] = {
    "TEPI": ["TEPI"],
    "SAS": ["SAS", "search_anxiety"],
    "UA": ["UA", "unemployment"],
    "IAM": ["IAM", "inflation", "food_cpi"],
    "EnergyCPI": ["electricity"],
}

_cached: dict[str, Any] = {"explainer": None, "base_value": None}


def _get_explainer():
    if _cached["explainer"] is None:
        model = model_svc.ensure_model()
        if _SHAP_AVAILABLE and _shap is not None:
            _cached["explainer"] = _shap.TreeExplainer(model)
            _cached["base_value"] = float(_cached["explainer"].expected_value)
        else:
            _cached["explainer"] = "fallback"
            _cached["base_value"] = 50.0
    return _cached["explainer"]


def _row_frame(row: pd.Series) -> pd.DataFrame:
    """Coerce a single row into a clean float64 single-row frame."""
    cols = feature_engineer.FEATURE_COLS
    return pd.DataFrame([[float(row[c]) for c in cols]], columns=cols)


def _fallback_contributions(row: pd.Series) -> dict[str, float]:
    """XGBoost native pred_contribs: exact Shapley decomposition for tree models.

    Used when the `shap` package can't be imported (e.g. broken numba
    install). Returns the same per-feature contribution dict as
    `TreeExplainer.shap_values` would.
    """
    import xgboost as xgb  # local import so module load doesn't require xgboost in shap path

    model = model_svc.ensure_model()
    X = _row_frame(row)
    booster = model.get_booster()
    dmat = xgb.DMatrix(X)
    contribs = booster.predict(dmat, pred_contribs=True)[0]
    feat_contribs = contribs[:-1]
    _cached["base_value"] = float(contribs[-1])
    return {col: float(v) for col, v in zip(feature_engineer.FEATURE_COLS, feat_contribs)}


def shap_for_row(row: pd.Series) -> dict[str, float]:
    explainer = _get_explainer()
    if explainer == "fallback":
        return _fallback_contributions(row)
    X = _row_frame(row)
    values = explainer.shap_values(X)[0]
    return {col: float(v) for col, v in zip(feature_engineer.FEATURE_COLS, values)}


def base_value() -> float:
    _get_explainer()
    return float(_cached["base_value"] or 0.0)


def top_drivers(row: pd.Series) -> list[dict[str, Any]]:
    """Return ordered list of spec-defined drivers with % contribution."""
    shap_map = shap_for_row(row)

    # Aggregate raw SHAP into the 5 spec driver buckets.
    agg: dict[str, float] = {}
    for spec_key, feats in SPEC_DRIVER_MAP.items():
        agg[spec_key] = sum(shap_map.get(f, 0.0) for f in feats)

    total_abs = sum(abs(v) for v in agg.values()) or 1.0
    drivers: list[dict[str, Any]] = []
    for spec_key, raw in agg.items():
        contribution = round(abs(raw) / total_abs * 100, 1)
        direction = "increasing" if raw > 0.1 else "decreasing" if raw < -0.1 else "stable"
        # Source value for the driver's feature family
        if spec_key == "TEPI":
            value = float(row.get("TEPI", 0.0))
        elif spec_key == "SAS":
            value = float(row.get("SAS", row.get("search_anxiety", 0.0)))
        elif spec_key == "UA":
            value = float(row.get("UA", 0.0))
        elif spec_key == "IAM":
            value = float(row.get("IAM", 0.0))
        else:
            value = float(row.get("electricity", 0.0))
        drivers.append(
            {
                "factor": spec_key,
                "label": feature_engineer.MODEL_FEATURE_LABELS[spec_key],
                "contribution": contribution,
                "value": round(value, 2),
                "direction": direction,
                "shap": round(raw, 3),
            }
        )
    drivers.sort(key=lambda d: d["contribution"], reverse=True)
    return drivers


def shap_payload(row: pd.Series) -> dict[str, Any]:
    drivers = top_drivers(row)
    return {
        "baseValue": round(base_value(), 2),
        "features": [
            {
                "factor": d["factor"],
                "label": d["label"],
                "value": d["value"],
                "shap": d["shap"],
            }
            for d in drivers
        ],
    }
