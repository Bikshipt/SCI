"""XGBoost SCI regressor + on-startup training.

Training data is bootstrapped from the synthetic cache so the service
can come up with a working model on a fresh clone. Once trained, the
model and its SHAP explainer are persisted to `/models/sci_model.pkl`
for fast warm starts.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

from services import feature_engineer
from states import STATES

logger = logging.getLogger(__name__)

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)
MODEL_PATH = MODEL_DIR / "sci_model.pkl"

FEATURE_COLS = feature_engineer.FEATURE_COLS

_cached: dict[str, Any] = {"model": None, "version": None}


def _synthetic_label(row: pd.Series) -> float:
    """Analytic SCI label used only for bootstrap training.

    The real model learns this mapping from data, but we need a
    consistent target function so the synthetic training set has
    signal. Weights are calibrated to keep scores in 0-100.
    """
    t = row.get("temperature", 0.0)
    infl = row.get("inflation", 3.0)
    food = row.get("food_cpi", 100.0)
    elec = row.get("electricity", 14.0)
    sas = row.get("search_anxiety", 40.0)
    unemp = row.get("unemployment", 3.5)
    tepi = row.get("TEPI", 0.0)
    ua = row.get("UA", 0.0)
    iam = row.get("IAM", 40.0)

    score = (
        0.12 * (t + 3) * 5
        + 0.10 * (infl - 2) * 8
        + 0.08 * (food - 95) * 1.1
        + 0.10 * (elec - 10) * 1.6
        + 0.20 * sas
        + 0.08 * (unemp - 2) * 6
        + 0.12 * (tepi + 2) * 8
        + 0.05 * (ua + 0.5) * 20
        + 0.15 * (iam - 30) * 0.7
    )
    return float(np.clip(score, 0, 100))


def _build_training_set() -> tuple[pd.DataFrame, pd.Series]:
    frames = []
    for st in STATES:
        fm = feature_engineer.build_feature_matrix(st.code)
        fm["state_code"] = st.code
        frames.append(fm)
    all_df = pd.concat(frames, ignore_index=True)
    labels = all_df.apply(_synthetic_label, axis=1)
    # Add mild stochastic residual so the model has to learn, not memorize.
    rng = np.random.default_rng(42)
    labels = labels + rng.normal(0, 2.5, size=len(labels))
    labels = labels.clip(0, 100)
    return all_df[FEATURE_COLS].copy(), labels


def ensure_model() -> xgb.XGBRegressor:
    if _cached["model"] is not None:
        return _cached["model"]
    if MODEL_PATH.exists() and os.environ.get("RETRAIN_ON_BOOT") != "true":
        try:
            model = joblib.load(MODEL_PATH)
            logger.info("Loaded cached SCI model from %s", MODEL_PATH)
            _cached["model"] = model
            _cached["version"] = getattr(model, "sci_version", "cached")
            return model
        except Exception as exc:
            logger.warning("Failed to load cached model (%s); retraining", exc)

    logger.info("Training SCI XGBoost regressor on synthetic bootstrap set...")
    X, y = _build_training_set()
    model = xgb.XGBRegressor(
        n_estimators=220,
        max_depth=5,
        learning_rate=0.07,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="reg:squarederror",
        random_state=7,
        tree_method="hist",
    )
    model.fit(X, y)
    model.sci_version = "synthetic-1.0.0"
    joblib.dump(model, MODEL_PATH)
    _cached["model"] = model
    _cached["version"] = model.sci_version
    logger.info("SCI model trained and persisted to %s", MODEL_PATH)
    return model


def model_version() -> str:
    ensure_model()
    return _cached["version"] or "unknown"


def predict_from_row(features: pd.Series) -> float:
    model = ensure_model()
    X = pd.DataFrame([[float(features[c]) for c in FEATURE_COLS]], columns=FEATURE_COLS)
    return float(np.clip(model.predict(X)[0], 0, 100))


def predict_from_matrix(features: pd.DataFrame) -> np.ndarray:
    model = ensure_model()
    preds = model.predict(features[FEATURE_COLS])
    return np.clip(preds, 0, 100)
