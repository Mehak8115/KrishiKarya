import unittest
from datetime import date, timedelta

from app.ai_service import AIModelRegistry


class DemandForecastTests(unittest.TestCase):
    def test_bundled_model_loads_and_returns_forecast(self):
        registry = AIModelRegistry()
        registry.load()

        result = registry.forecast_demand("tomato", "Mumbai", 7)

        self.assertEqual(len(result["forecast"]), 7)
        self.assertEqual(
            result["forecast"][0]["date"],
            (date.today() + timedelta(days=1)).isoformat(),
        )
        self.assertTrue(all(point["forecast"] >= 0 for point in result["forecast"]))
        self.assertNotIn("experimental", result["insight"].lower())
        self.assertNotIn("experimental", result["notice"].lower())

    def test_all_listed_crop_forecasts_have_training_data(self):
        registry = AIModelRegistry()
        registry.load()

        for crop in registry.demand_data["crop"].unique():
            with self.subTest(crop=crop):
                result = registry.forecast_demand(crop, "Mumbai", 1)
                self.assertEqual(len(result["forecast"]), 1)
