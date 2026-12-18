"""Factory inputs and validation."""
from pathlib import Path
import math
import yaml

ROOT = Path(__file__).resolve().parents[1]


def load() -> dict:
    """Read the reference factory."""
    return validate(yaml.safe_load((ROOT / "config/factory_config.yaml").read_text()))


def validate(c: dict) -> dict:
    """Reject invalid durations, counts and probabilities."""
    def positive(data: dict, keys: str, minimum: float = 0) -> None:
        for key in keys.split():
            if not math.isfinite(data[key]) or data[key] <= minimum:
                raise ValueError(f"Invalid {key}")

    positive(c, "hours demand days mtbf pm_interval yield_rate")
    for key in "cv repair pm_duration budget seed max_add".split():
        if not 0 <= c[key] < math.inf:
            raise ValueError(f"Invalid {key}")
    if c["yield_rate"] > 1 or c["replications"] < 2:
        raise ValueError("Use yield up to one and at least two replications")
    if not all(type(c[k]) is int for k in ("seed", "replications", "max_add", "demand", "days")):
        raise ValueError("Use integer counts and seed")
    rows = c["stations"]
    if not rows or len({s["name"] for s in rows}) != len(rows):
        raise ValueError("Provide distinct stations")
    for s in rows:
        positive(s, "machines time capital daily_cost")
        if type(s["machines"]) is not int:
            raise ValueError("Use whole machines")
    return c
