"""Numerical benchmarks, conservation and planning checks."""
import pytest
import pandas as pd
from siliconflow.config import load, validate
from siliconflow.analytics import capacity, intervals
from siliconflow.simulation import simulate, experiment
from siliconflow.optimization import optimize
from siliconflow.study import compare


def test_design():
    frame = capacity(load())
    assert frame.nominal.tolist() == pytest.approx([18, 16, 24, 28.8, 16, 24])
    assert frame.index[frame.constraint].tolist() == ["Wafer Bumping", "Packaging"]
    assert frame.coverage.min() == pytest.approx(.8)
    assert frame.required_load.max() == pytest.approx(1.25)


def deterministic() -> dict:
    return dict(load(), repair=0, pm_duration=0, cv=0, yield_rate=1, mtbf=1e12)


def test_empty_line():
    c = dict(deterministic(), demand=1)
    result, stations = simulate(c)
    assert result["cycle"] == 16.5
    assert result["wait"] == 0
    assert result["completed"] == 30
    assert result["wip"] == pytest.approx(16.5 / 24)
    assert stations.utilization.iloc[0] == pytest.approx(4 / 72)


def test_saturated_line():
    # Two bumping lanes finish the route at 16.5 + 3k and 17.7 + 3k.
    result, _ = simulate(deterministic())
    assert result["completed"] == 470


def test_clipping():
    c = dict(deterministic(), demand=24, days=1)
    c["stations"] = [dict(c["stations"][0], time=4, machines=1)]
    m, s = simulate(c)
    assert m["completed"] == 5
    assert m["end_wip"] == 19
    assert m["wip"] == pytest.approx((300 - 60) / 24)
    assert s.utilization.iloc[0] == 1


def test_preventive_and_failure():
    c = dict(deterministic(), days=1, pm_interval=2, pm_duration=1, demand=24)
    c["stations"] = [dict(c["stations"][0], machines=1)]
    m, s = simulate(c)
    assert m["completed"] == 4
    assert s.availability.iloc[0] == pytest.approx(2/3)
    assert simulate(dict(c, mtbf=.1, repair=5))[0]["completed"] < 4


def test_repeatability():
    c = dict(load(), replications=3)
    runs, stations = experiment(c)
    pd.testing.assert_frame_equal(runs, experiment(c)[0])
    assert runs.cycle.nunique() > 1
    assert (runs.completed + runs.end_wip == runs.arrivals).all()
    assert (runs.good <= runs.completed).all()
    assert (stations.utilization <= stations.availability + 1e-9).all()
    assert runs.wip.tolist() == pytest.approx(runs.completed_wip + runs.unfinished_wip)


def test_interval():
    s = intervals(pd.DataFrame({"a": [1, 2, 3]}))
    assert s.loc["a", "upper"] == pytest.approx(4.4841377)


def test_planning():
    c = load()
    assert optimize(dict(c, budget=0))[0]["stations"] == c["stations"]
    plan, costs = optimize(c)
    assert costs["capital"] == pytest.approx(400)
    assert costs["starts"] == pytest.approx(20)
    assert [s["machines"] for s in plan["stations"]] == [4, 3, 2, 3, 3, 2]
    assert c == load()


@pytest.mark.parametrize("key", ["days", "yield_rate", "mtbf", "replications"])
def test_invalid(key):
    with pytest.raises(ValueError):
        validate(dict(load(), **{key: 0}))


def test_study():
    study = compare(dict(load(), replications=3))
    assert study["summary"].loc[("Change", "throughput"), "mean"] > 0
    assert study["frontier"].starts.is_monotonic_increasing


def test_short_horizon():
    c = dict(deterministic(), days=1, demand=49)
    c["stations"][0]["time"] = 25
    m, _ = simulate(c)
    assert m["arrivals"] == m["end_wip"] == 49
    assert m["throughput"] == 0
    assert pd.isna(m["cycle"])


def test_budget_tie():
    c = dict(load(), budget=219)
    plan, costs = optimize(c)
    assert plan == c
    assert costs["capital"] == 0
