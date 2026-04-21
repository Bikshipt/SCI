"""Counterfactual scenario simulator.

Takes the current feature snapshot for a state, applies the slider
deltas from the UI, re-runs the model + SHAP, and returns the new
score + driver breakdown + a deterministic natural-language
explanation.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from services import explainer, feature_engineer, model
from states import get_state

router = APIRouter()


class SimulateRequest(BaseModel):
    state: str = Field(..., min_length=2, max_length=2)
    temperature_delta: float = Field(0.0, ge=-3, le=5)
    inflation_rate: float = Field(3.2, ge=0, le=15)
    electricity_multiplier: float = Field(1.0, ge=0.5, le=2.5)
    unemployment_accel: float = Field(0.0, ge=-2, le=5)
    search_multiplier: float = Field(1.0, ge=0.5, le=3.0)


def _explain(
    state_name: str,
    original: float,
    simulated: float,
    original_drivers: list[dict[str, Any]],
    new_drivers: list[dict[str, Any]],
    req: SimulateRequest,
) -> str:
    delta = simulated - original
    if abs(delta) < 0.5:
        verb = "holds steady"
    elif delta > 0:
        verb = "climbs"
    else:
        verb = "eases"

    top_new = new_drivers[0] if new_drivers else None
    top_old = original_drivers[0] if original_drivers else None

    knobs = []
    if req.temperature_delta > 0.1:
        knobs.append(f"temperature +{req.temperature_delta:.1f}°C")
    elif req.temperature_delta < -0.1:
        knobs.append(f"temperature {req.temperature_delta:.1f}°C")
    if abs(req.electricity_multiplier - 1.0) > 0.05:
        knobs.append(f"electricity ×{req.electricity_multiplier:.2f}")
    if abs(req.search_multiplier - 1.0) > 0.05:
        knobs.append(f"search anxiety ×{req.search_multiplier:.2f}")
    if req.inflation_rate > 3.5 or req.inflation_rate < 2.5:
        knobs.append(f"inflation at {req.inflation_rate:.1f}%")
    if abs(req.unemployment_accel) > 0.1:
        knobs.append(f"unemployment accel {req.unemployment_accel:+.1f}")
    knob_text = ", ".join(knobs) if knobs else "no material input change"

    new_factor_text = (
        f"The dominant risk factor is now {top_new['label']} ({top_new['contribution']:.0f}%)"
        if top_new
        else "No single dominant factor emerged"
    )
    swap_text = ""
    if top_new and top_old and top_new["factor"] != top_old["factor"]:
        swap_text = f", displacing {top_old['label']} as the primary driver"

    return (
        f"With {knob_text}, the SCI for {state_name} {verb} from "
        f"{original:.1f} to {simulated:.1f} ({delta:+.1f}). "
        f"{new_factor_text}{swap_text}."
    )


@router.post("")
def simulate(req: SimulateRequest) -> dict[str, Any]:
    try:
        st = get_state(req.state)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    fm = feature_engineer.build_feature_matrix(st.code)
    latest = fm.iloc[-1].copy()

    # Capture pre-simulation baseline
    original_score = float(model.predict_from_row(latest))
    original_drivers = explainer.top_drivers(latest)

    # Apply simulator deltas to the latest row.
    adjusted = latest.copy()
    adjusted["temperature"] = adjusted["temperature"] + req.temperature_delta
    adjusted["inflation"] = req.inflation_rate
    adjusted["electricity"] = adjusted["electricity"] * req.electricity_multiplier
    adjusted["unemployment"] = max(0.5, adjusted["unemployment"] + req.unemployment_accel)
    adjusted["search_anxiety"] = min(100.0, adjusted["search_anxiety"] * req.search_multiplier)

    # Recompute downstream synthetic features from adjusted raw values.
    adjusted["TEPI"] = (adjusted["temperature"] / 5.0) * (adjusted["electricity"] / 14.0)
    adjusted["SAS"] = adjusted["search_anxiety"]
    ua_base = float(latest.get("UA", 0.0))
    adjusted["UA"] = ua_base + req.unemployment_accel * 0.25
    adjusted["IAM"] = adjusted["food_cpi"] * (adjusted["SAS"] / 100.0)

    simulated_score = float(model.predict_from_row(adjusted))
    new_drivers = explainer.top_drivers(adjusted)

    return {
        "originalScore": round(original_score, 2),
        "simulatedScore": round(simulated_score, 2),
        "delta": round(simulated_score - original_score, 2),
        "originalDrivers": original_drivers,
        "newDrivers": new_drivers,
        "explanationText": _explain(
            st.name, original_score, simulated_score, original_drivers, new_drivers, req
        ),
    }
