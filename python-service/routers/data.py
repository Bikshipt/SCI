"""Raw & synthetic data streams for the Region Deep Dive charts."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException

from services import feature_engineer, scoring
from states import get_state

router = APIRouter()


@router.get("/raw/{state}")
def raw_streams(state: str) -> dict[str, Any]:
    try:
        st = get_state(state)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    fm = feature_engineer.build_feature_matrix(st.code)
    return {
        "state": st.name,
        "stateCode": st.code,
        "raw": {
            "temperature": scoring._ts(fm, "temperature"),
            "inflation": scoring._ts(fm, "inflation"),
            "foodCpi": scoring._ts(fm, "food_cpi"),
            "electricity": scoring._ts(fm, "electricity"),
            "searchAnxiety": scoring._ts(fm, "search_anxiety"),
            "unemployment": scoring._ts(fm, "unemployment"),
        },
        "synthetic": {
            "tepi": scoring._ts(fm, "TEPI"),
            "sas": scoring._ts(fm, "SAS"),
            "ua": scoring._ts(fm, "UA"),
            "iam": scoring._ts(fm, "IAM"),
        },
    }
