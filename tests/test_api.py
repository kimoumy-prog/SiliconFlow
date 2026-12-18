"""HTTP contract and exact replay conservation."""
from collections import Counter

from fastapi.testclient import TestClient
from api import app
from siliconflow.config import load
from siliconflow.simulation import simulate

client = TestClient(app)
settings = dict(days=7, seed=42, demand=20, replications=2, budget=500)


def test_study_and_replays():
    assert client.get("/api/config").json() == load()
    result = client.post("/api/study", json=settings).json()
    assert result["costs"]["capital"] == 400
    for row in result["runs"]:
        optimized = row["scenario"] == "Optimized"
        response = client.post("/api/replay", params=dict(optimized=optimized,
                               replication=row["replication"]), json=settings)
        assert response.status_code == 200
        trace = response.json()
        times = [e[0] for e in trace["events"]]
        assert times == sorted(times)
        counts = Counter(e[1] for e in trace["events"])
        assert counts["pass"] == trace["good"] == row["good"]
        assert counts["scrap"] == row["scrap"]
        assert trace["closing"] == row["end_wip"]
        assert counts["repair"] > 0
        assert len({lot for _, kind, i, _, lot in trace["events"] if kind == "queue" and i == 0}) == row["arrivals"]


def test_recording_neutral():
    c = load()
    events = []
    a, stations = simulate(c, events=events)
    b, plain = simulate(c)
    assert a == b and stations.equals(plain)
    for i, row in enumerate(stations.itertuples()):
        counts = Counter(kind for _, kind, j, _, _ in events if j == i)
        assert counts["start"] == row.starts
        assert counts["queue"] - counts["start"] == row.queue_end
        assert counts["repair"] == row.failures
        assert counts["service"] == row.services


def test_limits_and_undefined():
    assert client.post("/api/study", json=dict(settings, budget=-1)).status_code == 422
    assert client.post("/api/replay?replication=2", json=settings).status_code == 422
    assert client.post("/api/study", json=dict(settings, seed="42")).status_code == 422
