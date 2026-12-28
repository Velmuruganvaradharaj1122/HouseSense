# HouseSense — Appraisal Studio

## Live preview

Open the [GitHub Pages interface](https://velmuruganvaradharaj1122.github.io/HouseSense/). GitHub Pages hosts the static frontend. Price estimates and model insights need the FastAPI backend, which GitHub Pages cannot run. Run the backend locally using the Quick Start instructions below for full predictions.

Estimate a home sale price locally using a 60-tree Random Forest Regressor trained on 1,460 historical Ames housing sales. No external AI service, API key, or GPU required.

## Project Structure

```text
HouseSense/
├── backend/
│   ├── app.py              # FastAPI API, model training, CSP/security headers & production serving
│   ├── config.json         # Field labels, sample values, unit & provenance
│   ├── data.json           # 1,460 Ames housing training pairs
│   ├── metrics.txt         # Measured MAE & train/test split metrics
│   ├── requirements.txt    # Python dependencies
│   └── test.py             # API, validation, route, 404 & source-protection test suite
├── frontend/
│   ├── index.html          # Minimal app-shell (no inline CSS or scripts)
│   ├── package.json        # Frontend build configuration
│   ├── vite.config.js      # Minified production build (sourcemap disabled, opaque asset hashes)
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── assets/         # Architectural blueprint SVG brand mark
│       ├── components/     # Sidebar, utility topbar, fixed footer (hover card), command palette
│       ├── pages/          # Separate HTML templates: estimate, history, insights, guide, not-found
│       ├── styles/         # External CSS (tokens, base, layout, pages, footer, palette, tour)
│       └── js/             # Modular JS: router, api, state, theme, spotlight tour & page controllers
├── .gitignore
└── README.md
```

## Quick Start

### 1. Build the production frontend

```powershell
cd frontend
npm install
npm run build
```

Production output is emitted to `frontend/dist/` as single minified, hashed JS/CSS bundles with **no source maps**, **no console logs**, and **no raw `src/` scripts** exposed.

### 2. Run the backend (serves API + production build)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements.txt
python app.py train
python test.py
python app.py 8806
```

Open `http://127.0.0.1:8806/` in your browser.

### Development mode (optional hot reload)

Keep the backend running on port `8806`, then in a second terminal:

```powershell
cd frontend
npm run dev
```

Vite serves the app on `http://127.0.0.1:5173/` and proxies `/config`, `/run`, and `/api` to FastAPI.

## Interface & Routes

- **Appraisal Studio Shell** — Fixed left workspace sidebar with navigation, quick scenario presets (`1,050 ft²`–`3,100 ft²`), and live local-model status card; collapses into a slide-over drawer on tablet and mobile.
- **`/` (Estimate)** — Live Appraisal Hero Banner (`± MAE` range, price/sq ft, percentile, comparables, bookmark), clickable **1–10 Overall Quality Scorecard**, debounced live estimation, dynamic **Market Position Gauge** (min/median/max from the dataset), and property spec summary.
- **`/history` (History)** — Top summary KPI cards above a searchable, filterable, sortable saved valuation ledger stored in `localStorage` with reload and CSV export.
- **`/insights` (Insights)** — Live dataset KPIs, feature importances, living area bars, quality & decade column charts, and **garage capacity** breakdown card computed from `data.json`.
- **`/guide` (Guide)** — Valid input ranges, model methodology, API reference, keyboard shortcuts (`Ctrl+K`, `Esc`), and tour replay banner.
- **404 View** — Unknown extensionless routes return HTTP `404` with a branded Not Found view linking back to `/` and `/insights`.
- **Spotlight Tour** — Auto-launches once for first-time visitors on `/` (persisted under `housesense_tour_v1`), never overrides deep links, and replays from the topbar **Tour** button, Guide page, or `Ctrl+K`.
- **Fixed Footer** — Displays `© 2026 Velmurugan V` linking to GitHub with an interactive hover/focus profile preview card.

## API Endpoints

- `GET /config` — Returns UI metadata, sample input, valid bounds, and model metrics.
- `GET /api/insights` — Returns dataset aggregates (`summary`, `by_quality`, `by_decade`, `by_area`, `by_garage`) and Random Forest feature importances.
- `POST /run` — Accepts a 4-element JSON array of strings in field order and returns the estimated sale price, confidence band, dataset bounds (`min_price`, `median_price`, `max_price`), percentile, and comparable stats.
- Open `/docs` for the interactive OpenAPI schema.
