"""Shared scenario runner for the report and interactive application."""
import pandas as pd
from .analytics import capacity, intervals
from .optimization import optimize, sensitivity
from .simulation import experiment


def compare(c: dict) -> dict:
    """Simulate both designs and retain the replication pairing."""
    plan, costs = optimize(c)
    runs, stations, design = {}, {}, {}
    for name, factory in [("Baseline", c), ("Optimized", plan)]:
        runs[name], stations[name] = experiment(factory)
        design[name] = capacity(factory)
    stats = {name: intervals(data) for name, data in runs.items()}
    stats["Change"] = intervals(runs["Optimized"] - runs["Baseline"])
    return dict(runs=pd.concat(runs, names=["scenario", "replication"]),
                stations=pd.concat(stations, names=["scenario", "station"]),
                design=pd.concat(design, names=["scenario", "station"]),
                summary=pd.concat(stats, names=["scenario", "metric"]),
                costs=costs, frontier=sensitivity(c))
