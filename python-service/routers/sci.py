"""SCI scoring endpoints.

GET /sci/all          -> every state for a given month + summary stats
GET /sci/{state}      -> one state, full detail
GET /sci/history/{state} -> month-by-month score series
GET /sci/alerts       -> states above a threshold
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query

from services import feature_engineer, model, scoring
from states import STATES, get_state

router = APIRouter()


@router.get("/all")
def sci_all(month: str | None = Query(None)) -> dict[str, Any]:
    _ = month  # Synthetic cache always returns latest month; kept for API parity.
    states = [scoring.score_state_core(st.code) for st in STATES]
    scores = [s["score"] for s in states]
    highest = max(states, key=lambda s: s["score"])
    fastest = max(states, key=lambda s: s["trendDelta"])
    return {
        "month": states[0]["lastUpdated"],
        "states": states,
        "summary": {
            "nationalAverage": round(sum(scores) / len(scores), 2),
            "highestRisk": {
                "state": highest["state"],
                "stateCode": highest["stateCode"],
                "score": highest["score"],
            },
            "fastestRising": {
                "state": fastest["state"],
                "stateCode": fastest["stateCode"],
                "trendDelta": fastest["trendDelta"],
            },
            "redZoneCount": sum(1 for s in scores if s >= 60),
        },
    }


@router.get("/alerts")
def sci_alerts(
    min_score: float = Query(60, ge=0, le=100),
    sort: str = Query("score_desc", pattern="^(score_desc|trend_desc)$"),
) -> dict[str, Any]:
    out: list[dict[str, Any]] = []
    for st in STATES:
        core = scoring.score_state_core(st.code)
        if core["score"] < min_score:
            continue
        fm = feature_engineer.build_feature_matrix(st.code)
        preds = model.predict_from_matrix(fm)
        sparkline = [round(float(v), 2) for v in preds[-12:]]
        primary = core["keyDrivers"][0] if core["keyDrivers"] else None
        out.append(
            {
                "state": core["state"],
                "stateCode": core["stateCode"],
                "score": core["score"],
                "riskLevel": core["riskLevel"],
                "primaryDriver": primary["factor"] if primary else "TEPI",
                "primaryDriverLabel": primary["label"] if primary else "Thermal-Economic Pressure",
                "trend": core["trend"],
                "trendDelta": core["trendDelta"],
                "sparkline": sparkline,
                "region": st.region,
            }
        )
    if sort == "trend_desc":
        out.sort(key=lambda a: a["trendDelta"], reverse=True)
    else:
        out.sort(key=lambda a: a["score"], reverse=True)
    return {"alerts": out, "filters": {"minScore": min_score, "sort": sort}}


@router.get("/history/{state}")
def sci_history(state: str) -> dict[str, Any]:
    try:
        st = get_state(state)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    fm = feature_engineer.build_feature_matrix(st.code)
    preds = model.predict_from_matrix(fm)
    history = [
        {
            "month": str(fm["date"].iloc[i]),
            "score": round(float(preds[i]), 2),
            "riskLevel": scoring._risk_level(float(preds[i])),
        }
        for i in range(len(preds))
    ]
    return {"state": st.name, "stateCode": st.code, "history": history}


@router.get("/{state}")
def sci_state(state: str, history: int = Query(6, ge=1, le=24)) -> dict[str, Any]:
    try:
        st = get_state(state)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return scoring.score_state_detailed(st.code, history_months=history)
