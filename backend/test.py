from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
from app import DIST_DIR, app, config, name, train

train()

with TestClient(app) as client:
    cfg = client.get("/config")
    assert cfg.status_code == 200
    assert cfg.json()["name"] == name
    assert "bounds" in cfg.json()

    insights_res = client.get("/api/insights")
    assert insights_res.status_code == 200
    insights_data = insights_res.json()
    assert insights_data["summary"]["total_sales"] > 1000
    assert len(insights_data["feature_importance"]) == 4
    assert len(insights_data["by_quality"]) > 0

    # Validation checks
    assert client.post("/run", json=[""]).status_code == 422
    assert client.post("/run", json=["50", "6", "1998", "2"]).status_code == 422
    assert client.post("/run", json=["1600", "11", "1998", "2"]).status_code == 422
    assert client.post("/run", json=["abc", "6", "1998", "2"]).status_code == 422

    # Valid sample prediction
    sample_payload = [str(v) for v in config["sample"]]
    pred_res = client.post("/run", json=sample_payload)
    assert pred_res.status_code == 200, pred_res.text
    pred_data = pred_res.json()
    assert pred_data["result"].endswith("USD")
    assert pred_data["estimate"] > 0
    assert pred_data["range_low"] < pred_data["estimate"] < pred_data["range_high"]
    assert pred_data["min_price"] < pred_data["median_price"] < pred_data["max_price"]
    assert pred_data["notes"]

    # Source protection checks
    assert client.get("/assets/index.js.map").status_code == 404
    assert client.get("/src/js/main.js").status_code == 404
    assert client.get("/backend/app.py").status_code == 404

    # SPA routes when production build exists
    if (DIST_DIR / "index.html").exists():
        for route in ["/", "/history", "/insights", "/guide"]:
            page = client.get(route)
            assert page.status_code == 200, f"Route {route} failed: {page.status_code}"
            assert page.headers.get("x-content-type-options") == "nosniff"
            assert page.headers.get("x-frame-options") == "DENY"
        missing_route = client.get("/does-not-exist")
        assert missing_route.status_code == 404
        assert "text/html" in missing_route.headers.get("content-type", "")
    else:
        print("Note: frontend/dist not built yet; skipping SPA route assertions.")

    print(f"{name} OK -> {pred_data['result']} (MAE ±{pred_data['mae']:,.2f})")
