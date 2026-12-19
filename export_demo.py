"""Generate the read-only Pages study using the same solver and recorder as FastAPI."""
import json
from pathlib import Path

from api import Settings, defaults, replay, study


def export(directory: Path):
    directory.mkdir(parents=True, exist_ok=True)

    def save(name, obj):
        (directory / f"{name}.json").write_text(
            json.dumps(obj, allow_nan=False, separators=(",", ":")), encoding="utf-8"
        )

    config = defaults()
    settings = Settings(**{key: config[key] for key in Settings.model_fields})
    result = study(settings)
    save("config", settings.model_dump())
    save("study", result)
    traces = set()
    for row in result["runs"]:
        fleet, run = row["scenario"], row["replication"]
        trace = replay(settings, fleet == "Optimized", run)
        if trace["good"] != row["good"] or trace["closing"] != row["end_wip"]:
            raise ValueError(f"Replay mismatch for {fleet} run {run}")
        name = f"{fleet}-{run}"
        save(name, trace)
        traces.add(name)
    if len(traces) != 2 * settings.replications:
        raise ValueError("Incomplete replay set")
    print(f"Verified {len(traces)} recorded runs")


if __name__ == "__main__":
    export(Path(__file__).resolve().parent / "frontend/dist/demo")
