"""Build display data from a deterministic replay of a single paired replication."""
from copy import deepcopy
import numpy as np
import pandas as pd
from .simulation import simulate


def observe(c: dict, fleet: list[int], replication: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Count events strictly before day boundaries, matching the model's closing rule."""
    daily, waits = [], []
    for scenario in ("Baseline", "Optimized"):
        factory = deepcopy(c)
        if scenario == "Optimized":
            for row, size in zip(factory["stations"], fleet, strict=True):
                row["machines"] = int(size)
        trace = {}
        simulate(factory, replication, trace=trace)
        days = np.arange(1, c["days"] + 1)
        bounds = days * c["hours"]
        wip = np.searchsorted(trace["arrivals"], bounds) - np.searchsorted(trace["exits"], bounds)
        good = np.searchsorted(trace["exits"][trace["passed"]], bounds)
        daily.append(pd.DataFrame(dict(day=days, wip=wip, good=np.diff(good, prepend=0),
                                       scenario=scenario)))
        waits.append(pd.DataFrame(dict(hours=trace["waits"], scenario=scenario)))
    return pd.concat(daily, ignore_index=True), pd.concat(waits, ignore_index=True)
