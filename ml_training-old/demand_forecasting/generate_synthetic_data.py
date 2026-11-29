from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd


CROPS = [
    "tomato", "onion", "potato", "wheat", "rice", "mango", "banana",
    "carrot", "cauliflower", "cabbage", "spinach", "chili", "cucumber",
    "okra", "brinjal", "grapes", "apple", "orange", "peas", "garlic",
]
CITIES = [
    "Delhi", "Mumbai", "Bengaluru", "Chennai", "Kolkata", "Hyderabad",
    "Pune", "Jaipur", "Lucknow", "Ahmedabad",
]
BASE_DEMAND = {
    "tomato": 1200, "onion": 1100, "potato": 1500, "wheat": 1800,
    "rice": 1600, "mango": 700, "banana": 950, "carrot": 650,
    "cauliflower": 650, "cabbage": 700, "spinach": 500, "chili": 450,
    "cucumber": 600, "okra": 500, "brinjal": 550, "grapes": 500,
    "apple": 600, "orange": 750, "peas": 450, "garlic": 400,
}
CITY_FACTOR = {
    city: factor for city, factor in zip(
        CITIES, [1.35, 1.45, 1.18, 1.12, 1.08, 1.05, 0.95, 0.90, 0.92, 0.98]
    )
}
PEAK_MONTHS = {
    "mango": (4, 5, 6), "grapes": (2, 3, 4), "apple": (8, 9, 10),
    "orange": (11, 12, 1), "peas": (11, 12, 1), "cauliflower": (11, 12, 1),
    "carrot": (11, 12, 1), "wheat": (3, 4, 5), "rice": (9, 10, 11),
    "tomato": (10, 11, 12), "onion": (11, 12, 1), "potato": (1, 2, 3, 10),
    "chili": (6, 7, 8), "spinach": (10, 11, 12, 1),
}
FEATURE_COLUMNS = [
    "crop", "city", "day_of_week", "month", "season", "lag_1", "lag_7",
    "lag_14", "rolling_mean_7", "rolling_mean_14", "price_per_kg",
    "supply_kg", "festival_indicator", "temperature_c", "rainfall_mm",
]


def season_for_month(month: int) -> str:
    if month in (3, 4, 5, 6):
        return "summer"
    if month in (7, 8, 9):
        return "monsoon"
    if month in (10, 11):
        return "post_monsoon"
    return "winter"


def known_inputs(crop: str, city: str, date: pd.Timestamp, rng: np.random.Generator) -> dict:
    peak_months = PEAK_MONTHS.get(crop, ())
    peak = date.month in peak_months
    seasonal_factor = 1.25 if peak else 0.92
    base = BASE_DEMAND[crop] * CITY_FACTOR[city]
    price = max(8.0, base / 38 * (0.95 if peak else 1.05) + rng.normal(0, 2.0))
    supply = max(50.0, base * (0.95 if peak else 0.8) + rng.normal(0, base * 0.08))
    festival = int(date.month in (10, 11) and date.day in range(1, 9))
    temperature = 30 + 7 * np.sin((date.month - 4) * 2 * np.pi / 12) + rng.normal(0, 2.5)
    rainfall = max(0.0, (12 if date.month in (6, 7, 8, 9) else 2) + rng.normal(0, 5))
    return {
        "crop": crop,
        "city": city,
        "day_of_week": date.dayofweek,
        "month": date.month,
        "season": season_for_month(date.month),
        "price_per_kg": round(price, 2),
        "supply_kg": round(supply, 2),
        "festival_indicator": festival,
        "temperature_c": round(float(temperature), 2),
        "rainfall_mm": round(float(rainfall), 2),
        "_base": base,
        "_seasonal_factor": seasonal_factor,
    }


def generate(seed: int = 42, start_date: str = "2024-01-01") -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    start = pd.Timestamp(start_date)
    rows = []
    for crop in CROPS:
        for city in CITIES:
            history = []
            city_crop_factor = CITY_FACTOR[city] * BASE_DEMAND[crop]
            for offset in range(64):
                date = start + pd.Timedelta(days=offset)
                known = known_inputs(crop, city, date, rng)
                base = known.pop("_base")
                seasonal = known.pop("_seasonal_factor")
                previous = history[-1] if history else base
                weekly = 1 + 0.12 * np.sin(2 * np.pi * date.dayofweek / 7)
                price_effect = max(0.65, 1 - 0.012 * (known["price_per_kg"] - base / 38))
                supply_effect = min(1.25, 0.78 + 0.22 * known["supply_kg"] / max(base, 1))
                festival_effect = 1.18 if known["festival_indicator"] else 1
                trend = 1 + 0.0007 * offset
                demand = max(
                    10,
                    (0.28 * previous + 0.72 * base * seasonal * weekly
                     * price_effect * supply_effect * festival_effect * trend)
                    + rng.normal(0, base * 0.07),
                )
                history.append(float(demand))
                if offset < 14:
                    continue
                prior = history[:-1]
                known.update({
                    "date": date.strftime("%Y-%m-%d"),
                    "lag_1": round(prior[-1], 2),
                    "lag_7": round(prior[-7], 2),
                    "lag_14": round(prior[-14], 2),
                    "rolling_mean_7": round(float(np.mean(prior[-7:])), 2),
                    "rolling_mean_14": round(float(np.mean(prior[-14:])), 2),
                    "target_demand_kg": round(float(demand), 2),
                })
                rows.append(known)
    data = pd.DataFrame(rows)
    data = data[["date", *FEATURE_COLUMNS, "target_demand_kg"]]
    return data.sort_values(["date", "crop", "city"]).reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate deterministic synthetic produce demand.")
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "data" / "synthetic_demand.csv")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    data = generate(seed=args.seed)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    data.to_csv(args.output, index=False)
    print(f"Wrote {len(data)} records to {args.output}")
    print(f"Crops: {data['crop'].nunique()}, cities: {data['city'].nunique()}, "
          f"days per crop-city: {data.groupby(['crop', 'city']).size().min()}–"
          f"{data.groupby(['crop', 'city']).size().max()}")


if __name__ == "__main__":
    main()
