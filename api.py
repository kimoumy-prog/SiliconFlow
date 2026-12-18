"""Local HTTP interface to the audited study and optional event recorder."""
from functools import lru_cache
import json
from threading import Lock

from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, ConfigDict, Field
from siliconflow.config import load
from siliconflow.simulation import simulate
from siliconflow.study import compare

app = FastAPI(title="SiliconFlow", version="2.0.0")
app.add_middleware(GZipMiddleware, minimum_size=1024)
study_lock = Lock()


class Settings(BaseModel):
    """Bounds keep interactive experiments tractable on a local workstation."""
    model_config = ConfigDict(extra="forbid", frozen=True, strict=True, allow_inf_nan=False)
    budget: float = Field(ge=0, le=10000)
    days: int = Field(ge=1, le=90)
    demand: int = Field(ge=1, le=50)
    replications: int = Field(ge=2, le=30)
    seed: int = Field(ge=0, le=999999)


@app.get("/api/config")
def defaults() -> dict:
    return load()


@lru_cache(maxsize=6)
def solve(params: Settings, source: str) -> dict:
    factory = {**json.loads(source), **params.model_dump()}
    result = compare(factory)
    payload = {"config": factory, "costs": result.pop("costs")}
    for name, frame in result.items():
        payload[name] = json.loads(frame.reset_index().to_json(orient="records", double_precision=15))
    return payload


@app.post("/api/study")
def study(params: Settings) -> dict:
    """Keep SCIP solves serial and invalidate the cache on YAML changes."""
    try:
        with study_lock:
            return solve(params, json.dumps(load(), sort_keys=True))
    except (ValueError, ArithmeticError, RuntimeError) as exc:
        raise HTTPException(422, str(exc)) from exc


@app.post("/api/replay")
def replay(params: Settings, optimized: bool = True, replication: int = 0) -> dict:
    if not 0 <= replication < params.replications:
        raise HTTPException(422, "Choose a replication within the study.")
    data = study(params)
    factory = {**data["config"]}
    name = "Optimized" if optimized else "Baseline"
    factory["stations"] = [dict(s, machines=d["machines"]) for s, d in zip(
        factory["stations"], [d for d in data["design"] if d["scenario"] == name], strict=True)]
    events = []
    metrics, _ = simulate(factory, replication, events=events)
    return {"events": events, "good": metrics["good"], "closing": metrics["end_wip"]}
