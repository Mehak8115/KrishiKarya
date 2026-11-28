"""Train a shared produce classifier from the local crop image archives."""

import io
import json
import os
import random
import re
import zipfile
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from PIL import Image, ImageOps
from sklearn.metrics import classification_report
from torchvision import models, transforms
from torch.utils.data import DataLoader, Dataset


ROOT = Path(__file__).resolve().parents[2]
LIVE_MODEL_DIR = (
    ROOT
    / "krishi-karya-website_claude"
    / "backend"
    / "app"
    / "ml_models"
    / "produce_identification"
)
MODEL_DIR = Path(os.environ.get("KK_PRODUCE_MODEL_DIR", str(LIVE_MODEL_DIR)))
REPORT_DIR = Path(
    os.environ.get(
        "KK_PRODUCE_REPORT_DIR",
        str(Path(__file__).parent / "reports"),
    )
)
DISEASE_ZIP = ROOT / "archive (6).zip"
FRUITS_ZIP = ROOT / "fruits-360_dataset.zip"
RIPENESS_ZIP = ROOT / "ripeness.zip"
DISEASE_CHECKPOINT = (
    ROOT
    / "krishi-karya-website_claude"
    / "backend"
    / "app"
    / "ml_models"
    / "disease"
    / "model.pth"
)
IMG_SIZE = 96
BATCH_SIZE = 16
EPOCHS = int(os.environ.get("KK_PRODUCE_EPOCHS", "8"))
MIN_CONFIDENCE = 0.70
MAX_DISEASE_PER_CROP = 300
MAX_FRUITS_TRAIN_PER_CROP = 240
MAX_FRUITS_TEST_PER_CROP = 100
SEED = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
torch.set_num_threads(min(4, torch.get_num_threads()))

_ALIASES = [
    ("bell pepper", "Bell pepper"),
    ("pepper bell", "Bell pepper"),
    ("bellpepper", "Bell pepper"),
    ("sweet potato", "Potato"),
    ("eggplant", "Eggplant"),
    ("brinjal", "Eggplant"),
    ("cauliflower", "Cauliflower"),
    ("strawberry", "Strawberry"),
    ("pomegranate", "Pomegranate"),
    ("pineapple", "Pineapple"),
    ("cucumber", "Cucumber"),
    ("zucchini", "Zucchini"),
    ("soybean", "Soybean"),
    ("spinach", "Spinach"),
    ("cabbage", "Cabbage"),
    ("carrot", "Carrot"),
    ("garlic", "Garlic"),
    ("onion", "Onion"),
    ("okra", "Okra"),
    ("potato", "Potato"),
    ("maize", "Corn"),
    ("corn", "Corn"),
    ("grapes", "Grape"),
    ("grape", "Grape"),
    ("banana", "Banana"),
    ("orange", "Orange"),
    ("tomato", "Tomato"),
    ("mango", "Mango"),
    ("apple", "Apple"),
    ("peach", "Peach"),
    ("pear", "Pear"),
    ("plum", "Plum"),
    ("cherry", "Cherry"),
    ("guava", "Guava"),
    ("lime", "Lime"),
    ("lemon", "Lemon"),
    ("avocado", "Avocado"),
    ("fig", "Fig"),
    ("rice", "Rice"),
    ("wheat", "Wheat"),
    ("pea", "Pea"),
]
_ALIASES.sort(key=lambda item: len(item[0]), reverse=True)
_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png"}


def _crop_from_folder(folder: str) -> str | None:
    normalized = re.sub(r"[^a-z0-9]+", " ", folder.lower()).strip()
    for alias, crop in _ALIASES:
        if normalized == alias or normalized.startswith(alias + " "):
            return crop
    return None


def _image_names(archive: zipfile.ZipFile):
    for name in archive.namelist():
        if Path(name).suffix.lower() not in _IMAGE_SUFFIXES:
            continue
        parts = name.replace("\\", "/").split("/")
        yield name, parts


def _sample(entries: list[str], maximum: int) -> list[str]:
    random.shuffle(entries)
    return entries[:maximum]


def _split_pool(entries: list[tuple[str, str, str]]):
    by_crop = defaultdict(list)
    for source, name, crop in entries:
        by_crop[crop].append((source, name, crop))

    train, val, test = [], [], []
    for crop_entries in by_crop.values():
        random.shuffle(crop_entries)
        size = len(crop_entries)
        test_end = max(1, int(size * 0.15))
        val_end = test_end + max(1, int(size * 0.15))
        test.extend(crop_entries[:test_end])
        val.extend(crop_entries[test_end:val_end])
        train.extend(crop_entries[val_end:])
    return train, val, test


print("Scanning local image archives...")
archives = {
    "disease": zipfile.ZipFile(DISEASE_ZIP),
    "fruits": zipfile.ZipFile(FRUITS_ZIP),
    "ripeness": zipfile.ZipFile(RIPENESS_ZIP),
}
try:
    disease_pool = []
    for name, parts in _image_names(archives["disease"]):
        if len(parts) < 2:
            continue
        crop = _crop_from_folder(parts[1])
        if crop:
            disease_pool.append(("disease", name, crop))
    disease_by_crop = defaultdict(list)
    for entry in disease_pool:
        disease_by_crop[entry[2]].append(entry)
    disease_entries = []
    for entries in disease_by_crop.values():
        disease_entries.extend(
            _sample(entries, MAX_DISEASE_PER_CROP)
        )
    disease_train, disease_val, disease_test = _split_pool(disease_entries)

    fruits_train_pool = defaultdict(list)
    fruits_test_pool = defaultdict(list)
    for name, parts in _image_names(archives["fruits"]):
        if len(parts) < 4:
            continue
        crop = _crop_from_folder(parts[-2])
        if not crop:
            continue
        split = parts[-3].lower()
        entry = ("fruits", name, crop)
        if split == "training":
            fruits_train_pool[crop].append(entry)
        elif split in ("test", "testing"):
            fruits_test_pool[crop].append(entry)

    fruits_train, fruits_val, fruits_test = [], [], []
    for crop, entries in fruits_train_pool.items():
        chosen = _sample(entries, MAX_FRUITS_TRAIN_PER_CROP)
        random.shuffle(chosen)
        val_count = max(1, int(len(chosen) * 0.15))
        fruits_val.extend(chosen[:val_count])
        fruits_train.extend(chosen[val_count:])
    for entries in fruits_test_pool.values():
        fruits_test.extend(_sample(entries, MAX_FRUITS_TEST_PER_CROP))

    ripeness_buckets = {
        "train": [],
        "val": [],
        "test": [],
    }
    for name, parts in _image_names(archives["ripeness"]):
        if len(parts) < 4:
            continue
        crop = _crop_from_folder(parts[2])
        split = parts[1].lower()
        if crop and split in ripeness_buckets:
            ripeness_buckets[split].append(("ripeness", name, crop))

    def cap_ripeness(entries):
        by_crop = defaultdict(list)
        for entry in entries:
            by_crop[entry[2]].append(entry)
        capped = []
        for crop_entries in by_crop.values():
            capped.extend(_sample(crop_entries, 450))
        return capped

    ripeness_train = cap_ripeness(ripeness_buckets["train"])
    ripeness_val = cap_ripeness(ripeness_buckets["val"])
    ripeness_test = cap_ripeness(ripeness_buckets["test"])
finally:
    for archive in archives.values():
        archive.close()

train_entries = disease_train + fruits_train + ripeness_train
val_entries = disease_val + fruits_val + ripeness_val
test_entries = disease_test + fruits_test + ripeness_test
class_names = sorted(
    {crop for _, _, crop in train_entries + val_entries + test_entries}
)
class_to_index = {crop: index for index, crop in enumerate(class_names)}
if len(class_names) < 2 or not val_entries or not test_entries:
    raise RuntimeError("Crop dataset did not produce enough training/evaluation data")

print(
    f"Classes: {len(class_names)} | Train: {len(train_entries)} | "
    f"Val: {len(val_entries)} | Test: {len(test_entries)}"
)
print("Crop classes:", ", ".join(class_names))

train_transform = transforms.Compose(
    [
        transforms.RandomResizedCrop(IMG_SIZE, scale=(0.70, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(
            brightness=0.20,
            contrast=0.20,
            saturation=0.15,
        ),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ]
)
eval_transform = transforms.Compose(
    [
        transforms.Resize(IMG_SIZE + 8),
        transforms.CenterCrop(IMG_SIZE),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ]
)


class ArchiveDataset(Dataset):
    def __init__(self, entries, transform):
        self.entries = entries
        self.transform = transform
        self.archives = {
            "disease": zipfile.ZipFile(DISEASE_ZIP),
            "fruits": zipfile.ZipFile(FRUITS_ZIP),
            "ripeness": zipfile.ZipFile(RIPENESS_ZIP),
        }

    def __len__(self):
        return len(self.entries)

    def __getitem__(self, index):
        source, name, crop = self.entries[index]
        try:
            raw = self.archives[source].read(name)
            with Image.open(io.BytesIO(raw)) as image:
                image = ImageOps.exif_transpose(image).convert("RGB")
                tensor = self.transform(image)
        except (OSError, ValueError, zipfile.BadZipFile) as exc:
            raise RuntimeError(f"Could not read training image {name}") from exc
        return tensor, class_to_index[crop]

    def close(self):
        for archive in self.archives.values():
            archive.close()


train_data = ArchiveDataset(train_entries, train_transform)
val_data = ArchiveDataset(val_entries, eval_transform)
test_data = ArchiveDataset(test_entries, eval_transform)
train_loader = DataLoader(
    train_data,
    batch_size=BATCH_SIZE,
    shuffle=True,
    num_workers=0,
)
val_loader = DataLoader(val_data, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
test_loader = DataLoader(
    test_data,
    batch_size=BATCH_SIZE,
    shuffle=False,
    num_workers=0,
)

model = models.mobilenet_v2(weights=None)
base = torch.load(DISEASE_CHECKPOINT, map_location="cpu", weights_only=True)
feature_state = {
    key.removeprefix("features."): value
    for key, value in base["state_dict"].items()
    if key.startswith("features.")
}
model.features.load_state_dict(feature_state)
for parameter in model.features.parameters():
    parameter.requires_grad = False
model.classifier = nn.Sequential(
    nn.Dropout(0.3),
    nn.Linear(model.last_channel, len(class_names)),
)
model.eval()
model.features.eval()

counts = np.bincount(
    [class_to_index[crop] for _, _, crop in train_entries],
    minlength=len(class_names),
)
class_weights = torch.tensor(
    len(train_entries) / (len(class_names) * np.maximum(counts, 1)),
    dtype=torch.float32,
)
criterion = nn.CrossEntropyLoss(weight=class_weights)
optimizer = optim.AdamW(
    model.classifier.parameters(),
    lr=1e-3,
    weight_decay=1e-4,
)


def run_epoch(loader, training):
    model.train(training)
    model.features.eval()
    total_loss = 0.0
    total_correct = 0
    total = 0
    context = torch.enable_grad() if training else torch.inference_mode()
    with context:
        for images, labels in loader:
            logits = model(images)
            loss = criterion(logits, labels)
            if training:
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                optimizer.step()
            total_loss += float(loss.item()) * len(labels)
            total_correct += int((logits.argmax(dim=1) == labels).sum().item())
            total += len(labels)
    return total_loss / total, total_correct / total


best_val_accuracy = 0.0
best_state = None
for epoch in range(1, EPOCHS + 1):
    train_loss, train_accuracy = run_epoch(train_loader, True)
    val_loss, val_accuracy = run_epoch(val_loader, False)
    if val_accuracy > best_val_accuracy:
        best_val_accuracy = val_accuracy
        best_state = {
            key: value.detach().cpu().clone()
            for key, value in model.state_dict().items()
        }
    print(
        f"Epoch {epoch}/{EPOCHS} | "
        f"train={train_accuracy * 100:.1f}% ({train_loss:.4f}) | "
        f"val={val_accuracy * 100:.1f}% ({val_loss:.4f})"
    )

if best_state is None:
    raise RuntimeError("Training did not produce a valid checkpoint")
model.load_state_dict(best_state)
model.eval()

all_labels, all_predictions, all_confidences = [], [], []
with torch.inference_mode():
    for images, labels in test_loader:
        probabilities = torch.softmax(model(images), dim=1)
        confidences, predictions = probabilities.max(dim=1)
        all_labels.extend(labels.numpy().tolist())
        all_predictions.extend(predictions.numpy().tolist())
        all_confidences.extend(confidences.numpy().tolist())

test_accuracy = float(np.mean(np.array(all_labels) == np.array(all_predictions)))
accepted = np.array(all_confidences) >= MIN_CONFIDENCE
accepted_accuracy = (
    float(np.mean(np.array(all_labels)[accepted] == np.array(all_predictions)[accepted]))
    if accepted.any()
    else 0.0
)
coverage = float(accepted.mean())
report = classification_report(
    all_labels,
    all_predictions,
    labels=list(range(len(class_names))),
    target_names=class_names,
    zero_division=0,
)

checkpoint_path = MODEL_DIR / "model.pth"
torch.save({"state_dict": model.state_dict(), "class_names": class_names}, checkpoint_path)
metadata = {
    "task": "produce_identification",
    "architecture": "MobileNetV2 transfer learning",
    "input_size": IMG_SIZE,
    "class_names": class_names,
    "dataset_sources": [
        "archive (6).zip crop-labeled disease images",
        "fruits-360_dataset.zip",
        "ripeness.zip",
    ],
    "train_samples": len(train_entries),
    "val_samples": len(val_entries),
    "test_samples": len(test_entries),
    "best_val_accuracy_pct": round(best_val_accuracy * 100, 2),
    "test_accuracy_pct": round(test_accuracy * 100, 2),
    "confidence_threshold": MIN_CONFIDENCE,
    "accepted_test_coverage_pct": round(coverage * 100, 2),
    "accepted_test_accuracy_pct": round(accepted_accuracy * 100, 2),
    "epochs": EPOCHS,
    "batch_size": BATCH_SIZE,
    "model_path": str(checkpoint_path),
}
with open(MODEL_DIR / "metadata.json", "w", encoding="utf-8") as file:
    json.dump(metadata, file, indent=2)
with open(REPORT_DIR / "test_classification_report.txt", "w", encoding="utf-8") as file:
    file.write(f"Test accuracy: {test_accuracy * 100:.2f}%\n")
    file.write(f"Accepted coverage at {MIN_CONFIDENCE:.0%}: {coverage * 100:.2f}%\n")
    file.write(f"Accepted accuracy: {accepted_accuracy * 100:.2f}%\n\n")
    file.write(report)
with open(REPORT_DIR / "metadata.json", "w", encoding="utf-8") as file:
    json.dump(metadata, file, indent=2)

train_data.close()
val_data.close()
test_data.close()
print(f"Test accuracy: {test_accuracy * 100:.2f}%")
print(f"Accepted coverage at {MIN_CONFIDENCE:.0%}: {coverage * 100:.2f}%")
print(f"Accepted accuracy: {accepted_accuracy * 100:.2f}%")
print(f"Candidate checkpoint saved to {checkpoint_path}")
