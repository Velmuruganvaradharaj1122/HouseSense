# HouseSense

Home sale price estimation with random forest regression based on historical Ames housing data.

Estimate a home sale price. Local, single-user demonstration. No external AI service, API key or GPU required.

## Start locally

Use Python 3.12 from this folder. On Windows activate with `.venv\Scripts\activate.bat` in Command Prompt instead of the source line. Installation requires internet access once.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py train
python test.py
python app.py 8806
```

Open http://127.0.0.1:8806/ and try the prefilled example or sample file. Stop with Ctrl+C. Keep the same port to retain browser data.

Use 100–10000 square feet, quality 1–10, year 1800–2026 and 0–10 garage spaces. MAE is dollars. Estimates outside the training range are unreliable.

## Model and evaluation

Historical Ames housing sales via https://github.com/INRIA/scikit-learn-mooc/blob/main/datasets/house_prices.csv • D. De Cock. Historical estimates only.

The included data.json contains input and label pairs. 60-tree random forest regression. A seeded 80/20 split uses seed 42. Training starts from scratch on CPU. Run `python app.py train` with the server stopped to regenerate local.joblib and metrics.txt. Only load models you trained yourself. The server also trains automatically on first run.

Measured locally with Python 3.12

**MAE 21668.4886 • 1168 training / 292 test**

Accuracy is the fraction correctly classified. MAE is mean absolute prediction error. See app.py for feature extraction and validation. Use only non-sensitive test examples. Any ledger, ticket, kitchen or board entries are saved in browser local storage and can be cleared there. Corrections do not automatically retrain the model.

## Files and tests

- app.py contains training, inference and a loopback-only FastAPI server.
- index.html contains the interface, CSS and browser logic.
- config.json defines labels, example values and provenance.
- requirements.txt lists dependencies.
- test.py retrains and verifies the web routes, blank input rejection and sample prediction. Run with Python assertions enabled.
- GET /config returns UI settings. POST /run accepts a JSON array of strings in field order. Image input uses base64. Open /docs for the schema.

## Dataset attribution

De Cock, D. (2011). Ames, Iowa: Alternative to the Boston Housing Data as an End of Semester Regression Project. Journal of Statistics Education, 19(3). The four numeric input features and sale price are from the historical [INRIA house prices dataset](https://github.com/INRIA/scikit-learn-mooc/blob/main/datasets/house_prices.csv). Its [dataset documentation](https://github.com/INRIA/scikit-learn-mooc/blob/main/datasets/README.md) lists Ames Housing as public domain. The JSON is a reduced-format derivative.

## Portfolio

[Velmurugan V — AI & Software Engineering Lab](https://velmuruganvaradharaj1122.github.io/MY_portfolio/#projects)
