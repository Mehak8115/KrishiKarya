"""
AI inference service — lazy torch import to avoid paging file error on startup.
PyTorch is only imported when the first image inference is requested.
"""
import io
import json
import logging
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from PIL import Image, ImageFilter, ImageOps

logger = logging.getLogger(__name__)
MODEL_ROOT = Path(__file__).parent / "ml_models"
PRODUCE_IDENTIFICATION_THRESHOLD = 0.70

DEMAND_FEATURES = [
    "crop", "city", "day_of_week", "month", "season", "lag_1", "lag_7",
    "lag_14", "rolling_mean_7", "rolling_mean_14", "price_per_kg",
    "supply_kg", "festival_indicator", "temperature_c", "rainfall_mm",
]


def _season(month: int) -> str:
    if month in (3, 4, 5, 6):   return "summer"
    if month in (7, 8, 9):      return "monsoon"
    if month in (10, 11):       return "post_monsoon"
    return "winter"


def _stage_from_label(label: str) -> Optional[str]:
    ending = label.lower().replace("-", "_").split("_")[-1]
    return {"unripe": "underripe", "underripe": "underripe",
            "ripe": "ripe", "overripe": "overripe"}.get(ending)


def _crop_from_label(label: str) -> str:
    """Extract the crop name from a model class label like 'Carrot_Rotten'."""
    parts = [part for part in re.split(r"_+", label.strip()) if part]
    if parts and parts[0].lower() in {"good", "bad"}:
        parts.pop(0)
    if not parts:
        return ""
    first = parts[0].casefold()
    # Handle Bell Pepper variants: Bell_Pepper_X, Bellpepper_X, Pepper_Bell_X
    if first == "bell" and len(parts) > 1 and parts[1].casefold() == "pepper":
        return "Bell pepper"
    if first in {"bellpepper"}:
        return "Bell pepper"
    if first == "pepper" and len(parts) > 1 and parts[1].casefold() == "bell":
        return "Bell pepper"
    return parts[0].replace("-", " ").title()


def _plain_disease_name(label: str) -> str:
    """Return a clean, human-readable disease name from a model class label."""
    parts = [part for part in re.split(r"_+", label.strip()) if part]
    if not parts:
        return "Uncertain"
    disease = " ".join(parts[1:]).casefold()
    if "healthy" in disease:
        return "Healthy"
    # Map well-known disease strings to clean names
    disease_map = [
        ("common_rust",           "Common Rust"),
        ("common rust",           "Common Rust"),
        ("gray_leaf_spot",        "Gray Leaf Spot"),
        ("gray leaf spot",        "Gray Leaf Spot"),
        ("northern_leaf_blight",  "Northern Leaf Blight"),
        ("northern leaf blight",  "Northern Leaf Blight"),
        ("late_blight",           "Late Blight"),
        ("late blight",           "Late Blight"),
        ("early_blight",          "Early Blight"),
        ("early blight",          "Early Blight"),
        ("leaf_blast",            "Leaf Blast"),
        ("leaf blast",            "Leaf Blast"),
        ("neck_blast",            "Neck Blast"),
        ("neck blast",            "Neck Blast"),
        ("brown_spot",            "Brown Spot"),
        ("brown spot",            "Brown Spot"),
        ("brown_rust",            "Brown Rust"),
        ("brown rust",            "Brown Rust"),
        ("yellow_rust",           "Yellow Rust"),
        ("yellow rust",           "Yellow Rust"),
        ("black_rot",             "Black Rot"),
        ("black rot",             "Black Rot"),
        ("black_measles",         "Black Measles"),
        ("black measles",         "Black Measles"),
        ("bacterial_spot",        "Bacterial Spot"),
        ("bacterial spot",        "Bacterial Spot"),
        ("septoria_leaf_spot",    "Septoria Leaf Spot"),
        ("septoria leaf spot",    "Septoria Leaf Spot"),
        ("septoria",              "Septoria Leaf Spot"),
        ("leaf_blight",           "Leaf Blight"),
        ("leaf blight",           "Leaf Blight"),
        ("leaf_mold",             "Leaf Mold"),
        ("leaf mold",             "Leaf Mold"),
        ("mosaic_virus",          "Mosaic Virus"),
        ("mosaic virus",          "Mosaic Virus"),
        ("yellow_leaf_curl_virus","Yellow Leaf Curl Virus"),
        ("yellow leaf curl virus","Yellow Leaf Curl Virus"),
        ("target_spot",           "Target Spot"),
        ("target spot",           "Target Spot"),
        ("spider_mites",          "Spider Mites"),
        ("spider mites",          "Spider Mites"),
        ("hispa",                 "Hispa"),
        ("rust",                  "Rust"),
        ("scab",                  "Apple Scab"),
        ("powdery_mildew",        "Powdery Mildew"),
        ("powdery mildew",        "Powdery Mildew"),
        ("leaf_curl",             "Leaf Curl"),
        ("leaf curl",             "Leaf Curl"),
        ("leaf_scorch",           "Leaf Scorch"),
        ("leaf scorch",           "Leaf Scorch"),
        ("bacterial_blight",      "Bacterial Blight"),
        ("bacterial blight",      "Bacterial Blight"),
        ("algal_leaf",            "Algal Leaf Disease"),
        ("algal leaf",            "Algal Leaf Disease"),
        ("bird_eye_spot",         "Bird Eye Spot"),
        ("bird eye spot",         "Bird Eye Spot"),
        ("brown_blight",          "Brown Blight"),
        ("brown blight",          "Brown Blight"),
        ("red_leaf_spot",         "Red Leaf Spot"),
        ("red leaf spot",         "Red Leaf Spot"),
        ("red_rot",               "Red Rot"),
        ("red rot",               "Red Rot"),
        ("red_stripe",            "Red Stripe"),
        ("red stripe",            "Red Stripe"),
        ("cercospora",            "Cercospora Leaf Spot"),
        ("mosaic_disease",        "Mosaic Disease"),
        ("mosaic disease",        "Mosaic Disease"),
        ("green_mottle",          "Green Mottle"),
        ("green mottle",          "Green Mottle"),
        ("whitefly",              "Whitefly Infestation"),
        ("diabrotica",            "Diabrotica Pest Damage"),
        ("caterpillar",           "Caterpillar Damage"),
        ("southern_blight",       "Southern Blight"),
        ("southern blight",       "Southern Blight"),
        ("anthracnose",           "Anthracnose"),
        ("soft_rot",              "Soft Rot"),
        ("soft rot",              "Soft Rot"),
        ("ear_rot",               "Ear Rot"),
        ("ear rot",               "Ear Rot"),
        ("rotten",                "Fruit Rot / Spoilage"),
        ("rot",                   "Fruit Rot / Spoilage"),
        ("diseased",              "Disease Signs Detected"),
    ]
    disease_norm = disease.replace("_", " ")
    for key, name in disease_map:
        if key in disease_norm:
            return name
    if disease_norm.strip():
        return disease_norm.strip().title()
    return "Disease Signs Detected"


def _confidence_level(confidence: float) -> tuple[str, str]:
    if confidence < 0.40:
        return "warn", "Low confidence"
    if confidence < 0.70:
        return "warn", "Moderate confidence"
    return "good", "High confidence"


def _estimate_visible_anomaly_area(image_bytes: bytes) -> tuple[Optional[float], str]:
    """Estimate local color-outlier pixels only for isolated, single-item photos."""
    with Image.open(io.BytesIO(image_bytes)) as source:
        image = ImageOps.exif_transpose(source).convert("RGB").resize((192, 192))
    pixels = np.asarray(image, dtype=np.uint8)
    height, width = pixels.shape[:2]
    border_width = 8
    border = np.concatenate((
        pixels[:border_width].reshape(-1, 3),
        pixels[-border_width:].reshape(-1, 3),
        pixels[:, :border_width].reshape(-1, 3),
        pixels[:, -border_width:].reshape(-1, 3),
    ))
    background = np.median(border, axis=0)
    edge_variation = float(
        np.median(np.linalg.norm(border.astype(np.float32) - background, axis=1))
    )
    if edge_variation > 22:
        return None, "Use one crop close-up against a plain, contrasting background."

    color_distance = np.linalg.norm(
        pixels.astype(np.float32) - background.astype(np.float32), axis=2
    )
    foreground = color_distance > max(30, edge_variation * 3)
    mask_image = Image.fromarray((foreground * 255).astype(np.uint8))
    mask_image = (
        mask_image.filter(ImageFilter.MedianFilter(3))
        .filter(ImageFilter.MaxFilter(3))
        .filter(ImageFilter.MinFilter(3))
    )
    foreground = np.asarray(mask_image) > 0

    visited = np.zeros_like(foreground)
    largest_component: list[tuple[int, int]] = []
    second_component_size = 0
    for row, column in zip(*np.nonzero(foreground)):
        if visited[row, column]:
            continue
        visited[row, column] = True
        stack = [(int(row), int(column))]
        component: list[tuple[int, int]] = []
        while stack:
            current_row, current_column = stack.pop()
            component.append((current_row, current_column))
            for row_offset in (-1, 0, 1):
                for column_offset in (-1, 0, 1):
                    if row_offset == 0 and column_offset == 0:
                        continue
                    next_row = current_row + row_offset
                    next_column = current_column + column_offset
                    if (
                        0 <= next_row < height
                        and 0 <= next_column < width
                        and foreground[next_row, next_column]
                        and not visited[next_row, next_column]
                    ):
                        visited[next_row, next_column] = True
                        stack.append((next_row, next_column))
        if len(component) > len(largest_component):
            second_component_size = len(largest_component)
            largest_component = component
        else:
            second_component_size = max(second_component_size, len(component))

    total_pixels = height * width
    foreground_ratio = len(largest_component) / total_pixels
    if (
        foreground_ratio < 0.08
        or foreground_ratio > 0.85
        or second_component_size > len(largest_component) * 0.10
    ):
        return None, "Could not isolate one crop; use a single-item close-up."

    crop_mask = np.zeros_like(foreground)
    rows, columns = zip(*largest_component)
    crop_mask[rows, columns] = True
    interior = np.asarray(
        Image.fromarray((crop_mask * 255).astype(np.uint8)).filter(
            ImageFilter.MinFilter(5)
        )
    ) > 0
    if int(interior.sum()) < 100:
        return None, "Could not isolate enough visible crop surface to estimate."

    typical_surface_color = np.median(pixels[interior].astype(np.float32), axis=0)
    global_color_distance = np.linalg.norm(
        pixels.astype(np.float32) - typical_surface_color, axis=2
    )
    local_median = np.stack([
        np.asarray(
            Image.fromarray(pixels[:, :, channel]).filter(ImageFilter.MedianFilter(9)),
            dtype=np.float32,
        )
        for channel in range(3)
    ], axis=2)
    local_color_distance = np.linalg.norm(
        pixels.astype(np.float32) - local_median, axis=2
    )
    anomaly_ratio = float(
        np.count_nonzero(
            ((local_color_distance > 42) | (global_color_distance > 60)) & interior
        ) / interior.sum()
    )
    return round(anomaly_ratio * 100, 1), (
        "Experimental local color-contrast estimate, not a validated lesion measurement."
    )


@dataclass(frozen=True)
class _RipenessView:
    crop: str
    stage: str
    crop_confidence: float
    stage_confidence: float
    stage_scores: dict[str, float]


def _ripeness_view(
    class_names: list[str],
    probabilities,
    crop: Optional[str] = None,
) -> _RipenessView:
    crop_totals: dict[str, float] = {}
    crop_stages: dict[str, dict[str, float]] = {}
    for label, probability in zip(class_names, probabilities):
        label_crop = _crop_from_label(label)
        stage = _stage_from_label(label)
        if not label_crop or not stage:
            continue
        crop_totals[label_crop] = crop_totals.get(label_crop, 0.0) + float(probability)
        stages = crop_stages.setdefault(
            label_crop, {"ripe": 0.0, "underripe": 0.0, "overripe": 0.0}
        )
        stages[stage] += float(probability)

    if not crop_totals:
        return _RipenessView(crop or "Unknown", "uncertain", 0.0, 0.0, {})

    selected_crop = crop or max(crop_totals, key=crop_totals.get)
    crop_key = next(
        (name for name in crop_totals if name.casefold() == selected_crop.casefold()),
        None,
    )
    crop_confidence = crop_totals.get(crop_key, 0.0)
    stage_scores = {
        stage: score / crop_confidence if crop_confidence else 0.0
        for stage, score in crop_stages.get(
            crop_key, {"ripe": 0.0, "underripe": 0.0, "overripe": 0.0}
        ).items()
    }
    stage = max(stage_scores, key=stage_scores.get)
    return _RipenessView(
        crop_key or selected_crop,
        stage,
        crop_confidence,
        stage_scores[stage],
        stage_scores,
    )


def _ripeness_views_consistent(primary: _RipenessView, secondary: _RipenessView) -> bool:
    return (
        primary.crop.casefold() == secondary.crop.casefold()
        and primary.stage == secondary.stage
        and primary.crop_confidence >= 0.55
        and secondary.crop_confidence >= 0.55
    )


# ── Lazy torch loader ─────────────────────────────────────────────────────────
_torch_loaded = False
_torch = None
_nn    = None
_models_tv = None
_transforms_tv = None
_EVAL_TF = None
_PRODUCE_TF = None
_DISEASE_TF = None   # set after disease metadata is read (may differ from EVAL_TF size)

def _make_eval_tf(tv_transforms, img_size: int):
    """Build a centre-crop eval transform for a given image size."""
    return tv_transforms.Compose([
        tv_transforms.Resize(img_size + 20),
        tv_transforms.CenterCrop(img_size),
        tv_transforms.ToTensor(),
        tv_transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

def _ensure_torch():
    global _torch_loaded, _torch, _nn, _models_tv, _transforms_tv, _EVAL_TF, _PRODUCE_TF, _DISEASE_TF
    if _torch_loaded:
        return
    try:
        import torch
        import torch.nn as nn
        from torchvision import models as tv_models, transforms as tv_transforms
        _torch      = torch
        _nn         = nn
        _models_tv  = tv_models
        _transforms_tv = tv_transforms
        # Ripeness / quality use the old 160px pipeline unchanged
        _EVAL_TF = tv_transforms.Compose([
            tv_transforms.Resize(180),
            tv_transforms.CenterCrop(160),
            tv_transforms.ToTensor(),
            tv_transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])
        # Produce identification stays at 96px
        _PRODUCE_TF = tv_transforms.Compose([
            tv_transforms.Resize(104),
            tv_transforms.CenterCrop(96),
            tv_transforms.ToTensor(),
            tv_transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])
        # Disease default: read from metadata at model load time; fallback 96px
        _DISEASE_TF = _make_eval_tf(tv_transforms, 96)
        _torch_loaded = True
        logger.info("PyTorch loaded successfully")
    except Exception as e:
        logger.error("Could not load PyTorch: %s", e)
        raise RuntimeError(
            f"PyTorch failed to load: {e}. "
            "Ensure the system has enough virtual memory (paging file)."
        ) from e


def _build_mobilenet(num_classes: int):
    _ensure_torch()
    m = _models_tv.mobilenet_v2(weights=None)
    m.classifier = _nn.Sequential(
        _nn.Dropout(0.3),
        _nn.Linear(m.last_channel, num_classes),
    )
    return m


# ── Registry ──────────────────────────────────────────────────────────────────
class AIModelRegistry:
    def __init__(self):
        self.image_models: dict = {}   # task -> (model, class_names)
        self.disease_class_precision: dict[str, float] = {}
        self.produce_model = None
        self.demand_model  = None
        self.demand_data: Optional[pd.DataFrame] = None
        self._torch_models_loaded = False

    # Called at startup — only loads demand model (no torch needed)
    def load(self):
        self._load_demand()

    def _load_demand(self):
        model_path = MODEL_ROOT / "demand_forecasting" / "model.joblib"
        # Data lives two levels above the backend folder (at kk_new root)
        backend_root = Path(__file__).parents[3]  # kk_new
        data_path  = backend_root / "ml_training" / "demand_forecasting" / "data" / "synthetic_demand.csv"
        # Fallback: try one level up
        if not data_path.exists():
            data_path = Path(__file__).parents[2] / "ml_training" / "demand_forecasting" / "data" / "synthetic_demand.csv"
        if model_path.is_file() and data_path.is_file():
            try:
                self.demand_model = joblib.load(model_path)
                self.demand_data  = pd.read_csv(
                    data_path, parse_dates=["date"]
                ).sort_values("date")
                logger.info("Demand model loaded (%d rows)", len(self.demand_data))
            except Exception:
                logger.exception("Could not load demand model")
        else:
            logger.warning("Demand model/data not found — run demand_forecasting/train.py")

    # Called lazily on first image inference request
    def _load_image_models(
        self,
        tasks: Optional[tuple[str, ...]] = None,
        include_produce: bool = True,
    ):
        if self._torch_models_loaded:
            return
        load_all = tasks is None
        requested_tasks = tasks or (
            ("disease", "ripeness", "quality") if load_all else ()
        )
        _ensure_torch()
        for task in requested_tasks:
            if task in self.image_models:
                continue
            path = MODEL_ROOT / task / "model.pth"
            if not path.is_file():
                logger.warning("Image model missing: %s", path)
                continue
            try:
                ck = _torch.load(str(path), map_location="cpu", weights_only=True)
                class_names = ck["class_names"]
                model = _build_mobilenet(len(class_names))
                model.load_state_dict(ck["state_dict"])
                model.eval()
                self.image_models[task] = (model, class_names)
                logger.info("Loaded %s model (%d classes)", task, len(class_names))
            except Exception:
                logger.exception("Could not load %s model", task)

        produce_path = MODEL_ROOT / "produce_identification" / "model.pth"
        if include_produce and self.produce_model is None and produce_path.is_file():
            try:
                checkpoint = _torch.load(
                    str(produce_path), map_location="cpu", weights_only=True
                )
                class_names = checkpoint["class_names"]
                model = _build_mobilenet(len(class_names))
                model.load_state_dict(checkpoint["state_dict"])
                model.eval()
                self.produce_model = (model, class_names)
                logger.info(
                    "Loaded produce identification model (%d classes)",
                    len(class_names),
                )
            except Exception:
                logger.exception("Could not load produce identification model")

        if "disease" in requested_tasks and not self.disease_class_precision:
            metadata_path = MODEL_ROOT / "disease" / "metadata.json"
            try:
                metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
                self.disease_class_precision = {
                    class_name: float(precision) / 100
                    for class_name, precision in metadata.get(
                        "class_precision_pct", {}
                    ).items()
                }
                # Update the disease transform to match the trained model's input size
                disease_img_size = int(metadata.get("input_size", 96))
                global _DISEASE_TF
                if _transforms_tv is not None:
                    _DISEASE_TF = _make_eval_tf(_transforms_tv, disease_img_size)
                    logger.info(
                        "Disease transform set to %dpx (from metadata)", disease_img_size
                    )
            except (OSError, ValueError, TypeError):
                logger.exception("Could not load disease class precision metadata")
        if load_all:
            self._torch_models_loaded = True

    # ── Image tensor helper ───────────────────────────────────────────────────
    @staticmethod
    def _image_tensor(image_bytes: bytes):
        return AIModelRegistry._image_tensor_with_transform(image_bytes, _EVAL_TF)

    @staticmethod
    def _image_tensor_with_transform(image_bytes: bytes, transform):
        _ensure_torch()
        with Image.open(io.BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img).convert("RGB")
        return transform(img).unsqueeze(0)

    def identify_produce(self, image_bytes: bytes) -> dict:
        self._load_image_models(tasks=(), include_produce=True)
        if self.produce_model is None:
            return {
                "identified": False,
                "name": None,
                "candidate": None,
                "confidence": 0.0,
            }

        model, class_names = self.produce_model
        image = self._image_tensor_with_transform(image_bytes, _PRODUCE_TF)
        with _torch.inference_mode():
            probabilities = _torch.softmax(model(image), dim=1)[0].numpy()
        best_idx = int(np.argmax(probabilities))
        confidence = float(probabilities[best_idx])
        candidate = class_names[best_idx]
        identified = confidence >= PRODUCE_IDENTIFICATION_THRESHOLD
        return {
            "identified": identified,
            "name": candidate if identified else None,
            "candidate": candidate,
            "confidence": round(confidence * 100, 1),
        }

    @staticmethod
    def _unavailable_ripeness_result(
        identification: dict,
        supported_crops: list[str],
        filename: str,
        reason: str,
        ripeness_supported: bool,
    ) -> dict:
        identified = bool(identification.get("identified"))
        detail = {
            "produce": identification.get("name") or "Unidentified",
            "produce_identified": identified,
            "produce_confidence": identification.get("confidence", 0.0),
            "candidate": identification.get("candidate"),
            "stage": "uncertain",
            "stage_scores": {"ripe": 0.0, "underripe": 0.0, "overripe": 0.0},
            "estimated_shelf_life": "Not available",
            "reason": reason,
            "image": filename,
            "supported_classes": supported_crops,
            "ripeness_supported": ripeness_supported,
            "low_confidence": True,
            "top_predictions": [],
        }
        return {
            "status": "Uncertain",
            "badge": "warn",
            "badge_label": "Ripeness unavailable",
            "confidence": 0,
            "detail": detail,
            "recommendation": reason,
        }

    @staticmethod
    def _unavailable_disease_result(
        filename: str,
        produce: str,
        image_bytes: bytes,
        reason: str,
        produce_confidence: Optional[float] = None,
        produce_identified: bool = False,
        recommendation: Optional[str] = None,
    ) -> dict:
        anomaly_pct, measurement_note = _estimate_visible_anomaly_area(image_bytes)
        if anomaly_pct is None:
            affected_area = f"Not estimated: {measurement_note}"
            severity = "Not assessed; no reliable visual-area estimate."
        else:
            affected_area = (
                f"Experimental estimate: {anomaly_pct:.1f}% visibly discolored "
                "surface; not confirmed lesion area."
            )
            if anomaly_pct < 5:
                severity = "Low visual anomaly (experimental; not disease severity)."
            elif anomaly_pct <= 15:
                severity = "Moderate visual anomaly (experimental; not disease severity)."
            else:
                severity = "High visual anomaly (experimental; not disease severity)."
        recommendation = recommendation or (
            "Disease analysis was skipped because the crop is not confirmed. "
            "Check suspected damage manually."
        )
        if anomaly_pct is None:
            recommendation = (
                f"{recommendation} For an experimental visual-area estimate, "
                f"{measurement_note}"
            )
        else:
            recommendation = (
                f"{recommendation} The {anomaly_pct:.1f}% figure estimates color "
                "contrast only and does not confirm disease."
            )
        return {
            "status": "Uncertain",
            "badge": "warn",
            "badge_label": "Uncertain",
            "confidence": 0,
            "detail": {
                "produce": produce or "Unidentified",
                "status_label": "Uncertain",
                "disease_name": "Uncertain",
                "reason": reason,
                "detected_issue": "No reliable disease result",
                "confidence_level": "Not assessed",
                "confidence_assessed": False,
                "produce_confidence": produce_confidence,
                "produce_identified": produce_identified,
                "affected_area": affected_area,
                "affected_part": "Uncertain",
                "severity": severity,
                "measurement_note": measurement_note,
                "spread_risk": (
                    "Not assessed; keep visibly damaged items separate pending "
                    "manual confirmation."
                ),
                "image": filename,
                "low_confidence": True,
                "top_predictions": [],
            },
            "recommendation": recommendation,
        }

    # ── Main predict ─────────────────────────────────────────────────────────
    def predict_image(
        self,
        task: str,
        image_bytes: bytes,
        filename: str,
        produce_identification: Optional[dict] = None,
    ) -> dict:
        needs_produce_identification = (
            task in {"disease", "ripeness"} and produce_identification is None
        )
        self._load_image_models(
            tasks=(task,),
            include_produce=needs_produce_identification,
        )
        if task not in self.image_models:
            raise RuntimeError(
                f"The {task} model is not available. "
                "Run the corresponding train.py script."
            )
        model, class_names = self.image_models[task]
        if task == "ripeness":
            identification = produce_identification or self.identify_produce(image_bytes)
            primary_tensor = self._image_tensor_with_transform(
                image_bytes, _PRODUCE_TF
            )
            with _torch.inference_mode():
                probabilities = (
                    _torch.softmax(model(primary_tensor), dim=1)[0].numpy()
                )
                secondary_probabilities = (
                    _torch.softmax(model(self._image_tensor(image_bytes)), dim=1)[0]
                    .numpy()
                )
        else:
            identification = (
                produce_identification or self.identify_produce(image_bytes)
                if task == "disease"
                else None
            )
            input_tensor = (
                self._image_tensor_with_transform(image_bytes, _DISEASE_TF)
                if task == "disease"
                else self._image_tensor(image_bytes)
            )
            with _torch.inference_mode():
                probabilities = (
                    _torch.softmax(model(input_tensor), dim=1)[0].numpy()
                )

        # ── Disease ───────────────────────────────────────────────────────
        if task == "disease":
            if not identification or not identification.get("identified"):
                candidate = (identification or {}).get("candidate") or "Unidentified"
                crop_confidence = (identification or {}).get("confidence", 0.0)

                # ── Disease-model crop fallback ────────────────────────────
                # The disease model's own probabilities can tell us which crop
                # the image most likely belongs to — even for crops not in the
                # produce_identification model (Cassava, Tea, Chili, etc.).
                # Sum probabilities across all classes for each crop prefix.
                crop_totals_dm: dict[str, float] = {}
                for idx_dm, lbl_dm in enumerate(class_names):
                    c = _crop_from_label(lbl_dm)
                    if c:
                        crop_totals_dm[c] = (
                            crop_totals_dm.get(c, 0.0) + float(probabilities[idx_dm])
                        )
                if crop_totals_dm:
                    dm_best_crop = max(crop_totals_dm, key=crop_totals_dm.get)
                    dm_best_conf = crop_totals_dm[dm_best_crop]
                    # Accept if disease model is fairly confident (≥35%)
                    if dm_best_conf >= 0.35:
                        # Override identification with disease-model crop
                        identification = {
                            "identified": True,
                            "name": dm_best_crop,
                            "candidate": dm_best_crop,
                            "confidence": round(dm_best_conf * 100, 1),
                            "_source": "disease_model_fallback",
                        }
                        candidate = dm_best_crop
                        crop_confidence = round(dm_best_conf * 100, 1)

                # If still not identified after fallback, return unavailable
                if not identification or not identification.get("identified"):
                    reason = "Produce could not be confidently identified."
                    if crop_confidence:
                        reason = (
                            f"The image was tentatively matched to {candidate} "
                            f"({float(crop_confidence):.1f}% confidence) but the "
                            "threshold was not met. Upload a clear, close-up photo "
                            "of one crop item filling the frame."
                        )
                    return self._unavailable_disease_result(
                        filename,
                        candidate,
                        image_bytes,
                        reason,
                        crop_confidence,
                    )

            produce = identification.get("name") or ""
            matching_indices = [
                index
                for index, label in enumerate(class_names)
                if _crop_from_label(label).casefold() == produce.casefold()
            ]
            if not matching_indices:
                return self._unavailable_disease_result(
                    filename,
                    produce,
                    image_bytes,
                    f"Disease classes are not available for {produce}; the result "
                    "was withheld rather than applying another crop's model.",
                    identification.get("confidence"),
                    produce_identified=True,
                    recommendation=(
                        f"The disease model has no trained classes for {produce}. "
                        "Manually inspect the crop or use a supported crop image."
                    ),
                )

            best_idx = max(matching_indices, key=lambda index: probabilities[index])
            label = class_names[best_idx]
            raw_confidence = float(probabilities[best_idx])
            precision_cap = self.disease_class_precision.get(label, 1.0)
            if precision_cap > 1:
                precision_cap /= 100
            confidence = min(raw_confidence, precision_cap)
            badge, confidence_level = _confidence_level(confidence)
            healthy = "healthy" in label.casefold()
            # Align low_conf threshold with frontend spec: < 40% = Low, 40–69% = Medium, ≥ 70% = High
            low_conf   = confidence < 0.40
            medium_conf = 0.40 <= confidence < 0.70
            high_conf   = confidence >= 0.70
            rotten = "rotten" in label.casefold() or " rot" in label.casefold()

            if low_conf:
                status = "Uncertain"
                # Never show "Healthy appearance" when confidence is too low
                candidate_disease = "Uncertain"
                status_label = "Uncertain / Needs Clear Close-Up"
                disease_name = "Uncertain"
                detected_issue = (
                    "Confidence is too low for a reliable result. "
                    "Upload a clear, well-lit close-up of one crop item filling the frame."
                )
                suggestion = (
                    "Confidence is too low for a reliable result. "
                    "Upload a clear, well-lit close-up photo of one crop item "
                    "filling most of the frame for a better reading."
                )
                spread_risk = "Not assessed; upload a clearer photo."
                affected_part = "Not assessed"
            elif medium_conf:
                # 40–69%: Possible Finding
                status = "Possible Finding"
                candidate_disease = (
                    "Healthy" if healthy else _plain_disease_name(label)
                )
                status_label = "Possible Finding"
                disease_name = candidate_disease
                detected_issue = (
                    f"Leading model class: {candidate_disease}; "
                    "manual verification recommended."
                )
                if healthy:
                    suggestion = (
                        "The model suggests this may be healthy, but confidence is "
                        "not sufficient for certainty. "
                        "Treat this only as a screening flag and verify manually."
                    )
                    spread_risk = "Not assessed; verify manually before concluding."
                    affected_part = "Not assessed"
                else:
                    suggestion = (
                        "Treat this only as a screening flag. Separate visibly damaged "
                        "items, photograph one clean close-up, and verify manually "
                        "before sorting, discarding, or treating the crop."
                    )
                    spread_risk = (
                        "Not assessed; keep visibly damaged items separate until checked."
                    )
                    affected_part = "Uncertain"
            elif healthy:
                # HIGH CONFIDENCE — HEALTHY
                status = "No Disease Detected"
                status_label = "No Disease Detected"
                disease_name = "Healthy"
                candidate_disease = None
                detected_issue = "No disease pattern detected at high confidence"
                suggestion = (
                    "No disease pattern was detected in this image at high confidence. "
                    "Continue routine checks; this screening result does not rule out "
                    "early or hidden disease."
                )
                spread_risk = (
                    "No risk estimate available; continue routine inspection."
                )
                affected_part = "None identified"
            else:
                # HIGH CONFIDENCE — DISEASE DETECTED
                status = "Disease Detected"
                candidate_disease = None
                status_label = "Spoilage / Rot Detected" if rotten else "Disease Detected"
                disease_name = _plain_disease_name(label)
                detected_issue = disease_name
                if rotten:
                    suggestion = (
                        "Remove visibly rotten items from fresh sale and keep them "
                        "separate from healthy stock. Inspect nearby items and "
                        "confirm manually before disposing of the lot."
                    )
                    spread_risk = "High"
                    affected_part = "Fruit or skin"
                else:
                    suggestion = (
                        "Keep symptomatic plants separate where practical, avoid "
                        "handling healthy plants after affected ones, and confirm "
                        "with a local agricultural extension officer before treatment."
                    )
                    spread_risk = "Moderate"
                    affected_part = "Leaf or plant tissue"

            if healthy and high_conf:
                affected_area = "No disease pattern identified by this screening."
                severity = "None"
                spread_risk_final = "None"
            elif low_conf:
                # Low confidence: suppress area/severity/spread
                affected_area = None
                severity = None
                spread_risk_final = None
            else:
                anomaly_pct, measurement_note = _estimate_visible_anomaly_area(
                    image_bytes
                )
                severity_raw = None
                if anomaly_pct is None:
                    affected_area = None
                    suggestion = f"{suggestion} {measurement_note}"
                else:
                    affected_area = f"~{anomaly_pct:.0f}%"
                    if anomaly_pct < 5:
                        severity_raw = "Low"
                    elif anomaly_pct <= 20:
                        severity_raw = "Moderate"
                    else:
                        severity_raw = "High"
                    suggestion = (
                        f"{suggestion} The {anomaly_pct:.1f}% figure estimates local "
                        "color contrast only; confirm the affected area manually."
                    )
                # For medium confidence, spread_risk was already set above
                # For high confidence disease, derive spread risk from severity
                if high_conf and not healthy:
                    spread_risk_final = spread_risk  # already set to "High" or "Moderate"
                    severity = severity_raw or "Not estimated"
                elif medium_conf:
                    spread_risk_final = spread_risk
                    severity = severity_raw or "Not estimated"
                else:
                    spread_risk_final = spread_risk
                    severity = "None" if healthy else (severity_raw or "Not estimated")

            top3 = []
            for index in sorted(
                matching_indices,
                key=lambda item: probabilities[item],
                reverse=True,
            )[:3]:
                prediction_label = class_names[index]
                class_cap = self.disease_class_precision.get(prediction_label, 1.0)
                if class_cap > 1:
                    class_cap /= 100
                top3.append({
                    "class": _plain_disease_name(prediction_label),
                    "confidence": round(
                        min(float(probabilities[index]), class_cap) * 100, 1
                    ),
                })

            return {
                "status": status, "badge": badge,
                "badge_label": status_label,
                "confidence": round(confidence * 100),
                "detail": {
                    "produce": produce,
                    "status_label": status_label,
                    "disease_name": disease_name,
                    "candidate_disease": (
                        candidate_disease if (low_conf or medium_conf) else None
                    ),
                    "confidence_tier": (
                        "low" if low_conf else "medium" if medium_conf else "high"
                    ),
                    "confidence_assessed": True,
                    "raw_model_confidence_pct": round(raw_confidence * 100, 1),
                    "class_precision_cap_pct": round(precision_cap * 100, 1),
                    "reason": (
                        "Confidence is capped using held-out per-class precision. "
                        "Scores are screening indicators, not calibrated "
                        "diagnostic probabilities."
                    ),
                    "detected_issue": detected_issue,
                    "suggestion": suggestion,
                    "confidence_level": confidence_level,
                    "affected_area": affected_area,
                    "affected_part": affected_part,
                    "severity": severity,
                    "measurement_note": (
                        "Experimental color-anomaly heuristic; no lesion masks "
                        "are available to confirm diseased pixels."
                    ),
                    "spread_risk": spread_risk_final,
                    "image": filename,
                    "top_predictions": top3,
                    "low_confidence": low_conf,
                    "medium_confidence": medium_conf,
                    "what_is_the_image": produce,
                },
                "recommendation": suggestion,
            }

        # ── Ripeness ──────────────────────────────────────────────────────
        if task == "ripeness":
            supported_crops = sorted(
                {_crop_from_label(label) for label in class_names}
            )
            if not identification["identified"]:
                reason = (
                    "Could not confidently identify this produce, so ripeness "
                    "was not predicted. Try a clear photo of one item."
                )
                return self._unavailable_ripeness_result(
                    identification, supported_crops, filename, reason, False
                )

            crop = identification["name"]
            if crop.casefold() not in {name.casefold() for name in supported_crops}:
                reason = (
                    f"{crop} was identified, but ripeness data is only available "
                    f"for {', '.join(supported_crops)}."
                )
                return self._unavailable_ripeness_result(
                    identification, supported_crops, filename, reason, False
                )

            primary_view = _ripeness_view(class_names, probabilities, crop)
            secondary_view = _ripeness_view(
                class_names, secondary_probabilities, crop
            )
            if not _ripeness_views_consistent(primary_view, secondary_view):
                reason = (
                    f"{crop} was identified, but the ripeness model's crop or "
                    "stage predictions were inconsistent. Try a clearer photo."
                )
                return self._unavailable_ripeness_result(
                    identification, supported_crops, filename, reason, True
                )

            stage = primary_view.stage
            stage_scores = {
                name: round(
                    (primary_view.stage_scores[name] + secondary_view.stage_scores[name])
                    * 50,
                    1,
                )
                for name in primary_view.stage_scores
            }
            score = min(
                primary_view.stage_confidence,
                secondary_view.stage_confidence,
                primary_view.crop_confidence,
                secondary_view.crop_confidence,
                float(identification["confidence"]) / 100,
            )
            matching_indices = [
                i for i, label in enumerate(class_names)
                if _crop_from_label(label).casefold() == crop.casefold()
            ]
            class_idx = max(matching_indices, key=lambda i: probabilities[i])

            suggestions = {
                "ripe":      "Optimal harvest window. Sell or dispatch within 1–2 days.",
                "underripe": "Allow more time to ripen. Re-check in 3–5 days.",
                "overripe":  "Prioritise immediate sale or processing. Check for spoilage.",
            }
            shelf = {"ripe": "2–4 days", "underripe": "5–10 days", "overripe": "0–1 day"}
            advice = suggestions[stage]

            top3 = [
                {"class": class_names[i],
                 "confidence": round(float(probabilities[i]) * 100, 1)}
                for i in sorted(
                    matching_indices, key=lambda i: probabilities[i], reverse=True
                )[:3]
            ]
            return {
                "status": stage,
                "badge":  {"ripe":"good","underripe":"warn","overripe":"bad"}[stage],
                "badge_label": {"ripe":"Ripe","underripe":"Underripe","overripe":"Overripe"}[stage],
                "confidence": round(score * 100),
                "detail": {
                    "produce":              crop,
                    "produce_identified":   True,
                    "produce_confidence":   identification["confidence"],
                    "stage":                stage,
                    "stage_scores":         stage_scores,
                    "estimated_shelf_life": shelf[stage],
                    "reason":               (
                        f"Produce identification and 96px/160px ripeness predictions "
                        f"agree on {class_names[class_idx]}."
                    ),
                    "suggestion":           advice,
                    "image":                filename,
                    "model_class":          class_names[class_idx],
                    "top_predictions":      top3,
                    "supported_classes":    class_names,
                    "ripeness_supported":   True,
                    "low_confidence":       False,
                },
                "recommendation": advice,
            }

        # ── Quality grading ───────────────────────────────────────────────
        good_prob = sum(float(p) for cn, p in zip(class_names, probabilities)
                        if cn.lower().startswith("good"))
        bad_prob  = sum(float(p) for cn, p in zip(class_names, probabilities)
                        if cn.lower().startswith("bad"))
        total_gb  = good_prob + bad_prob or 1
        good_norm = good_prob / total_gb
        bad_norm  = bad_prob  / total_gb

        best_idx   = int(np.argmax(probabilities))
        label      = class_names[best_idx]
        fruit_name = label.split("_", 1)[1].title() if "_" in label else label.title()

        if good_norm >= 0.70:
            grade        = "A"
            advice       = "Sell as premium produce after a routine visual inspection."
            size_u       = "Uniform"
            surface      = "Low defect cues"
            market_tier  = "Premium"
            price_band   = "20–30% above local base price"
            conf_label   = "High confidence"
            defect_pct   = round(bad_norm * 100, 1)
            badge        = "good"
        elif bad_norm >= 0.70:
            grade        = "C"
            advice       = "Route to processing or discounted sale. Manual inspection recommended."
            size_u       = "Variable"
            surface      = "Visible defect cues"
            market_tier  = "Processing / discount"
            price_band   = "Below local base price"
            conf_label   = "High confidence"
            defect_pct   = round(bad_norm * 100, 1)
            badge        = "bad"
        else:
            grade        = "B"
            advice       = "Suitable for standard retail. Manual spot-check recommended."
            size_u       = "Mostly uniform"
            surface      = "Minor imperfection cues"
            market_tier  = "Standard retail"
            price_band   = "At local base price"
            conf_label   = "Moderate confidence"
            defect_pct   = round(bad_norm * 100, 1)
            badge        = "warn"

        grade_desc = {
            "A": "Premium quality, ready for retail",
            "B": "Standard quality, suitable for retail",
            "C": "Lower quality, suitable for processing",
        }[grade]

        top3 = [
            {"class": class_names[i],
             "confidence": round(float(probabilities[i]) * 100, 1)}
            for i in np.argsort(probabilities)[::-1][:3]
        ]
        return {
            "status":      grade,
            "badge":       badge,
            "badge_label": f"Grade {grade}",
            "confidence":  round(max(good_norm, bad_norm) * 100),
            "detail": {
                "grade":                   grade,
                "grade_description":       grade_desc,
                "produce":                 fruit_name,
                "confidence_label":        conf_label,
                "estimated_defect_pct":    defect_pct,
                "visible_damage":          surface,
                "market_tier":             market_tier,
                "suggested_price_band":    price_band,
                "size_uniformity":         size_u,
                "surface_quality":         surface,
                "estimated_market_price":  price_band,
                "good_probability":        round(good_norm * 100, 1),
                "bad_probability":         round(bad_norm  * 100, 1),
                "good_poor_cues":          f"{round(good_norm*100,1)}% / {round(bad_norm*100,1)}%",
                "measurement_note":        "Classifier estimate, not measured pixel area",
                "reason": (
                    "Grade derived from Good/Bad visual classifier. "
                    "A/B/C mapping: Good\u226570%\u2192A, Bad\u226570%\u2192C, mixed\u2192B."
                ),
                "suggestion":        advice,
                "image":             filename,
                "model_class":       label,
                "top_predictions":   top3,
                "supported_classes": class_names,
                "note": (
                    "Indicative only. A/B/C is a rule-based mapping, "
                    "not a certified quality standard."
                ),
            },
            "recommendation": advice,
        }

    # ── Analyze all tools ─────────────────────────────────────────────────────
    def analyze_all(self, image_bytes: bytes, filename: str) -> dict:
        """Run produce identification once then all three analysis tools."""
        # Identify produce once and share across all tools
        identification = self.identify_produce(image_bytes)
        produce_name = identification.get("name") or identification.get("candidate") or "Unidentified"
        produce_identified = bool(identification.get("identified"))
        produce_confidence = identification.get("confidence", 0.0)

        results: dict = {}
        for task in ("disease", "ripeness", "quality"):
            try:
                results[task] = self.predict_image(
                    task,
                    image_bytes,
                    filename,
                    produce_identification=identification,
                )
            except RuntimeError:
                results[task] = None

        summary_parts = []
        disease_r = results.get("disease")
        ripeness_r = results.get("ripeness")
        quality_r  = results.get("quality")

        if produce_identified:
            summary_parts.append(f"Identified as {produce_name}.")
        if disease_r:
            summary_parts.append(f"Disease: {disease_r.get('badge_label', '—')}.")
        if ripeness_r:
            summary_parts.append(f"Ripeness: {ripeness_r.get('badge_label', '—')}.")
        if quality_r:
            summary_parts.append(f"Quality: {quality_r.get('badge_label', '—')}.")

        return {
            "produce": {
                "identified": produce_identified,
                "name": produce_name if produce_identified else None,
                "candidate": identification.get("candidate"),
                "confidence": produce_confidence,
            },
            "summary": " ".join(summary_parts) or "Analysis complete.",
            "results": results,
        }

    # ── Demand forecasting ────────────────────────────────────────────────────
    def forecast_demand(self, crop: str, city: str, days: int) -> dict:
        if self.demand_model is None or self.demand_data is None:
            raise RuntimeError(
                "Demand model unavailable. Run ml_training/demand_forecasting/train.py."
            )
        crop = crop.strip().lower()
        city = city.strip().title()
        data   = self.demand_data
        series = data[(data["crop"] == crop) & (data["city"] == city)].sort_values("date")
        if series.empty:
            raise ValueError(
                f"'{crop}' in '{city}' is not in the synthetic dataset. "
                "Supported crops: tomato, onion, potato, wheat, rice, mango, banana, "
                "apple, grapes, orange, carrot, cabbage, cauliflower, spinach, peas, "
                "corn, sugarcane, turmeric, ginger, garlic."
            )

        history = series["target_demand_kg"].astype(float).tolist()
        last_row  = series.iloc[-1]
        source_last_date = pd.Timestamp(last_row["date"])
        today = pd.Timestamp.now().normalize()
        date_shift = today - source_last_date
        last_date = today
        forecasts = []
        exo = last_row.to_dict()

        for offset in range(1, days + 1):
            date = last_date + pd.Timedelta(days=offset)
            seasonal_price_factor = 0.98 if today.month == date.month else 1.02
            features = {
                "crop":               crop,
                "city":               city,
                "day_of_week":        date.dayofweek,
                "month":              date.month,
                "season":             _season(date.month),
                "lag_1":              history[-1],
                "lag_7":              history[-7],
                "lag_14":             history[-14],
                "rolling_mean_7":     float(np.mean(history[-7:])),
                "rolling_mean_14":    float(np.mean(history[-14:])),
                "price_per_kg":       round(float(exo["price_per_kg"]) * seasonal_price_factor, 2),
                "supply_kg":          float(exo["supply_kg"]),
                "festival_indicator": int(date.month in (10, 11) and date.day <= 8),
                "temperature_c":      float(exo["temperature_c"]),
                "rainfall_mm":        float(exo["rainfall_mm"]),
            }
            pred = max(0.0, float(
                self.demand_model.predict(
                    pd.DataFrame([features], columns=DEMAND_FEATURES)
                )[0]
            ))
            history.append(pred)
            forecasts.append({
                "date":     date.strftime("%Y-%m-%d"),
                "forecast": round(pred, 2),
                "actual":   None,
            })

        historical_rows = [
            {
                "date":     (pd.Timestamp(row["date"]) + date_shift).strftime("%Y-%m-%d"),
                "actual":   round(float(row["target_demand_kg"]), 2),
                "forecast": None,
            }
            for _, row in series.tail(50).iterrows()
        ]
        first_avg = float(np.mean([r["actual"] for r in historical_rows[-7:]]))
        end_avg   = float(np.mean([r["forecast"] for r in forecasts[-min(7, days):]]))
        trend_pct = ((end_avg - first_avg) / first_avg * 100) if first_avg else 0.0
        trend     = "up" if trend_pct > 2 else ("down" if trend_pct < -2 else "stable")
        trend_word = {"up": "increase", "down": "decrease", "stable": "remain stable"}[trend]

        return {
            "produce":   crop.title(),
            "city":      city,
            "unit":      "kg",
            "history":   historical_rows,
            "forecast":  forecasts,
            "trend":     trend,
            "trend_pct": round(trend_pct, 1),
            "insight": (
                f"Demand for {crop.title()} in {city} is expected to "
                f"{trend_word} over the next {days} days."
            ),
            "notice":  (
                "Forecasts are model estimates, not live market readings. "
                "Check current local market data before making decisions."
            ),
            "dataset": "synthetic",
        }


registry = AIModelRegistry()


def load_ai_models() -> None:
    registry.load()
