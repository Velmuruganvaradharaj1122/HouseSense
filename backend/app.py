from __future__ import annotations

import json
import statistics
import sys
from pathlib import Path
from typing import Any

import joblib
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
DIST_DIR = PROJECT_ROOT / "frontend" / "dist"
CONFIG_PATH = BASE_DIR / "config.json"
DATA_PATH = BASE_DIR / "data.json"
METRICS_PATH = BASE_DIR / "metrics.txt"
MODEL_PATH = BASE_DIR / "local.joblib"

config: dict[str, Any] = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
name: str = config["name"]
kind: str = config["kind"]

FEATURE_BOUNDS: list[tuple[int, int]] = [
    (100, 10000),
    (1, 10),
    (1800, 2026),
    (0, 10),
]
FEATURE_KEYS = ["living_area", "quality", "year_built", "garage_spaces"]
SPA_ROUTES = {"/", "/history", "/insights", "/guide"}
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
    "Content-Security-Policy": (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self'; "
        "img-src 'self' data:; "
        "connect-src 'self'; "
        "font-src 'self'; "
        "object-src 'none'; "
        "base-uri 'self'; "
        "frame-ancestors 'none'"
    ),
}

app = FastAPI(title=f"{name} API", version="2.0.0")

_model: RandomForestRegressor | None = None
_dataset_cache: list[tuple[list[int], float]] | None = None
_insights_cache: dict[str, Any] | None = None
_mae_cache: float | None = None


def _load_dataset() -> list[tuple[list[int], float]]:
    global _dataset_cache
    if _dataset_cache is None:
        raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        _dataset_cache = [(list(map(int, x)), float(y)) for x, y in raw]
    return _dataset_cache


def _get_model() -> RandomForestRegressor:
    global _model
    if _model is None:
        if not MODEL_PATH.exists():
            train()
        _model = joblib.load(MODEL_PATH)
    return _model


def _get_mae() -> float:
    global _mae_cache
    if _mae_cache is None:
        text = METRICS_PATH.read_text(encoding="utf-8").strip() if METRICS_PATH.exists() else ""
        parts = text.split()
        if len(parts) >= 2:
            try:
                _mae_cache = float(parts[1])
            except ValueError:
                _mae_cache = 0.0
        else:
            _mae_cache = 0.0
    return _mae_cache


def train() -> dict[str, Any]:
    global _model, _insights_cache, _mae_cache
    dataset = _load_dataset()
    X, y = zip(*dataset)
    X_list = [list(row) for row in X]
    y_list = list(y)

    clf = RandomForestRegressor(n_estimators=60, random_state=42)
    X_train, X_test, y_train, y_test = train_test_split(
        X_list, y_list, test_size=0.2, random_state=42
    )
    clf.fit(X_train, y_train)
    pred = clf.predict(X_test)
    score = float(mean_absolute_error(y_test, pred))

    report = f"MAE {score:.4f} • {len(X_train)} training / {len(X_test)} test"
    print(name, report)
    METRICS_PATH.write_text(report, encoding="utf-8")
    joblib.dump(clf, MODEL_PATH)

    _model = clf
    _mae_cache = score
    _insights_cache = None
    return {"mae": score, "train_count": len(X_train), "test_count": len(X_test), "report": report}


def _compute_percentile(value: float, sorted_prices: list[float]) -> float:
    if not sorted_prices:
        return 0.0
    count_below = 0
    for price in sorted_prices:
        if price <= value:
            count_below += 1
        else:
            break
    return round((count_below / len(sorted_prices)) * 100.0, 1)


def _compute_insights() -> dict[str, Any]:
    global _insights_cache
    if _insights_cache is not None:
        return _insights_cache

    dataset = _load_dataset()
    model = _get_model()
    prices = sorted(price for _, price in dataset)
    areas = [features[0] for features, _ in dataset]
    qualities = [features[1] for features, _ in dataset]
    years = [features[2] for features, _ in dataset]

    mean_price = float(statistics.mean(prices))
    median_price = float(statistics.median(prices))
    min_price = float(prices[0])
    max_price = float(prices[-1])

    # Median sale price grouped by overall quality tier
    quality_groups: dict[int, list[float]] = {}
    for features, price in dataset:
        quality_groups.setdefault(features[1], []).append(price)
    by_quality = [
        {
            "quality": q,
            "count": len(vals),
            "median_price": round(float(statistics.median(vals)), 2),
        }
        for q, vals in sorted(quality_groups.items())
    ]

    # Median sale price grouped by decade built
    decade_groups: dict[int, list[float]] = {}
    for features, price in dataset:
        decade = (features[2] // 10) * 10
        decade_groups.setdefault(decade, []).append(price)
    by_decade = [
        {
            "decade": f"{d}s",
            "year": d,
            "count": len(vals),
            "median_price": round(float(statistics.median(vals)), 2),
        }
        for d, vals in sorted(decade_groups.items())
    ]

    # Living area distribution buckets
    area_bins = [
        (0, 1000, "Under 1,000"),
        (1000, 1500, "1,000–1,499"),
        (1500, 2000, "1,500–1,999"),
        (2000, 2500, "2,000–2,499"),
        (2500, 100000, "2,500+"),
    ]
    by_area: list[dict[str, Any]] = []
    for lo, hi, label in area_bins:
        vals = [price for features, price in dataset if lo <= features[0] < hi]
        if vals:
            by_area.append(
                {
                    "label": label,
                    "count": len(vals),
                    "median_price": round(float(statistics.median(vals)), 2),
                }
            )

    # Median sale price by garage capacity
    garage_groups: dict[int, list[float]] = {}
    for features, price in dataset:
        garage_groups.setdefault(features[3], []).append(price)
    by_garage = [
        {
            "spaces": g,
            "count": len(vals),
            "median_price": round(float(statistics.median(vals)), 2),
        }
        for g, vals in sorted(garage_groups.items())
    ]

    importances = model.feature_importances_
    feature_importance = sorted(
        [
            {
                "key": key,
                "label": field,
                "importance": round(float(imp) * 100.0, 2),
            }
            for key, field, imp in zip(FEATURE_KEYS, config["fields"], importances)
        ],
        key=lambda item: item["importance"],
        reverse=True,
    )

    _insights_cache = {
        "summary": {
            "total_sales": len(dataset),
            "median_price": round(median_price, 2),
            "mean_price": round(mean_price, 2),
            "min_price": round(min_price, 2),
            "max_price": round(max_price, 2),
            "median_area": int(statistics.median(areas)),
            "median_quality": int(statistics.median(qualities)),
            "year_min": int(min(years)),
            "year_max": int(max(years)),
            "mae": round(_get_mae(), 2),
        },
        "feature_importance": feature_importance,
        "by_quality": by_quality,
        "by_decade": by_decade,
        "by_area": by_area,
        "by_garage": by_garage,
        "metrics": METRICS_PATH.read_text(encoding="utf-8").strip(),
    }
    return _insights_cache


def _predict_details(nums: list[int]) -> dict[str, Any]:
    model = _get_model()
    estimate = float(model.predict([nums])[0])
    mae = _get_mae()
    dataset = _load_dataset()
    sorted_prices = sorted(price for _, price in dataset)
    median_price = float(statistics.median(sorted_prices))
    living_area = nums[0]

    low = max(0.0, estimate - mae)
    high = estimate + mae
    price_per_sqft = estimate / living_area if living_area > 0 else 0.0
    vs_median_pct = ((estimate - median_price) / median_price) * 100.0 if median_price else 0.0
    percentile = _compute_percentile(estimate, sorted_prices)

    # Individual tree dispersion for transparent spread info
    tree_preds = [float(tree.predict([nums])[0]) for tree in model.estimators_]
    tree_min = min(tree_preds)
    tree_max = max(tree_preds)
    tree_std = float(statistics.pstdev(tree_preds)) if len(tree_preds) > 1 else 0.0

    # Similar historical sales count (same quality ±1 and living area ±250 sq ft)
    comparables = [
        price
        for features, price in dataset
        if abs(features[0] - nums[0]) <= 250 and abs(features[1] - nums[1]) <= 1
    ]
    comp_median = float(statistics.median(comparables)) if comparables else median_price

    notes = [
        f"Estimated range (± MAE): {low:,.0f}–{high:,.0f} {config['unit']}",
        f"Price per sq ft: {price_per_sqft:,.2f} {config['unit']}/sq ft",
        (
            f"{percentile:.0f}th percentile vs. {len(sorted_prices):,} Ames sales "
            f"(median {median_price:,.0f} {config['unit']})"
        ),
    ]
    if comparables:
        notes.append(
            f"{len(comparables)} nearby comparables (±250 sq ft, ±1 quality) "
            f"with median {comp_median:,.0f} {config['unit']}"
        )

    return {
        "result": f"{estimate:,.2f} {config['unit']}",
        "estimate": round(estimate, 2),
        "mae": round(mae, 2),
        "range_low": round(low, 2),
        "range_high": round(high, 2),
        "price_per_sqft": round(price_per_sqft, 2),
        "percentile": percentile,
        "vs_median_pct": round(vs_median_pct, 1),
        "median_price": round(median_price, 2),
        "min_price": round(sorted_prices[0], 2),
        "max_price": round(sorted_prices[-1], 2),
        "comparable_count": len(comparables),
        "comparable_median": round(comp_median, 2),
        "tree_std": round(tree_std, 2),
        "tree_min": round(tree_min, 2),
        "tree_max": round(tree_max, 2),
        "notes": notes,
        "rows": [],
    }


def _serve_spa_index(status_code: int = 200) -> Response:
    index_file = DIST_DIR / "index.html"
    if not index_file.exists():
        return HTMLResponse(
            content=(
                "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
                "<title>HouseSense build missing</title></head>"
                "<body><h1>Frontend build not found</h1>"
                "<p>Run <code>npm run build</code> inside the <code>frontend</code> directory.</p>"
                "</body></html>"
            ),
            status_code=503,
        )
    return FileResponse(
        index_file,
        status_code=status_code,
        media_type="text/html; charset=utf-8",
        headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
    )


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    path = request.url.path.lower()
    if (
        path.endswith(".map")
        or path.startswith("/src/")
        or path.startswith("/backend/")
        or "/." in path
    ):
        return JSONResponse({"detail": "Not found"}, status_code=404, headers=SECURITY_HEADERS)

    response = await call_next(request)
    for header_name, header_value in SECURITY_HEADERS.items():
        response.headers.setdefault(header_name, header_value)
    return response


@app.get("/config")
def settings() -> dict[str, Any]:
    metrics = METRICS_PATH.read_text(encoding="utf-8").strip()
    return {
        **config,
        "metrics": metrics,
        "bounds": [{"min": lo, "max": hi} for lo, hi in FEATURE_BOUNDS],
    }


@app.get("/api/insights")
def insights() -> dict[str, Any]:
    return _compute_insights()


@app.post("/run")
def run(values: list[str]) -> dict[str, Any]:
    try:
        cleaned = [str(item).strip() for item in values]
        if len(cleaned) != len(config["fields"]) or not all(cleaned):
            raise ValueError("All four property fields are required.")
        if not all(len(item) <= 12000 for item in cleaned):
            raise ValueError("Input value is too long.")

        nums: list[int] = []
        for idx, (raw_val, (lo, hi)) in enumerate(zip(cleaned, FEATURE_BOUNDS)):
            if not raw_val.lstrip("-").isdigit():
                raise ValueError(f"{config['fields'][idx]} must be a whole number.")
            num = int(raw_val)
            if not (lo <= num <= hi):
                raise ValueError(f"{config['fields'][idx]} must be between {lo:,} and {hi:,}.")
            nums.append(num)

        return _predict_details(nums)
    except ValueError as exc:
        msg = str(exc) or "Check input format and valid ranges."
        raise HTTPException(status_code=422, detail=msg)
    except (OverflowError, OSError, SyntaxError, RecursionError):
        raise HTTPException(status_code=422, detail="Check input format and valid ranges.")


@app.get("/assets/{file_path:path}")
def serve_asset(file_path: str) -> Response:
    if file_path.lower().endswith(".map"):
        raise HTTPException(status_code=404, detail="Not found")
    assets_root = (DIST_DIR / "assets").resolve()
    target = (assets_root / file_path).resolve()
    if not assets_root.exists() or not target.is_relative_to(assets_root) or not target.is_file():
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(
        target,
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@app.get("/{full_path:path}")
def serve_frontend(full_path: str) -> Response:
    if full_path.startswith("api/") or full_path in {"config", "run"}:
        raise HTTPException(status_code=404, detail="Not found")

    normalized = "/" + full_path.strip("/")
    if normalized == "/":
        return _serve_spa_index()

    # Check if a static top-level public asset exists in dist/ (e.g., favicon.svg)
    dist_root = DIST_DIR.resolve()
    if dist_root.exists():
        candidate = (dist_root / full_path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.is_file():
            if candidate.suffix.lower() == ".map":
                raise HTTPException(status_code=404, detail="Not found")
            return FileResponse(candidate)

    # SPA route fallback for clean client-side URLs
    if normalized in SPA_ROUTES:
        return _serve_spa_index()

    # Avoid serving HTML for missing asset extensions
    if Path(full_path).suffix:
        raise HTTPException(status_code=404, detail="Not found")

    # Unknown extensionless route: serve SPA shell with real HTTP 404 status
    return _serve_spa_index(status_code=404)


if __name__ == "__main__":
    if "train" in sys.argv:
        train()
    else:
        import uvicorn

        if not MODEL_PATH.exists():
            train()
        port = 8806
        for arg in sys.argv[1:]:
            if arg.isdigit():
                port = int(arg)
                break
        uvicorn.run(app, host="127.0.0.1", port=port)
