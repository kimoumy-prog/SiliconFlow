"""End-to-end page navigation, exports and repeatable observation checks."""
import pandas as pd
import pytest
from streamlit.testing.v1 import AppTest
from siliconflow.config import ROOT, load
from siliconflow.observations import observe
from siliconflow.simulation import simulate
from siliconflow.study import compare


def test_workspace_pages():
    app = AppTest.from_file(str(ROOT / "app.py"), default_timeout=120).run()
    pages = app.sidebar.radio[0].options
    assert len(pages) == 10
    expected_charts = [2, 0, 1, 3, 2, 1, 1, 1, 1, 0]
    for page, count in zip(pages, expected_charts, strict=True):
        app.sidebar.radio[0].set_value(page).run()
        assert not app.exception, page
        assert not app.error, page
        assert app.title[0].value == page
        assert len(app.get("plotly_chart")) == count, page
        assert len(app.get("download_button")) >= 6
        if page == "Manufacturing Process Flow":
            app.selectbox[0].select("Packaging").run()
            assert app.subheader[0].value == "Packaging"
        if page == "Discrete-Event Simulation":
            app.select_slider[0].set_value(2).run()
            assert not app.exception
    app.sidebar.radio[0].set_value(pages[0]).run()
    app.sidebar.radio[1].set_value("No expansion").run()
    assert app.sidebar.number_input[2].value == 0
    assert float(app.metric[0].delta) == 0
    app.sidebar.radio[1].set_value("Tight budget").run()
    assert app.sidebar.number_input[2].value == 220
    app.sidebar.radio[1].set_value("Extended horizon").run()
    assert app.sidebar.number_input[1].value == 90
    assert not app.exception
    app.sidebar.radio[1].set_value("Reference").run()
    assert app.sidebar.number_input[2].value == 500
    assert app.sidebar.number_input[1].value == 30
    app.sidebar.number_input[2].set_value(310)
    app.sidebar.button[0].click().run()
    app.sidebar.radio[0].set_value("Factory Configuration").run()
    assert app.sidebar.number_input[2].value == 310
    assert not app.exception


def test_replay_reconciles():
    c = load()
    fleet = [s["machines"] for s in c["stations"]]
    daily, waits = observe(c, fleet, 1)
    trace = {}
    m, stations = simulate(c, 1, trace=trace)
    plain, original = simulate(c, 1)
    assert m == plain
    pd.testing.assert_frame_equal(stations, original)
    for key in ("Baseline", "Optimized"):
        data = daily[daily.scenario == key]
        assert data.good.sum() == m["good"]
        assert data.wip.iloc[-1] == m["end_wip"]
        assert waits[waits.scenario == key].hours.mean() == pytest.approx(m["wait"])


def test_reference_parity():
    saved = pd.read_csv(ROOT / "reports/runs.csv", index_col=[0,1])
    actual = compare(load())["runs"]
    pd.testing.assert_frame_equal(actual, saved, atol=1e-10, rtol=1e-10)


def test_boundary_and_no_completions():
    c = dict(load(), demand=1, days=2, cv=0, repair=0, pm_duration=0, yield_rate=1)
    c["stations"] = [dict(c["stations"][0], machines=1, time=24)]
    daily, waits = observe(c, [1], 0)
    assert daily.good.tolist() == [0, 1, 0, 1]
    assert daily.wip.tolist() == [1, 1, 1, 1]
    assert observe(dict(c, days=1), [1], 0)[1].empty
