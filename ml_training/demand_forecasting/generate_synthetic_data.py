"""
Synthetic demand dataset generator for Krishi Karya demand forecasting.
Generates ~10,000 daily crop-city observations with realistic Indian
agricultural demand patterns.

Seed: 42 | Records: exactly target_rows (see bottom)
Clearly synthetic — does not represent real market transactions.
"""

import numpy as np
import pandas as pd
from pathlib import Path
from datetime import date, timedelta
import json

SEED = 42
rng  = np.random.default_rng(SEED)

# ── Domain configuration ───────────────────────────────────────────────────────
CROPS = [
    "tomato", "onion", "potato", "wheat", "rice", "mango", "banana",
    "apple", "grapes", "orange", "carrot", "cabbage", "cauliflower",
    "spinach", "peas", "corn", "sugarcane", "turmeric", "ginger", "garlic",
]

CITIES = [
    "Delhi", "Mumbai", "Kolkata", "Chennai", "Hyderabad",
    "Bengaluru", "Ahmedabad", "Jaipur", "Lucknow", "Pune",
]

# Base daily demand in kg, price base, supply base per crop
CROP_CONFIG = {
    "tomato":      {"base_demand": 5000, "base_price": 25, "base_supply": 6000},
    "onion":       {"base_demand": 4500, "base_price": 20, "base_supply": 5000},
    "potato":      {"base_demand": 4000, "base_price": 18, "base_supply": 4500},
    "wheat":       {"base_demand": 3000, "base_price": 22, "base_supply": 3500},
    "rice":        {"base_demand": 3500, "base_price": 35, "base_supply": 4000},
    "mango":       {"base_demand": 2000, "base_price": 55, "base_supply": 2200},
    "banana":      {"base_demand": 2500, "base_price": 30, "base_supply": 2800},
    "apple":       {"base_demand": 1500, "base_price": 80, "base_supply": 1600},
    "grapes":      {"base_demand": 1200, "base_price": 70, "base_supply": 1300},
    "orange":      {"base_demand": 1800, "base_price": 40, "base_supply": 2000},
    "carrot":      {"base_demand": 1500, "base_price": 28, "base_supply": 1700},
    "cabbage":     {"base_demand": 1200, "base_price": 15, "base_supply": 1400},
    "cauliflower": {"base_demand": 1100, "base_price": 20, "base_supply": 1200},
    "spinach":     {"base_demand":  900, "base_price": 25, "base_supply": 1000},
    "peas":        {"base_demand": 1000, "base_price": 45, "base_supply": 1100},
    "corn":        {"base_demand": 1300, "base_price": 20, "base_supply": 1500},
    "sugarcane":   {"base_demand": 2000, "base_price": 12, "base_supply": 2200},
    "turmeric":    {"base_demand":  600, "base_price": 90, "base_supply":  650},
    "ginger":      {"base_demand":  500, "base_price": 85, "base_supply":  550},
    "garlic":      {"base_demand":  700, "base_price": 75, "base_supply":  750},
}

# City demand multipliers
CITY_MULTIPLIERS = {
    "Delhi": 1.8, "Mumbai": 1.7, "Kolkata": 1.4, "Chennai": 1.3,
    "Hyderabad": 1.2, "Bengaluru": 1.3, "Ahmedabad": 1.1,
    "Jaipur": 0.9, "Lucknow": 1.0, "Pune": 1.1,
}

# Seasonal demand factors per crop
# keys: summer(3-6), monsoon(7-9), post_monsoon(10-11), winter(12-2)
SEASONAL = {
    "tomato":      {"summer": 0.9, "monsoon": 0.8, "post_monsoon": 1.1, "winter": 1.3},
    "onion":       {"summer": 1.0, "monsoon": 1.1, "post_monsoon": 1.2, "winter": 0.9},
    "potato":      {"summer": 1.0, "monsoon": 0.9, "post_monsoon": 1.0, "winter": 1.2},
    "wheat":       {"summer": 0.8, "monsoon": 0.7, "post_monsoon": 1.3, "winter": 1.3},
    "rice":        {"summer": 0.9, "monsoon": 1.4, "post_monsoon": 1.1, "winter": 0.8},
    "mango":       {"summer": 1.8, "monsoon": 0.6, "post_monsoon": 0.5, "winter": 0.4},
    "banana":      {"summer": 1.2, "monsoon": 0.9, "post_monsoon": 1.0, "winter": 1.1},
    "apple":       {"summer": 0.7, "monsoon": 1.4, "post_monsoon": 1.5, "winter": 1.0},
    "grapes":      {"summer": 1.5, "monsoon": 0.6, "post_monsoon": 0.8, "winter": 0.7},
    "orange":      {"summer": 0.7, "monsoon": 0.8, "post_monsoon": 1.3, "winter": 1.5},
    "carrot":      {"summer": 0.7, "monsoon": 0.8, "post_monsoon": 1.1, "winter": 1.5},
    "cabbage":     {"summer": 0.8, "monsoon": 0.9, "post_monsoon": 1.1, "winter": 1.3},
    "cauliflower": {"summer": 0.7, "monsoon": 0.8, "post_monsoon": 1.1, "winter": 1.5},
    "spinach":     {"summer": 0.8, "monsoon": 0.9, "post_monsoon": 1.0, "winter": 1.4},
    "peas":        {"summer": 0.5, "monsoon": 0.6, "post_monsoon": 1.2, "winter": 1.8},
    "corn":        {"summer": 1.1, "monsoon": 1.3, "post_monsoon": 0.9, "winter": 0.8},
    "sugarcane":   {"summer": 1.1, "monsoon": 1.0, "post_monsoon": 0.9, "winter": 0.9},
    "turmeric":    {"summer": 1.0, "monsoon": 0.9, "post_monsoon": 1.1, "winter": 1.0},
    "ginger":      {"summer": 0.9, "monsoon": 1.1, "post_monsoon": 1.1, "winter": 1.0},
    "garlic":      {"summer": 1.0, "monsoon": 1.0, "post_monsoon": 1.1, "winter": 1.1},
}

# Indian festival dates (month, day) — approximate
FESTIVALS = {
    (1, 14): 1, (1, 26): 1,
    (3, 25): 1,                        # Holi (approx)
    (4, 14): 1,                        # Baisakhi
    (8, 15): 1,                        # Independence Day
    (9, 7): 1,                         # Ganesh Chaturthi (approx)
    (10, 2): 1,                        # Gandhi Jayanti
    (10, 24): 1,                       # Dussehra (approx)
    (11, 1): 1, (11, 3): 1,            # Diwali window
    (11, 15): 1,                       # Chhath
    (12, 25): 1,                       # Christmas
}

def season(month: int) -> str:
    if month in (3, 4, 5, 6):   return "summer"
    if month in (7, 8, 9):      return "monsoon"
    if month in (10, 11):       return "post_monsoon"
    return "winter"

def temp_and_rain(month: int, city: str) -> tuple[float, float]:
    """Synthetic temperature and rainfall based on season and rough city profile."""
    base_temp = {
        "Delhi": [15,17,22,30,37,39,34,32,32,27,20,15],
        "Mumbai": [24,24,27,30,32,30,27,27,28,29,27,25],
        "Kolkata": [19,22,27,32,33,32,30,30,30,29,24,20],
        "Chennai": [25,27,29,32,35,35,32,31,30,29,27,25],
        "Hyderabad": [22,24,28,32,35,33,29,28,28,27,24,22],
        "Bengaluru": [20,22,25,28,29,26,24,24,24,24,22,20],
        "Ahmedabad": [18,21,27,33,38,36,32,30,30,33,27,20],
        "Jaipur": [14,17,23,30,37,37,32,30,29,28,20,15],
        "Lucknow": [14,17,23,30,36,36,32,30,29,27,20,15],
        "Pune": [19,21,25,29,32,28,25,24,24,27,24,21],
    }
    rain_base = {
        "summer": 5, "monsoon": 180, "post_monsoon": 30, "winter": 8,
    }
    s = season(month)
    t = base_temp.get(city, [25]*12)[month-1] + rng.normal(0, 1.5)
    r = max(0, rain_base[s] + rng.normal(0, rain_base[s] * 0.3))
    return round(float(t), 1), round(float(r), 1)

# ── Generate per crop-city series ─────────────────────────────────────────────
START_DATE = date(2022, 1, 1)
DAYS       = 51    # 20 crops × 10 cities × 51 days ≈ 10 200 rows

all_rows = []

for crop in CROPS:
    cfg   = CROP_CONFIG[crop]
    seas  = SEASONAL[crop]
    base  = cfg["base_demand"]

    for city in CITIES:
        city_mult = CITY_MULTIPLIERS[city]
        # Slight long-term trend (+/- 0.5% per 50 days)
        trend_rate = rng.uniform(-0.005, 0.015) / 50

        # We need 14 warmup days to compute lag_14 — generate extra and discard
        warmup = 14
        total_days = DAYS + warmup

        # Seed the demand series
        demand_series = []
        price_series  = []
        supply_series = []
        d0 = START_DATE - timedelta(days=warmup)

        for offset in range(total_days):
            current_date = d0 + timedelta(days=offset)
            m = current_date.month
            dow = current_date.weekday()
            s   = season(m)

            seasonal_factor = seas[s]
            # Weekend slight uptick
            weekend_factor  = 1.05 if dow >= 5 else 1.0
            # Festival
            festival_flag   = int((m, current_date.day) in FESTIVALS)
            festival_boost  = 1.15 if festival_flag else 1.0
            # Long-term trend
            trend_factor    = 1.0 + trend_rate * offset

            demand = (base * city_mult * seasonal_factor * weekend_factor
                      * festival_boost * trend_factor
                      * rng.lognormal(0, 0.08))
            demand = max(50.0, round(float(demand), 2))

            # Price: inverse supply/demand pressure + seasonal noise
            base_price = cfg["base_price"] * (1.0 + seasonal_factor * 0.1)
            if len(demand_series) >= 7:
                prev_avg = np.mean(demand_series[-7:])
                demand_ratio = demand / (prev_avg + 1e-6)
                price_factor = 0.9 + 0.2 * np.clip(demand_ratio, 0.5, 1.5)
            else:
                price_factor = 1.0
            price  = max(1.0, round(float(base_price * price_factor * rng.lognormal(0, 0.05)), 2))
            supply = round(float(demand * rng.uniform(0.8, 1.3)), 2)

            demand_series.append(demand)
            price_series.append(price)
            supply_series.append(supply)

        # Build rows using only the non-warmup portion
        for offset in range(warmup, total_days):
            current_date = d0 + timedelta(days=offset)
            m   = current_date.month
            dow = current_date.weekday()
            s   = season(m)

            lag1   = demand_series[offset - 1]
            lag7   = demand_series[offset - 7]
            lag14  = demand_series[offset - 14]
            roll7  = round(float(np.mean(demand_series[offset-7:offset])), 2)
            roll14 = round(float(np.mean(demand_series[offset-14:offset])), 2)

            temp, rain = temp_and_rain(m, city)
            festival_flag = int((m, current_date.day) in FESTIVALS)

            all_rows.append({
                "date":               current_date.strftime("%Y-%m-%d"),
                "crop":               crop,
                "city":               city,
                "day_of_week":        dow,
                "month":              m,
                "season":             s,
                "lag_1":              round(lag1, 2),
                "lag_7":              round(lag7, 2),
                "lag_14":             round(lag14, 2),
                "rolling_mean_7":     roll7,
                "rolling_mean_14":    roll14,
                "price_per_kg":       price_series[offset],
                "supply_kg":          supply_series[offset],
                "festival_indicator": festival_flag,
                "temperature_c":      temp,
                "rainfall_mm":        rain,
                "target_demand_kg":   demand_series[offset],
            })

df = pd.DataFrame(all_rows)
df.sort_values(["crop", "city", "date"], inplace=True)
df.reset_index(drop=True, inplace=True)

# ── Save ───────────────────────────────────────────────────────────────────────
OUT_DIR = Path(__file__).parent / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)
csv_path = OUT_DIR / "synthetic_demand.csv"
df.to_csv(csv_path, index=False)

print(f"Generated {len(df)} rows × {len(df.columns)} columns")
print(f"Crops: {len(CROPS)} | Cities: {len(CITIES)} | Days/pair: {DAYS}")
print(f"Saved → {csv_path}")
print("\nColumn list:")
for c in df.columns:
    print(f"  {c}: {df[c].dtype}  range [{df[c].min()}, {df[c].max()}]")
