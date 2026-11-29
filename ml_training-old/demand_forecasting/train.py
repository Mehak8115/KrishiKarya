from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
import joblib

from generate_synthetic_data import FEATURE_COLUMNS, generate


CAT_COLUMNS = ["crop", "city", "season"]
NUM_COLUMNS = [c for c in FEATURE_COLUMNS if c not in CAT_COLUMNS]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path(__file__).parent / "data" / "synthetic_demand.csv")
    parser.add_argument("--output", type=Path, default=Path(__file__).parents[2] / "backend" / "app" / "ml_models" / "demand_forecasting")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if not args.data.exists():
        args.data.parent.mkdir(parents=True, exist_ok=True)
        generate(args.seed).to_csv(args.data, index=False)

    data = pd.read_csv(args.data, parse_dates=["date"]).sort_values("date").reset_index(drop=True)
    data = data.dropna(subset=[*FEATURE_COLUMNS, "target_demand_kg"])
    if len(data) != 10_000:
        raise ValueError(f"Expected 10,000 rows, got {len(data)}")

    dates = sorted(data["date"].unique())
    train_end = dates[int(len(dates) * 0.70) - 1]
    val_end = dates[int(len(dates) * 0.85) - 1]
    train = data[data["date"] <= train_end]
    validation = data[(data["date"] > train_end) & (data["date"] <= val_end)]
    test = data[data["date"] > val_end]
    if not len(train) or not len(validation) or not len(test):
        raise ValueError("Chronological train/validation/test split produced an empty partition")

    preprocess = ColumnTransformer([
        ("categorical", OneHotEncoder(handle_unknown="ignore"), CAT_COLUMNS),
        ("numeric", "passthrough", NUM_COLUMNS),
    ])
    model = Pipeline([
        ("preprocess", preprocess),
        ("regressor", GradientBoostingRegressor(
            n_estimators=100, learning_rate=0.05, max_depth=3,
            loss="huber", random_state=args.seed,
        )),
    ])
    model.fit(train[FEATURE_COLUMNS], train["target_demand_kg"])

    baseline = test["lag_7"].to_numpy()
    predicted = np.maximum(0, model.predict(test[FEATURE_COLUMNS]))
    actual = test["target_demand_kg"].to_numpy()
    metrics = {
        "dataset": "synthetic",
        "records": int(len(data)),
        "classes": {"crops": int(data["crop"].nunique()), "cities": int(data["city"].nunique())},
        "dates": {"start": str(data["date"].min().date()), "end": str(data["date"].max().date())},
        "split": {
            "train": int(len(train)), "validation": int(len(validation)), "test": int(len(test)),
            "method": "chronological 70/15/15; date boundaries shared across crop-city series",
        },
        "model": "sklearn.ensemble.GradientBoostingRegressor",
        "parameters": {"n_estimators": 100, "learning_rate": 0.05, "max_depth": 3, "loss": "huber"},
        "features": FEATURE_COLUMNS,
        "validation": {},
        "test": {},
        "baseline_test": {},
        "notice": "Synthetic demonstration data; metrics do not establish real-market forecasting accuracy.",
    }
    val_prediction = np.maximum(0, model.predict(validation[FEATURE_COLUMNS]))
    val_actual = validation["target_demand_kg"].to_numpy()
    for key, y_true, y_pred in [
        ("validation", val_actual, val_prediction),
        ("test", actual, predicted),
        ("baseline_test", actual, baseline),
    ]:
        metrics[key] = {
            "mae": float(mean_absolute_error(y_true, y_pred)),
            "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
            "r2": float(r2_score(y_true, y_pred)),
        }
        nonzero = y_true != 0
        if nonzero.any():
            metrics[key]["mape_percent"] = float(
                np.mean(np.abs((y_true[nonzero] - y_pred[nonzero]) / y_true[nonzero])) * 100
            )

    args.output.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, args.output / "model.joblib")
    (args.output / "evaluation.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    fig, ax = plt.subplots(figsize=(8, 6))
    sample_idx = np.linspace(0, len(actual) - 1, min(500, len(actual)), dtype=int)
    ax.scatter(actual[sample_idx], predicted[sample_idx], s=10, alpha=0.55)
    lim = [float(min(actual.min(), predicted.min())), float(max(actual.max(), predicted.max()))]
    ax.plot(lim, lim, "r--")
    ax.set(xlabel="Actual demand (kg)", ylabel="Predicted demand (kg)", title="Synthetic test: actual vs predicted")
    fig.tight_layout()
    fig.savefig(args.output / "actual_vs_predicted.png", dpi=140)
    plt.close(fig)

    residuals = actual - predicted
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.scatter(predicted[sample_idx], residuals[sample_idx], s=10, alpha=0.55)
    ax.axhline(0, color="red", linestyle="--")
    ax.set(xlabel="Predicted demand (kg)", ylabel="Residual (kg)", title="Synthetic test residuals")
    fig.tight_layout()
    fig.savefig(args.output / "residuals.png", dpi=140)
    plt.close(fig)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
