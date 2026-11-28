"""
Quality Grading Trainer
Dataset: archive (5).zip — Fruit Quality Classification (YOLO format)
  data.yaml: 14 classes — Bad_* and Good_* per fruit (7 fruits)
  train/images (~1852) + valid/images (~116)
We read YOLO label .txt files, take the majority class id per image,
merge duplicate class names, and train a binary Good/Bad classifier
(2 classes) whose probabilities drive Grade A/B/C assignment in the API.

Note: this dataset has NO validated A/B/C grade labels. The A/B/C output
is a rule-based mapping from Good/Bad probabilities; its defect likelihood
is not a pixel-area measurement, and size uniformity cannot be measured
reliably from a single image.
"""

import sys, os, zipfile, io, json, random, time, re, collections
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms, models
from PIL import Image
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix, ConfusionMatrixDisplay
from sklearn.model_selection import train_test_split

# ── Paths ──────────────────────────────────────────────────────────────────────
ROOT       = Path(__file__).resolve().parents[2]
ZIP_PATH   = ROOT / "archive (5).zip"
MODEL_DIR  = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models" / "quality"
REPORT_DIR = Path(__file__).parent / "reports"
SEED       = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# ── Parse YOLO class names from data.yaml ─────────────────────────────────────
with zipfile.ZipFile(ZIP_PATH) as z:
    names = z.namelist()
    yaml_name = next(n for n in names if n.lower().endswith("data.yaml"))
    yaml_text = z.read(yaml_name).decode("utf-8")

# Extract the names list
m = re.search(r"names:\s*\[(.*?)\]", yaml_text, re.S)
raw_names = [s.strip().strip("'\"") for s in m.group(1).split(",")]
print(f"YOLO classes in yaml: {len(raw_names)}")
for i, n in enumerate(raw_names):
    print(f"  {i}: {n}")

# Merge duplicate names (e.g. 'Good_Lime-10-21 days' vs 'Good_Lime-10-21-days')
# and canonicalise to (fruit, quality) with quality in {Good, Bad}
def canonical(name):
    # normalise separators
    n = name.replace(" ", "-")
    fruit = n.split("_")[1].split("-")[0].lower()
    quality = "Good" if n.lower().startswith("good") else "Bad"
    return f"{quality}_{fruit}"

canon_names = [canonical(n) for n in raw_names]
canon_classes = sorted(set(canon_names))
print(f"\nCanonical classes ({len(canon_classes)}): {canon_classes}")

# ── Collect images + labels ────────────────────────────────────────────────────
# YOLO labels: one .txt per image, each line: "class_id cx cy w h"
entries = []  # (zip_image_name, canon_class)
IMG_EXT = {".jpg", ".jpeg", ".png"}

with zipfile.ZipFile(ZIP_PATH) as z:
    all_names = z.namelist()
    # map image stem -> label txt
    label_map = {}
    for n in all_names:
        if "/labels/" in n and n.endswith(".txt"):
            stem = os.path.basename(n)[:-4]
            label_map[stem] = n
    for n in all_names:
        if "/images/" not in n:
            continue
        if os.path.splitext(n)[1].lower() not in IMG_EXT:
            continue
        stem = os.path.basename(n)
        stem_noext = os.path.splitext(stem)[0]
        lbl_path = label_map.get(stem_noext)
        if lbl_path is None:
            continue
        txt = z.read(lbl_path).decode("utf-8")
        class_ids = collections.Counter()
        for line in txt.splitlines():
            parts = line.split()
            if parts:
                try:
                    class_ids[int(parts[0])] += 1
                except ValueError:
                    pass
        if not class_ids:
            continue
        # majority class id → canonical name
        maj_id = class_ids.most_common(1)[0][0]
        if maj_id >= len(raw_names):
            continue
        entries.append((n, canonical(raw_names[maj_id])))

class_names = canon_classes  # e.g. ['Bad_Apple', ..., 'Good_Tomato']
cls2idx     = {c: i for i, c in enumerate(class_names)}
NUM_CLASSES = len(class_names)
dist = collections.Counter(c for _, c in entries)
print(f"\nTotal labelled images: {len(entries)}")
for c in class_names:
    print(f"  {c}: {dist.get(c, 0)}")

# Keep classes with >= 40 images
valid = {c for c, n in dist.items() if n >= 40}
entries = [(n, c) for n, c in entries if c in valid]
class_names = sorted(valid)
cls2idx = {c: i for i, c in enumerate(class_names)}
NUM_CLASSES = len(class_names)
print(f"\nAfter filtering: {len(entries)} images, {NUM_CLASSES} classes")

# Split 70/15/15 stratified
labels_list = [cls2idx[c] for _, c in entries]
train_e, temp_e, train_l, temp_l = train_test_split(
    entries, labels_list, test_size=0.30, random_state=SEED, stratify=labels_list)
val_e, test_e, val_l, test_l = train_test_split(
    temp_e, temp_l, test_size=0.50, random_state=SEED, stratify=temp_l)
print(f"Train {len(train_e)} | Val {len(val_e)} | Test {len(test_e)}")

# ── Transforms / dataset ───────────────────────────────────────────────────────
IMG_SIZE = 160
TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.7, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(brightness=0.25, contrast=0.25, saturation=0.15),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
EVAL_TF = transforms.Compose([
    transforms.Resize(180),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


class ZipImgDataset(Dataset):
    def __init__(self, entries, transform):
        self.entries, self.transform = entries, transform

    def __len__(self):
        return len(self.entries)

    def __getitem__(self, idx):
        name, label = self.entries[idx]
        try:
            with zipfile.ZipFile(ZIP_PATH) as z:
                raw = z.read(name)
            img = Image.open(io.BytesIO(raw)).convert("RGB")
        except Exception:
            img = Image.new("RGB", (IMG_SIZE, IMG_SIZE), (120, 120, 120))
        return self.transform(img), cls2idx[label]


BATCH = 16
train_loader = DataLoader(ZipImgDataset(train_e, TRAIN_TF), batch_size=BATCH,
                          shuffle=True, num_workers=0)
val_loader   = DataLoader(ZipImgDataset(val_e, EVAL_TF), batch_size=BATCH,
                          shuffle=False, num_workers=0)
test_loader  = DataLoader(ZipImgDataset(test_e, EVAL_TF), batch_size=BATCH,
                          shuffle=False, num_workers=0)

# ── Model ──────────────────────────────────────────────────────────────────────
device = torch.device("cpu")
model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.IMAGENET1K_V1)
for p in model.features.parameters():
    p.requires_grad = False
model.classifier = nn.Sequential(
    nn.Dropout(0.3),
    nn.Linear(model.last_channel, NUM_CLASSES),
)
model = model.to(device)
criterion = nn.CrossEntropyLoss()
optimizer = optim.AdamW(model.classifier.parameters(), lr=1e-3, weight_decay=1e-4)

EPOCHS_FROZEN, EPOCHS_UNFROZE = 10, 8
best_val_acc = 0.0
history = {"train_loss": [], "val_loss": [], "train_acc": [], "val_acc": []}


def run_epoch(loader, training):
    model.train(training)
    tot_loss = tot_corr = tot = 0
    with torch.set_grad_enabled(training):
        for imgs, labels in loader:
            imgs, labels = imgs.to(device), labels.to(device)
            out = model(imgs)
            loss = criterion(out, labels)
            if training:
                optimizer.zero_grad(); loss.backward(); optimizer.step()
            tot_loss += loss.item() * imgs.size(0)
            tot_corr += (out.argmax(1) == labels).sum().item()
            tot += imgs.size(0)
    return tot_loss / tot, tot_corr / tot


print(f"\nPhase 1: Head-only ({EPOCHS_FROZEN} epochs)")
for epoch in range(1, EPOCHS_FROZEN + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"E{epoch:02d} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")

print(f"\nPhase 2: Fine-tune ({EPOCHS_UNFROZE} epochs)")
for layer in list(model.features.children())[-3:]:
    for p in layer.parameters():
        p.requires_grad = True
optimizer = optim.AdamW(filter(lambda p: p.requires_grad, model.parameters()),
                        lr=2e-4, weight_decay=1e-4)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS_UNFROZE)
for epoch in range(1, EPOCHS_UNFROZE + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    scheduler.step()
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"E{epoch:02d} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")

# ── Test eval ──────────────────────────────────────────────────────────────────
ckpt = torch.load(MODEL_DIR / "model.pth", map_location="cpu", weights_only=True)
model.load_state_dict(ckpt["state_dict"]); model.eval()
all_preds, all_labels = [], []
with torch.inference_mode():
    for imgs, labels in test_loader:
        all_preds.extend(model(imgs.to(device)).argmax(1).cpu().numpy())
        all_labels.extend(labels.numpy())

test_acc = np.mean(np.array(all_preds) == np.array(all_labels))
print(f"\nTest Accuracy: {test_acc*100:.2f}%")
report = classification_report(all_labels, all_preds, target_names=class_names)
print("\n", report)
with open(REPORT_DIR / "test_classification_report.txt", "w") as f:
    f.write(f"Test Accuracy: {test_acc*100:.2f}%\n\n{report}")

cm = confusion_matrix(all_labels, all_preds)
fig, ax = plt.subplots(figsize=(8, 6))
ConfusionMatrixDisplay(cm, display_labels=class_names).plot(ax=ax, xticks_rotation=45)
ax.set_title("Quality (Good/Bad) — Confusion Matrix (Test Set)")
plt.tight_layout(); plt.savefig(REPORT_DIR / "confusion_matrix.png", dpi=120); plt.close()

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))
ax1.plot(history["train_loss"], label="Train"); ax1.plot(history["val_loss"], label="Val")
ax1.set_title("Loss"); ax1.legend()
ax2.plot([a*100 for a in history["train_acc"]], label="Train")
ax2.plot([a*100 for a in history["val_acc"]], label="Val")
ax2.set_title("Accuracy (%)"); ax2.legend()
plt.tight_layout(); plt.savefig(REPORT_DIR / "training_curves.png", dpi=120); plt.close()

meta = {
    "task": "quality",
    "num_classes": NUM_CLASSES,
    "class_names": class_names,
    "architecture": "MobileNetV2 (transfer learning)",
    "note": "Dataset labels Good/Bad per fruit; A/B/C grading is a transparent "
            "rule-based mapping from Good/Bad probabilities. The defect estimate is not pixel area. "
            "No validated A/B/C labels exist in the dataset.",
    "train_samples": len(train_e), "val_samples": len(val_e), "test_samples": len(test_e),
    "best_val_acc": round(best_val_acc * 100, 2),
    "test_acc": round(test_acc * 100, 2),
    "epochs_total": EPOCHS_FROZEN + EPOCHS_UNFROZE,
    "model_path": str(MODEL_DIR / "model.pth"),
}
with open(MODEL_DIR / "metadata.json", "w") as f: json.dump(meta, f, indent=2)
with open(REPORT_DIR / "metadata.json", "w") as f: json.dump(meta, f, indent=2)
print(f"\nModel saved → {MODEL_DIR / 'model.pth'}")
print("QUALITY TRAINING COMPLETE")
