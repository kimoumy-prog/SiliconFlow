"""Run after npm run build with python -m tests_release."""
from fastapi.testclient import TestClient
from production import app, busy, recent


def check_distribution():
    recent.clear()
    with TestClient(app) as client:
        page = client.get("/")
        assert page.status_code == 200 and "/assets/" in page.text
        assert page.headers["x-content-type-options"] == "nosniff"
        assert client.get("/api/config").json()["stations"]
        for path in ("/.git/config", "/api.py", "/.env", "/config/factory_config.yaml"):
            assert client.get(path).status_code == 404
        assert client.post("/api/study", content="x" * 4097).status_code == 413
        assert client.post("/api/study", content="{}").status_code == 415
        assert client.post("/api/study", json={}).status_code == 422
        settings = dict(days=30, demand=20, replications=12, seed=42, budget=500)
        for key, value in dict(days=91, demand=51, replications=31, seed=-1, budget=10001).items():
            assert client.post("/api/study", json={**settings, key: value}).status_code == 422
        assert client.post("/api/replay", json=dict(settings, days=90)).status_code == 422
        client.portal.call(busy.acquire)
        try:
            assert client.post("/api/study", json=settings).status_code == 429
        finally:
            client.portal.call(busy.release)
        recent.clear()
        for _ in range(12):
            assert client.post("/api/study", json={}).status_code == 422
        assert client.post("/api/replay", json=settings).headers["retry-after"] == "60"
        assert client.get("/api/config").status_code == 200
        recent.clear()
        small = dict(settings, days=1, replications=2)
        for route in ("study", "replay"):
            assert client.post("/api/" + route, json=small).status_code == 200
    print("Distribution checks passed")


if __name__ == "__main__":
    check_distribution()
