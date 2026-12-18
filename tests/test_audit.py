"""Independent checks for accounting, stochastic clocks and allocation optimality."""
import numpy as np
import pandas as pd
import pytest
from scipy.stats import ttest_rel
from audit import enumerate_plans
from siliconflow.analytics import intervals
from siliconflow.config import load
from siliconflow.optimization import optimize
from siliconflow.simulation import simulate


def test_exhaustive_frontier():
    c = load()
    plans = enumerate_plans(c)
    assert len(plans) == 254
    for budget in (0, 219, 220, 399, 400, 500):
        best = plans[plans.capital <= budget].iloc[0]
        plan, costs = optimize(dict(c, budget=budget))
        assert best.fleet == tuple(row["machines"] for row in plan["stations"])
        assert float(best.rate) == pytest.approx(costs["starts"])
        assert best.cost == pytest.approx(costs["horizon_cost"])


def test_scripted_clock(monkeypatch):
    """One operation needs 5 productive hours, repair at 1 and service at 3."""
    class Script:
        failures = iter([1, 100])
        passes = iter([.49, .50])

        def exponential(self, scale):
            return next(self.failures)

        def lognormal(self, mu, sigma):
            return 1

        def random(self):
            return next(self.passes)

    monkeypatch.setattr(np.random, "default_rng", lambda seed: Script())
    c = dict(load(), demand=2, days=1, repair=2, pm_interval=3, pm_duration=1,
             yield_rate=.5)
    c["stations"] = [dict(c["stations"][0], machines=1, time=5)]
    m, frame = simulate(c)
    s = frame.iloc[0]
    # Exits at 8 and 19. Idle gap 8 to 12 consumes no productive hours.
    assert (m["completed"], m["good"], m["scrap"]) == (2, 1, 1)
    assert m["cycle"] == 7.5 and m["wait"] == 0
    assert m["wip"] == pytest.approx(15/24)
    assert (s.failures, s.services, s.repair_hours, s.pm_hours) == (1, 3, 2, 3)
    assert s.availability == pytest.approx(19/24)
    assert s.utilization == pytest.approx(10/24)
    assert s.oee == pytest.approx(s.performance * s.availability * .5)


def test_partial_maintenance():
    c = dict(load(), days=1, demand=24, cv=0, pm_interval=23, pm_duration=8, mtbf=1e12)
    c["stations"] = [dict(c["stations"][0], machines=1, time=30)]
    m, frame = simulate(c)
    assert frame.pm_hours.iloc[0] == 1
    assert m["unfinished_wip"] == 12.5
    assert m["completed"] == 0


def test_empty_station():
    c = dict(load(), days=1, cv=0)
    c["stations"][0]["time"] = 26
    _, s = simulate(c)
    assert pd.isna(s.wait_hours.iloc[1])
    assert s.utilization.iloc[1] == 0


def test_paired_missing():
    x = pd.Series([1, 4, np.nan, 5, 9])
    y = pd.Series([0, 2, 4, np.nan, 6])
    result = intervals(pd.DataFrame({"diff": x-y, "one": [1] + [np.nan]*4}))
    ref = ttest_rel(x, y, nan_policy="omit").confidence_interval()
    assert result.loc["diff", "n"] == 3
    assert result.loc["diff", ["lower", "upper"]].tolist() == pytest.approx(list(ref))
    assert np.isnan(result.loc["one", "upper"])


def test_stochastic_accounting():
    c = load()
    m, stations = simulate(c)
    scheduled = c["days"] * c["hours"] * stations.machines
    assert np.allclose(1 - stations.availability,
                       (stations.repair_hours + stations.pm_hours) / scheduled)
    assert m["wip"] == pytest.approx(m["gross_rate"] * m["cycle"] / c["hours"]
                                     + m["unfinished_wip"])
    assert m["completed"] == m["good"] + m["scrap"]
    assert simulate(dict(c, seed=812))[0] != m
