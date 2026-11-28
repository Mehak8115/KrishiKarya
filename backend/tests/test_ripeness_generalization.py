import io
import unittest
from unittest.mock import MagicMock, patch

import numpy as np
import torch
from PIL import Image, ImageDraw

import app.ai_service as ai_service
from app.ai_service import (
    AIModelRegistry,
    _estimate_visible_anomaly_area,
    _ripeness_view,
)


class _FixedLogits(torch.nn.Module):
    def __init__(self, probabilities):
        super().__init__()
        self.logits = torch.tensor(probabilities, dtype=torch.float32).log()

    def forward(self, _images):
        return self.logits.unsqueeze(0)


class RipenessGeneralizationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        ai_service._ensure_torch()

    def test_stage_scores_are_conditioned_on_selected_crop(self):
        result = _ripeness_view(
            ["banana_Ripe", "banana_Unripe", "orange_Ripe", "orange_Unripe"],
            np.array([0.36, 0.14, 0.10, 0.40]),
        )

        self.assertEqual(result.crop, "Banana")
        self.assertEqual(result.stage, "ripe")
        self.assertAlmostEqual(result.stage_scores["ripe"], 0.72)

    def test_low_confidence_produce_is_not_claimed_as_identified(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.produce_model = (_FixedLogits([0.69, 0.31]), ["Banana", "Orange"])
        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ):
            result = registry.identify_produce(b"")

        self.assertFalse(result["identified"])
        self.assertIsNone(result["name"])
        self.assertEqual(result["candidate"], "Banana")

    def test_ripeness_is_withheld_for_crops_without_ripeness_training_data(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.image_models["ripeness"] = (
            _FixedLogits([0.8, 0.2]),
            ["mango_Ripe", "mango_Unripe"],
        )
        registry.produce_model = (
            _FixedLogits([0.95, 0.05]),
            ["Potato", "Mango"],
        )

        with (
            patch.object(
                AIModelRegistry,
                "_image_tensor_with_transform",
                return_value=torch.zeros(1, 3, 96, 96),
            ),
            patch.object(
                AIModelRegistry,
                "_image_tensor",
                return_value=torch.zeros(1, 3, 160, 160),
            ),
        ):
            result = registry.predict_image("ripeness", b"", "potato.png")

        self.assertEqual(result["status"], "Uncertain")
        self.assertEqual(result["detail"]["produce"], "Potato")
        self.assertFalse(result["detail"]["ripeness_supported"])
        self.assertEqual(result["detail"]["stage"], "uncertain")

    def test_disease_result_uses_identified_crop_and_plain_language(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.image_models["disease"] = (
            _FixedLogits([0.85, 0.15]),
            ["Mango__Rotten", "Potato__Rotten"],
        )
        registry.disease_class_precision = {"Mango__Rotten": 0.67}
        identification = {
            "identified": True,
            "name": "Mango",
            "confidence": 90.0,
        }

        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ), patch(
            "app.ai_service._estimate_visible_anomaly_area",
            return_value=(4.2, "Experimental color-contrast estimate."),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "mango.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Disease Detected")
        self.assertEqual(result["confidence"], 67)
        self.assertEqual(result["badge_label"], "Spoilage detected")
        self.assertEqual(result["detail"]["produce"], "Mango")
        self.assertEqual(result["detail"]["confidence_level"], "Moderate confidence")
        self.assertEqual(result["detail"]["disease_name"], "Fruit rot symptoms")
        self.assertIn("4.2%", result["detail"]["affected_area"])
        self.assertEqual(
            result["detail"]["severity"],
            "Low visual anomaly (experimental; not disease severity).",
        )
        self.assertNotIn("Mango__Rotten", str(result))
        self.assertNotIn("Potato__Rotten", str(result))

    def test_low_disease_confidence_keeps_candidate_visible_as_unconfirmed(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.image_models["disease"] = (
            _FixedLogits([0.85, 0.15]),
            ["Potato__Late_Blight", "Potato__Healthy"],
        )
        registry.disease_class_precision = {"Potato__Late_Blight": 0.45}
        identification = {
            "identified": True,
            "name": "Potato",
            "confidence": 90.0,
        }

        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ), patch(
            "app.ai_service._estimate_visible_anomaly_area",
            return_value=(22.8, "Experimental color-contrast estimate."),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "potato.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Uncertain")
        self.assertEqual(result["badge_label"], "Possible finding (low confidence)")
        self.assertEqual(
            result["detail"]["candidate_disease"],
            "Late-blight-like lesions",
        )
        self.assertEqual(result["detail"]["raw_model_confidence_pct"], 85.0)
        self.assertEqual(result["detail"]["class_precision_cap_pct"], 45.0)
        self.assertTrue(result["detail"]["confidence_assessed"])
        self.assertEqual(result["detail"]["confidence_level"], "Uncertain")
        self.assertIn("verify manually", result["detail"]["detected_issue"])
        self.assertEqual(
            result["detail"]["severity"],
            "High visual anomaly (experimental; not disease severity).",
        )

    def test_disease_prediction_is_withheld_when_crop_is_unidentified(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.image_models["disease"] = (
            _FixedLogits([0.95, 0.05]),
            ["Mango__Rotten", "Potato__Rotten"],
        )
        identification = {
            "identified": False,
            "name": None,
            "candidate": "Mango",
            "confidence": 55.0,
        }

        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ), patch(
            "app.ai_service._estimate_visible_anomaly_area",
            return_value=(None, "Use one crop close-up against a plain background."),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "unknown.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Uncertain")
        self.assertEqual(result["confidence"], 0)
        self.assertEqual(result["detail"]["produce"], "Mango")
        self.assertFalse(result["detail"]["confidence_assessed"])
        self.assertEqual(result["detail"]["produce_confidence"], 55.0)
        self.assertIn("55.0%", result["detail"]["reason"])
        self.assertIn("70% is required", result["detail"]["reason"])
        self.assertEqual(
            result["detail"]["severity"],
            "Not assessed; no reliable visual-area estimate.",
        )

    def test_visual_area_estimate_can_be_shown_without_a_disease_diagnosis(self):
        registry = AIModelRegistry()
        registry._torch_models_loaded = True
        registry.image_models["disease"] = (
            _FixedLogits([0.95, 0.05]),
            ["Mango__Rotten", "Potato__Rotten"],
        )
        identification = {
            "identified": False,
            "name": None,
            "candidate": "Mango",
            "confidence": 55.0,
        }

        with patch.object(
            AIModelRegistry,
            "_image_tensor_with_transform",
            return_value=torch.zeros(1, 3, 96, 96),
        ), patch(
            "app.ai_service._estimate_visible_anomaly_area",
            return_value=(9.5, "Experimental color-contrast estimate."),
        ):
            result = registry.predict_image(
                "disease",
                b"",
                "mango.png",
                produce_identification=identification,
            )

        self.assertEqual(result["status"], "Uncertain")
        self.assertEqual(result["confidence"], 0)
        self.assertIn("9.5%", result["detail"]["affected_area"])
        self.assertIn("not confirmed lesion area", result["detail"]["affected_area"])
        self.assertIn("Moderate visual anomaly", result["detail"]["severity"])
        self.assertIn("does not confirm disease", result["recommendation"])
        self.assertIn("keep visibly damaged items separate", result["detail"]["spread_risk"])

    def test_area_heuristic_estimates_spot_pixels_on_a_single_item(self):
        image = Image.new("RGB", (192, 192), "white")
        draw = ImageDraw.Draw(image)
        draw.ellipse((32, 24, 160, 168), fill=(190, 145, 98))
        draw.ellipse((102, 83, 130, 111), fill=(65, 45, 33))
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")

        estimate, note = _estimate_visible_anomaly_area(buffer.getvalue())

        self.assertIsNotNone(estimate)
        self.assertGreater(estimate, 3)
        self.assertLess(estimate, 7)
        self.assertIn("Experimental", note)

    def test_area_heuristic_declines_a_multi_item_image(self):
        image = Image.new("RGB", (192, 192), "white")
        draw = ImageDraw.Draw(image)
        draw.ellipse((10, 40, 88, 150), fill=(190, 145, 98))
        draw.ellipse((104, 40, 182, 150), fill=(190, 145, 98))
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")

        estimate, note = _estimate_visible_anomaly_area(buffer.getvalue())

        self.assertIsNone(estimate)
        self.assertIn("single-item", note)

    def test_disease_request_loads_only_the_required_image_model(self):
        registry = AIModelRegistry()
        model = MagicMock()
        checkpoint = {
            "class_names": ["Mango__Rotten"],
            "state_dict": {},
        }
        with (
            patch.object(ai_service, "_ensure_torch"),
            patch.object(ai_service, "_build_mobilenet", return_value=model),
            patch.object(ai_service._torch, "load", return_value=checkpoint) as load,
            patch("pathlib.Path.is_file", return_value=True),
        ):
            registry._load_image_models(
                tasks=("disease",),
                include_produce=False,
            )

        self.assertEqual(load.call_count, 1)
        self.assertEqual(set(registry.image_models), {"disease"})
        self.assertIsNone(registry.produce_model)


if __name__ == "__main__":
    unittest.main()
