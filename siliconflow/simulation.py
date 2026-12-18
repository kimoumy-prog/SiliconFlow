"""Discrete-event line with operating-hour maintenance clocks."""
import numpy as np
import pandas as pd
import simpy
from .config import validate


def simulate(c: dict, replication: int = 0, *, trace: dict | None = None,
             events: list | None = None) -> tuple[dict, pd.DataFrame]:
    """Run one empty-start experiment, clipping all time integrals at closing."""
    validate(c)
    env = simpy.Environment()
    horizon = c["days"] * c["hours"]
    rows = c["stations"]
    queues = [simpy.Store(env) for _ in rows]
    busy, down, waiting, starts = np.zeros((4, len(rows)))
    failures, services, repair_hours, pm_hours = np.zeros((4, len(rows)))
    active = set()
    finished = []
    exits = []
    arrivals = []
    quality = np.random.default_rng([c["seed"], replication, 0])

    def record(kind: str, i: int, unit: int, birth: float) -> None:
        """Observe existing transitions without scheduling or drawing random values."""
        if events is not None:
            lot = round(birth * c["demand"] / c["hours"]) + 1
            events.append((env.now, kind, i, unit, lot))

    def release():
        """Anchor releases to absolute times to avoid accumulating drift."""
        while len(arrivals) < c["days"] * c["demand"]:
            active.add(env.now)
            arrivals.append(env.now)
            record("queue", 0, -1, env.now)
            yield queues[0].put((env.now, env.now, 0.0))
            yield env.timeout(len(arrivals) * c["hours"] / c["demand"] - env.now)

    def machine(i: int, unit: int):
        """Serve the next available lot and resume interrupted process steps."""
        rng = np.random.default_rng([c["seed"], replication, i + 1, unit])
        failure = rng.exponential(c["mtbf"])
        maintenance = c["pm_interval"]
        sigma = np.sqrt(np.log1p(c["cv"] ** 2))
        while True:
            birth, entered, delay = yield queues[i].get()
            record("start", i, unit, birth)
            wait = env.now - entered
            starts[i] += 1
            waiting[i] += wait
            delay += wait
            remaining = rows[i]["time"] * rng.lognormal(-sigma**2 / 2, sigma)
            while remaining > 0:
                duration = min(remaining, failure, maintenance)
                busy[i] += min(duration, horizon - env.now)
                yield env.timeout(duration)
                remaining -= duration
                failure -= duration
                maintenance -= duration
                if remaining == 0:
                    record("idle", i, unit, birth)
                    if i + 1 == len(rows):
                        active.remove(birth)
                        exits.append(env.now)
                        finished.append((env.now - birth, delay, quality.random() < c["yield_rate"]))
                        record("pass" if finished[-1][2] else "scrap", i, unit, birth)
                    else:
                        record("queue", i + 1, -1, birth)
                        yield queues[i + 1].put((birth, env.now, delay))
                if failure <= 0 or maintenance <= 0:
                    if failure <= 0:
                        record("repair", i, unit, birth)
                        outage = c["repair"]
                        failures[i] += 1
                        repair_hours[i] += min(outage, horizon - env.now)
                        failure = rng.exponential(c["mtbf"])
                    else:
                        record("service", i, unit, birth)
                        outage = c["pm_duration"]
                        services[i] += 1
                        pm_hours[i] += min(outage, horizon - env.now)
                        maintenance = c["pm_interval"]
                    down[i] += min(outage, horizon - env.now)
                    yield env.timeout(outage)
                    record("resume" if remaining > 0 else "idle", i, unit, birth)

    env.process(release())
    for i, row in enumerate(rows):
        for unit in range(row["machines"]):
            env.process(machine(i, unit))
    env.run(until=horizon)
    cycles, delays, passed = np.asarray(finished).reshape(-1, 3).T
    # Optional post-run observations never schedule events or sample generators.
    if trace is not None:
        trace.update(arrivals=np.asarray(arrivals), exits=np.asarray(exits),
                     waits=delays.copy(), passed=passed.astype(bool))
    total = len(finished)
    good = int(passed.sum())
    # Completion order can differ from release order. Recover exact area by exit times.
    area = sum(horizon - born for born in arrivals) - sum(horizon - end for end in exits)
    residual = sum(horizon - birth for birth in active)
    if len(active) != len(arrivals) - total or not np.isclose(
            area, cycles.sum() + residual, rtol=1e-9, atol=1e-7):
        raise ArithmeticError("Lot or inventory-time balance failed")
    metrics = dict(arrivals=len(arrivals), completed=total, good=good,
                   scrap=total - good, gross_rate=total / c["days"],
                   throughput=good / c["days"], fulfillment=good / (c["days"] * c["demand"]),
                   cycle=cycles.mean() if total else np.nan,
                   wait=delays.mean() if total else np.nan,
                   yield_rate=good / total if total else np.nan,
                   wip=area / horizon, end_wip=len(arrivals) - total,
                   completed_wip=cycles.sum() / horizon,
                   unfinished_wip=residual / horizon)
    station = pd.DataFrame(rows).set_index("name")[["machines"]]
    scheduled = station.machines * horizon
    station["utilization"] = busy / scheduled
    station["availability"] = 1 - down / scheduled
    station["starts"] = starts
    station["failures"] = failures
    station["services"] = services
    station["repair_hours"] = repair_hours
    station["pm_hours"] = pm_hours
    station["wait_hours"] = np.divide(waiting, starts, out=np.full_like(waiting, np.nan), where=starts > 0)
    station["queue_end"] = [len(q.items) for q in queues]
    station["performance"] = station.utilization / station.availability
    station["quality"] = 1.0
    station.iloc[-1, station.columns.get_loc("quality")] = metrics["yield_rate"]
    station["oee"] = station.utilization * station.quality
    return metrics, station


def experiment(c: dict) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return replication observations and mean station measures."""
    results, stations = zip(*(simulate(c, r) for r in range(c["replications"])))
    return pd.DataFrame(results), pd.concat(stations).groupby(level=0, sort=False).mean()
