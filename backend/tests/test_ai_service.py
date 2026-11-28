import unittest
from unittest.mock import patch

import numpy as np
import torch

from app.ai_service import (
    AIModelRegistry,
    _RipenessView,
    _confidence_level,
    _crop_from_label,
    _plain_disease_name,
    _reconcile_quality_with_disease,
    _ripeness_view,
    _ripeness_views_consistent,
)


class _FixedLogits(torch.nn.Module):
    def __init__(self, probabilities):
        super().__init__()
        self.logits = torch.tensor(probabilities, dtype=torch.float32).log()

    def forward(self, _images):
        return self.logits.unsqueeze(0)


class RipenessInferenceTests(unittest.TestCase):
    def test_stage_scores_are_conditioned_on_selected_crop(self):
        classes = [
            "banana_Ripe",
            "banana_Unripe",
            "orange_Ripe",
            "orange_Unripe",
        ]
        probabilities = np.array([0.36, 0.14, 0.10, 0.40])

        result = _ripeness_view(classes, probabilities)

        self.assertEqual(result.crop, "Banana")
        self.assertEqual(result.stage, "ripe")
        self.assertAlmostEqual(result.stage_scores["ripe"], 0.72)

    def test_scale_disagreement_makes_result_unreliable(self):
        primary = _RipenessView("Orange", "ripe", 0.78, 0.71, {})
        secondary = _RipenessView("Orange", "underripe", 0.45, 0.68, {})

        self.assertFalse(_ripeness_views_consistent(primary, secondary))

    def test_consistent_views_at_confidence_cutoff_are_accepted(self):
        primary = _RipenessView("Banana", "ripe", 0.55, 0.82, {})
        secondary = _RipenessView("Banana", "ripe", 0.55, 0.80, {})

        self.assertTrue(_ripeness_views_consistent(primary, secondary))

    def test_low_crop_confidence_makes_result_unreliable(self):
        primary = _RipenessView("Banana", "ripe", 0.54, 0.82, {})
        secondary = _RipenessView("Banana", "ripe", 0.76, 0.80, {})

        self.assertFalse(_ripeness_views_consistent(primary, secondary))

    def test_produce_below_seventy_percent_is_not_identified(self):
        registry = AIModelRegistry()
        registry.produce_model = (
            _FixedLogits([0.69, 0.31]),
            ["Banana", "Orange"],
        )
        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ):
            result = registry.identify_produce(b"")

        self.assertFalse(result["identified"])
        self.assertIsNone(result["name"])
        self.assertEqual(result["candidate"], "Banana")

    def test_low_quality_confidence_still_returns_provisional_grade(self):
        registry = AIModelRegistry()
        registry.image_models["quality"] = (
            _FixedLogits([0.10, 0.10, 0.424, 0.376]),
            ["Good_apple", "Bad_apple", "Good_banana", "Bad_banana"],
        )
        identification = {
            "identified": True,
            "name": "Banana",
            "confidence": 90.0,
        }
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 160, 160),
        ):
            result = registry.predict_image(
                "quality",
                b"",
                "test.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "B")
        self.assertEqual(result["detail"]["grade"], "B")
        self.assertEqual(result["confidence"], 53)

    def test_quality_grade_does_not_require_produce_identification(self):
        registry = AIModelRegistry()
        registry.image_models["quality"] = (
            _FixedLogits([0.85, 0.15]),
            ["Good_apple", "Bad_apple"],
        )
        identification = {
            "identified": False,
            "name": None,
            "candidate": "Apple",
            "confidence": 42.0,
        }
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 160, 160),
        ):
            result = registry.predict_image(
                "quality",
                b"",
                "test.png",
                produce_identification=identification,
            )

        self.assertEqual(result["detail"]["grade"], "A")
        self.assertFalse(result["detail"]["produce_identified"])
        self.assertIsNone(result["detail"]["produce"])
        self.assertEqual(result["confidence"], 85)

    def test_analyze_all_returns_quality_when_produce_is_unidentified(self):
        registry = AIModelRegistry()
        registry.image_models["quality"] = (
            _FixedLogits([0.85, 0.15]),
            ["Good_apple", "Bad_apple"],
        )
        registry.image_models["ripeness"] = (
            _FixedLogits([0.85, 0.15]),
            ["Apple_Ripe", "Apple_Unripe"],
        )
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 160, 160),
        ):
            analysis = registry.analyze_all(b"", "test.png")

        self.assertEqual(analysis["results"]["quality"]["detail"]["grade"], "A")
        self.assertTrue(analysis["results"]["quality"])
        self.assertIn("not confidently identified", analysis["summary"])
        self.assertEqual(analysis["results"]["ripeness"]["status"], "Uncertain")

    def test_disease_result_is_filtered_to_identified_crop_and_plain_language(self):
        registry = AIModelRegistry()
        registry.image_models["disease"] = (
            _FixedLogits([0.85, 0.15]),
            ["Mango__Rotten", "Potato__Rotten"],
        )
        registry.disease_class_precision = {"Mango__Rotten": 0.85}
        identification = {
            "identified": True,
            "name": "Mango",
            "confidence": 90.0,
        }
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 96, 96),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "test.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Disease Detected")
        self.assertEqual(result["detail"]["disease_name"], "Fruit rot symptoms")
        self.assertNotIn("Mango__Rotten", str(result))
        self.assertNotIn("Potato__Rotten", str(result))
        self.assertEqual(result["detail"]["severity"], "Unassessed")
        self.assertEqual(result["detail"]["affected_part"], "Fruit or skin")

    def test_task_model_crop_disagreement_reduces_confidence(self):
        registry = AIModelRegistry()
        registry.image_models["disease"] = (
            _FixedLogits([0.55, 0.45]),
            ["Mango__Rotten", "Potato__Rotten"],
        )
        identification = {
            "identified": True,
            "name": "Mango",
            "confidence": 90.0,
        }
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 96, 96),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "test.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Uncertain")
        self.assertEqual(result["confidence"], 55)
        self.assertEqual(result["detail"]["affected_part"], "Uncertain")

    def test_disease_confidence_is_capped_by_held_out_class_precision(self):
        registry = AIModelRegistry()
        registry.image_models["disease"] = (
            _FixedLogits([0.95, 0.05]),
            ["Banana__Rotten", "Potato__Rotten"],
        )
        registry.disease_class_precision = {"Banana__Rotten": 0.62}
        identification = {
            "identified": True,
            "name": "Banana",
            "confidence": 95.0,
        }
        with patch.object(
            AIModelRegistry,
            "_image_tensor",
            return_value=torch.zeros(1, 3, 96, 96),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "test.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Disease Detected")
        self.assertEqual(result["confidence"], 62)
        self.assertIn("Moderate confidence", result["detail"]["confidence_level"])

    def test_confidence_bands_match_requested_thresholds(self):
        self.assertEqual(_confidence_level(0.59)[1], "Uncertain")
        self.assertEqual(_confidence_level(0.60)[1], "Moderate confidence")
        self.assertEqual(_confidence_level(0.79)[1], "Moderate confidence")
        self.assertEqual(_confidence_level(0.80)[1], "High confidence")

    def test_crop_and_disease_labels_are_normalised_for_display(self):
        self.assertEqual(_crop_from_label("Pepper__bell___Healthy"), "Bell pepper")
        self.assertEqual(_crop_from_label("Good_pomegranate"), "Pomegranate")
        self.assertEqual(_plain_disease_name("Potato___Late_Blight"), "Late-blight-like lesions")

    def test_quality_grade_is_reconciled_with_confident_fruit_disease_cues(self):
        quality = {
            "status": "A",
            "badge": "good",
            "badge_label": "Grade A",
            "confidence": 92,
            "detail": {
                "grade": "A",
                "market_tier": "Premium",
                "estimated_market_price": "Premium price",
            },
            "recommendation": "Sell as premium produce.",
        }
        disease = {
            "status": "Disease Detected",
            "confidence": 88,
            "detail": {"affected_part": "Fruit or skin"},
        }

        _reconcile_quality_with_disease(quality, disease)

        self.assertEqual(quality["status"], "C")
        self.assertEqual(quality["detail"]["grade"], "C")
        self.assertEqual(quality["detail"]["market_tier"], "Discount / processing")
        self.assertIn("manual inspection", quality["badge_label"])

    def test_high_confidence_fruit_disease_cues_cap_grade_b_at_c(self):
        quality = {
            "status": "B",
            "badge": "warn",
            "badge_label": "Grade B",
            "confidence": 72,
            "detail": {"grade": "B"},
            "recommendation": "Sort into standard retail lots.",
        }
        disease = {
            "status": "Disease Detected",
            "confidence": 85,
            "detail": {"affected_part": "Fruit or skin"},
        }

        _reconcile_quality_with_disease(quality, disease)

        self.assertEqual(quality["status"], "C")
        self.assertEqual(quality["confidence"], 72)
        self.assertEqual(quality["badge"], "warn")


if __name__ == "__main__":
    unittest.main()
