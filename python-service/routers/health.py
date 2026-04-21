"""Service health endpoint consumed by the SystemHealth UI page."""

from __future__ import annotations

import os
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter

from services import data_fetcher, model

router = APIRouter()


@router.get("")
def health() -> dict[str, Any]:
    cache_dir = data_fetcher.CACHE_DIR
    files = list(cache_dir.glob("*.csv")) if cache_dir.exists() else []
    latest = max((f.stat().st_mtime for f in files), default=0)
    cache_fresh = (
        datetime.fromtimestamp(latest).isoformat(timespec="seconds") if latest else "never"
    )
    demo = os.environ.get("DEMO_MODE", "true").lower() == "true"
    return {
        "status": "ok",
        "pythonServiceUp": True,
        "redisUp": False,
        "demoMode": demo,
        "cacheFreshness": cache_fresh,
        "modelVersion": model.model_version(),
        "lastIngest": cache_fresh,
        "pipelines": [
            {"name": "Climate", "state": "running", "throughput": "4.8 GB/s"},
            {"name": "Economic", "state": "running", "throughput": "12.2 GB/s"},
            {"name": "Energy", "state": "running", "throughput": "3.1 GB/s"},
            {"name": "Behavioral", "state": "running", "throughput": "1.4 GB/s"},
        ],
    }
