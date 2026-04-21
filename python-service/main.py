"""
Silent Collapse Index - FastAPI ML service entry point.

Boots three subsystems on startup:
  1. Deterministic synthetic data cache (24 months, all 50 states + DC).
  2. XGBoost SCI regressor (trained on synthetic data if no .pkl present).
  3. SHAP TreeExplainer bound to the loaded model.

Routers expose the six JSON endpoints consumed by the Express sidecar.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import data, health, sci, simulate
from services import data_fetcher, model

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s :: %(message)s",
)
logger = logging.getLogger("sci.main")


@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info("SCI service starting up")
    data_fetcher.warm_cache()
    model.ensure_model()
    logger.info("SCI service ready")
    yield
    logger.info("SCI service shutting down")


app = FastAPI(
    title="Silent Collapse Index ML Service",
    description=(
        "Fuses climate, economic, and behavioral streams into a 0-100 "
        "Societal Stress Score per US state, with explainability and "
        "counterfactual simulation."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sci.router, prefix="/sci", tags=["sci"])
app.include_router(simulate.router, prefix="/simulate", tags=["simulate"])
app.include_router(data.router, prefix="/data", tags=["data"])
app.include_router(health.router, prefix="/health", tags=["health"])


@app.get("/")
def root():
    return {
        "service": "silent-collapse-index",
        "version": "1.0.0",
        "docs": "/docs",
        "endpoints": [
            "/sci/all",
            "/sci/{state}",
            "/sci/history/{state}",
            "/simulate",
            "/data/raw/{state}",
            "/health",
        ],
    }
