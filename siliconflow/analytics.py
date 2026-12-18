"""Capacity and replication statistics."""
import pandas as pd
from scipy.stats import t


def capacity(c: dict) -> pd.DataFrame:
    """Gross design rates and expected productive capacity per day."""
    frame = pd.DataFrame(c["stations"]).set_index("name")
    frame["nominal"] = frame.machines * c["hours"] / frame.time
    frame["required_load"] = c["demand"] / frame.nominal
    frame["coverage"] = frame.nominal / c["demand"]
    frame["constraint"] = frame.nominal == frame.nominal.min()
    frame["effective"] = frame.nominal / (
        1 + c["repair"] / c["mtbf"] + c["pm_duration"] / c["pm_interval"]
    )
    return frame


def intervals(runs: pd.DataFrame) -> pd.DataFrame:
    """Two-sided 95% Student intervals across independent runs."""
    mean = runs.mean()
    delta = runs.sem() * t.ppf(.975, runs.count() - 1)
    return pd.DataFrame({"mean": mean, "lower": mean - delta, "upper": mean + delta,
                         "n": runs.count(), "se": runs.sem()})
