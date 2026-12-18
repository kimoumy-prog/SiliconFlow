"""Run after npm run build with python -m tests_release."""
from fastapi.testclient import TestClient
from production import app


def check_distribution():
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
    print("Distribution checks passed")


if __name__ == "__main__":
    check_distribution()
