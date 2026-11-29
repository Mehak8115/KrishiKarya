"""
Ripeness Detection Trainer — Memory-Optimised for CPU (< 2 GB RAM)
Dataset : ripeness.zip — dataset_clean/{train,val,test}/{crop}_{Stage}/
Classes : 15  (apple/banana/mango/orange/tomato × Ripe/Unripe/Overripe)
Model   : MobileNetV2 head-only (frozen backbone) → fine-tune last 2 blocks
Image   : 96 × 96 px,  batch 8
"""

import sys, os, zipfile, io, json, random, time, gc
from pathlib import Path
from collections import Counter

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

# ── Paths ──────────────────────────────────────────────────────────────────────
ROOT         = Path(__file__).resolve().parents[2]
ZIP_PATH     = ROOT / "ripeness.zip"
LIVE_MODEL_DIR = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models" / "ripeness"
MODEL_DIR    = Path(os.environ.get("KK_RIPENESS_MODEL_DIR", str(LIVE_MODEL_DIR)))
BASE_MODEL_PATH = Path(os.environ.get("KK_RIPENESS_BASE_MODEL", str(LIVE_MODEL_DIR / "model.pth")))
REPORT_DIR   = Path(os.environ.get("KK_RIPENESS_REPORT_DIR", str(Path(__file__).parent / "reports")))
SEED         = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# ── Load image list from ZIP (no image bytes in memory yet) ───────────────────
print("Scanning ripeness.zip …")
train_entries, val_entries, test_entries = [], [], []
class_set = set()

with zipfile.ZipFile(ZIP_PATH) as z:
    for name in z.namelist():
        if os.path.splitext(name)[1].lower() not in {".jpg",".jpeg",".png"}:
            continue
        parts = name.replace("\\", "/").split("/")
        if len(parts) < 4:
            continue
        split = parts[1].lower()
        cls   = parts[2]
        class_set.add(cls)
        if split == "train":   train_entries.append((name, cls))
        elif split == "val":   val_entries.append((name, cls))
        elif split == "test":  test_entries.append((name, cls))

class_names = sorted(class_set)
cls2idx     = {c: i for i, c in enumerate(class_names)}
NUM_CLASSES = len(class_names)
ZIP_ARCHIVE = zipfile.ZipFile(ZIP_PATH)
print(f"Classes ({NUM_CLASSES}): {class_names}")
print(f"Train: {len(train_entries)}  Val: {len(val_entries)}  Test: {len(test_entries)}")
dist = Counter(c for _, c in train_entries)
for c in class_names:
    print(f"  {c}: {dist[c]}")

# ── Transforms — tiny images to save memory ───────────────────────────────────
IMG_SIZE = 96   # 96×96 fits in ~1 GB RAM with batch=8

TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.75, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(brightness=0.25, contrast=0.25, saturation=0.15),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
EVAL_TF = transforms.Compose([
    transforms.Resize(IMG_SIZE + 8),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

class ZipDataset(Dataset):
    def __init__(self, entries, transform):
        self.entries = entries
        self.transform = transform

    def __len__(self): return len(self.entries)

    def __getitem__(self, idx):
        name, cls = self.entries[idx]
        try:
            raw = ZIP_ARCHIVE.read(name)
            img = Image.open(io.BytesIO(raw)).convert("RGB")
        except Exception:
            img = Image.new("RGB", (IMG_SIZE, IMG_SIZE), (128, 128, 128))
        return self.transform(img), cls2idx[cls]

BATCH = 8
train_loader = DataLoader(ZipDataset(train_entries, TRAIN_TF), batch_size=BATCH,
                          shuffle=True,  num_workers=0, pin_memory=False)
val_loader   = DataLoader(ZipDataset(val_entries,   EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)
test_loader  = DataLoader(ZipDataset(test_entries,  EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)

# ── Model — freeze entire backbone, train only head ───────────────────────────
device = torch.device("cpu")
print("Device: CPU")

model = models.mobilenet_v2(
    weights=None if BASE_MODEL_PATH.is_file() else models.MobileNet_V2_Weights.IMAGENET1K_V1
)
for p in model.parameters():
    p.requires_grad = False          # freeze all
model.classifier = nn.Sequential(
    nn.Dropout(0.3),
    nn.Linear(model.last_channel, NUM_CLASSES),
)
if BASE_MODEL_PATH.is_file():
    print(f"Warm-starting from {BASE_MODEL_PATH}")
    base_checkpoint = torch.load(BASE_MODEL_PATH, map_location="cpu", weights_only=True)
    base_state = base_checkpoint["state_dict"]
    feature_state = {
        key.removeprefix("features."): value
        for key, value in base_state.items()
        if key.startswith("features.")
    }
    model.features.load_state_dict(feature_state)
    base_classes = base_checkpoint["class_names"]
    with torch.no_grad():
        for label, new_index in cls2idx.items():
            if label not in base_classes:
                raise ValueError(f"Warm-start checkpoint is missing class {label!r}")
            old_index = base_classes.index(label)
            model.classifier[1].weight[new_index].copy_(
                base_state["classifier.1.weight"][old_index]
            )
            model.classifier[1].bias[new_index].copy_(
                base_state["classifier.1.bias"][old_index]
            )
model = model.to(device)

# Class weights for imbalance
class_counts = np.array([dist.get(c, 1) for c in class_names], dtype=float)
weights = torch.tensor(1.0 / class_counts, dtype=torch.float32)
weights = (weights / weights.sum() * NUM_CLASSES).to(device)
criterion = nn.CrossEntropyLoss(weight=weights)
optimizer = optim.AdamW(model.classifier.parameters(), lr=1e-3, weight_decay=1e-4)

# ── Training helpers ──────────────────────────────────────────────────────────
backbone_finetuning = False

def run_epoch(loader, training):
    model.train(training)
    if not backbone_finetuning:
        model.features.eval()
    tot_loss = tot_correct = tot = 0
    ctx = torch.no_grad() if not training else torch.enable_grad()
    with ctx:
        for imgs, labels in loader:
            imgs, labels = imgs.to(device), labels.to(device)
            out  = model(imgs)
            loss = criterion(out, labels)
            if training:
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                optimizer.step()
            tot_loss    += loss.item() * imgs.size(0)
            tot_correct += (out.argmax(1) == labels).sum().item()
            tot         += imgs.size(0)
            del imgs, labels, out, loss
    gc.collect()
    return tot_loss / tot, tot_correct / tot

# ── Phase 1: head-only (12 epochs) ───────────────────────────────────────────
EPOCHS_P1 = int(os.environ.get("KK_RIPENESS_HEAD_EPOCHS", "12"))
EPOCHS_P2 = int(os.environ.get("KK_RIPENESS_FINETUNE_EPOCHS", "8"))
best_val_acc = 0.0
history = {"train_loss":[], "val_loss":[], "train_acc":[], "val_acc":[]}

print(f"\n{'='*55}")
print(f"Phase 1: Head-only training ({EPOCHS_P1} epochs)")
print(f"{'='*55}")

for ep in range(1, EPOCHS_P1 + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader,   False)
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P1} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")
    gc.collect()

# ── Phase 2: unfreeze last 2 blocks (8 epochs) ───────────────────────────────
print(f"\n{'='*55}")
print(f"Phase 2: Fine-tune last 2 blocks ({EPOCHS_P2} epochs)")
print(f"{'='*55}")

backbone_finetuning = True
for layer in list(model.features.children())[-2:]:
    for p in layer.parameters():
        p.requires_grad = True

optimizer = optim.AdamW(
    filter(lambda p: p.requires_grad, model.parameters()),
    lr=5e-5, weight_decay=1e-4,
)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS_P2)

for ep in range(1, EPOCHS_P2 + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader,   False)
    scheduler.step()
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P2} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")
    gc.collect()

# ── Test evaluation ───────────────────────────────────────────────────────────
print("\nLoading best checkpoint for test …")
ckpt = torch.load(MODEL_DIR / "model.pth", map_location="cpu", weights_only=True)
model.load_state_dict(ckpt["state_dict"])
model.eval()

all_preds, all_labels = [], []
with torch.no_grad():
    for imgs, labels in test_loader:
        all_preds.extend(model(imgs).argmax(1).cpu().numpy())
        all_labels.extend(labels.numpy())
        gc.collect()

test_acc = np.mean(np.array(all_preds) == np.array(all_labels))
print(f"\n{'='*55}")
print(f"TEST ACCURACY : {test_acc*100:.2f}%")
print(f"BEST VAL ACC  : {best_val_acc*100:.2f}%")
print(f"{'='*55}")

report = classification_report(all_labels, all_preds, target_names=class_names)
print("\nClassification Report:\n", report)

# Save reports
with open(REPORT_DIR / "test_classification_report.txt", "w") as f:
    f.write(f"Test Accuracy : {test_acc*100:.2f}%\n")
    f.write(f"Best Val Acc  : {best_val_acc*100:.2f}%\n\n")
    f.write(f"Epochs        : {EPOCHS_P1 + EPOCHS_P2} (Phase1={EPOCHS_P1}, Phase2={EPOCHS_P2})\n")
    f.write(f"Image size    : {IMG_SIZE}px,  Batch: {BATCH}\n\n")
    f.write(report)

# Confusion matrix
cm = confusion_matrix(all_labels, all_preds)
fig, ax = plt.subplots(figsize=(12, 10))
ConfusionMatrixDisplay(cm, display_labels=class_names).plot(
    ax=ax, xticks_rotation=45, colorbar=False)
ax.set_title("Ripeness Detection — Confusion Matrix (Test)")
plt.tight_layout()
plt.savefig(REPORT_DIR / "confusion_matrix.png", dpi=100)
plt.close(); gc.collect()

# Training curves
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))
ax1.plot(history["train_loss"], label="Train"); ax1.plot(history["val_loss"], label="Val")
ax1.set_title("Loss"); ax1.legend(); ax1.set_xlabel("Epoch")
ax2.plot([a*100 for a in history["train_acc"]], label="Train")
ax2.plot([a*100 for a in history["val_acc"]],   label="Val")
ax2.set_title("Accuracy (%)"); ax2.legend(); ax2.set_xlabel("Epoch")
ax2.axhline(y=best_val_acc*100, color='r', linestyle='--', alpha=0.5, label=f'Best Val {best_val_acc*100:.1f}%')
plt.tight_layout()
plt.savefig(REPORT_DIR / "training_curves.png", dpi=100)
plt.close(); gc.collect()

# Metadata
meta = {
    "task": "ripeness",
    "num_classes": NUM_CLASSES,
    "class_names": class_names,
    "architecture": "MobileNetV2 (transfer learning)",
    "input_size": IMG_SIZE,
    "normalization": {"mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]},
    "train_samples": len(train_entries),
    "val_samples":   len(val_entries),
    "test_samples":  len(test_entries),
    "best_val_acc":  round(best_val_acc * 100, 2),
    "test_acc":      round(test_acc * 100, 2),
    "epochs_total":  EPOCHS_P1 + EPOCHS_P2,
    "batch_size":    BATCH,
    "model_path":    str(MODEL_DIR / "model.pth"),
}
with open(MODEL_DIR / "metadata.json", "w") as f:  json.dump(meta, f, indent=2)
with open(REPORT_DIR / "metadata.json", "w") as f: json.dump(meta, f, indent=2)

ZIP_ARCHIVE.close()
print(f"\nModel saved to {MODEL_DIR / 'model.pth'}")
print(f"Report: {REPORT_DIR}")
print("RIPENESS TRAINING COMPLETE")
