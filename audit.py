"""Reproduce the reference allocation certificate and finite-window stress tests."""
from copy import deepcopy
from fractions import Fraction as F
from itertools import product

import pandas as pd
from scipy.stats import t
from siliconflow.analytics import intervals
from siliconflow.config import ROOT, load
from siliconflow.optimization import optimize
from siliconflow.simulation import simulate


def enumerate_plans(c: dict) -> pd.DataFrame:
    """Use exact arithmetic independent of both the capacity helper and SCIP."""
    rows = c["stations"]
    productive = F(str(c["hours"])) / (1 + F(str(c["repair"])) / F(str(c["mtbf"]))
                                      + F(str(c["pm_duration"])) / F(str(c["pm_interval"])))
    tools = [productive / F(str(row["time"])) for row in rows]
    records = []
    for x in product(range(c["max_add"] + 1), repeat=len(rows)):
        capital = sum(n * s["capital"] for n, s in zip(x, rows))
        if capital > c["budget"]:
            continue
        fleet = tuple(s["machines"] + n for n, s in zip(x, rows))
        rate = min(F(c["demand"]), *(m * a for m, a in zip(fleet, tools)))
        cost = capital + c["days"] * sum(m * s["daily_cost"] for m, s in zip(fleet, rows))
        records.append((fleet, capital, rate, cost))
    return pd.DataFrame(records, columns=["fleet", "capital", "rate", "cost"]).sort_values(
        ["rate", "cost"], ascending=[False, True]).reset_index(drop=True)


def audit() -> None:
    """Compare all maximum-rate plans and inspect startup with common sample paths."""
    c = load()
    if c["days"] != 30 or len(c["stations"]) != 6 or c["max_add"] != 5:
        raise ValueError("Restore the six-station 30-day reference design before this audit")
    out = ROOT / "reports"
    out.mkdir(exist_ok=True)
    plan, costs = optimize(c)
    feasible = enumerate_plans(c)
    best = feasible.iloc[0]
    assert best.fleet == tuple(s["machines"] for s in plan["stations"])
    assert abs(best.cost - costs["horizon_cost"]) < 1e-6
    assert abs(float(best.rate) - costs["starts"]) < 1e-6
    feasible.to_csv(out / "enumeration.csv", index=False)
    print(len(feasible), best.to_dict(), flush=True)
    designs = {"Baseline": c, "Selected": plan}
    for row in feasible[feasible.rate == best.rate].iloc[1:].itertuples():
        variant = deepcopy(c)
        for station, count in zip(variant["stations"], row.fleet):
            station["machines"] = count
        designs[str(row.fleet)] = variant

    records = []
    for name, factory in designs.items():
        for seed in range(1001, 1037):
            short, _ = simulate(dict(factory, seed=seed))
            record = dict(design=name, seed=seed, **short)
            if name in ("Baseline", "Selected"):
                long, _ = simulate(dict(factory, seed=seed, days=90))
                record.update(late_good=(long["good"] - short["good"]) / 60,
                              late_gross=(long["completed"] - short["completed"]) / 60,
                              late_wip=(90 * long["wip"] - 30 * short["wip"]) / 60,
                              closing90=long["end_wip"])
            records.append(record)
        print(name, flush=True)
    runs = pd.DataFrame(records).set_index(["design", "seed"])
    runs.to_csv(out / "seed_audit.csv")
    output = runs.throughput.unstack("design")
    diff = output.subtract(output.Selected, axis=0)
    evidence = intervals(diff)
    siblings = [name for name in designs if name not in ("Baseline", "Selected")]
    if siblings:
        subset = evidence.loc[siblings]
        half = t.ppf(1 - .025 / len(siblings), subset.n - 1) * subset.se
        evidence.loc[siblings, "family_lower"] = subset["mean"] - half
        evidence.loc[siblings, "family_upper"] = subset["mean"] + half
    evidence["wins_vs_selected"] = (diff > 0).sum()
    evidence["ties"] = (diff == 0).sum()
    evidence.to_csv(out / "paired_audit.csv")
    print(evidence.to_string())
    print(runs.groupby(level=0).mean().round(4).to_string())


if __name__ == "__main__":
    audit()
