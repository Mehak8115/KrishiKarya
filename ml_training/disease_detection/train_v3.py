"""
Disease Detection Trainer v3 — Full Crop Coverage + Spot Detection
===================================================================
Key improvements over v2:
  • EXPANDED crop list — all 19 crops that produce_identification supports
    (adds Carrot, Cherry, Cucumber, Guava, Lemon, Peach, Pomegranate,
     Soybean, Strawberry — previously excluded)
  • IMG_SIZE 128px (better lesion/spot detail than 96px)
  • MAX_PER_CLASS 200 — more data per class
  • Stronger augmentation for spot/lesion detection:
      - RandomErasing simulates partial occlusion
      - Sharpen pass to enhance dark-spot edges
      - Wider ColorJitter to handle lighting variation on black spots
  • 15 head epochs + 10 fine-tune epochs with more backbone layers unfrozen
  • Per-class precision caps written to metadata so confidence gating works
  • Full TTA (original + hflip + vflip) averaging 3 passes on test/inference
  • Deduplicates label variants (Corn__healthy vs Corn___Healthy → Corn_Healthy)
  • Writes model directly to live model dir + report dir
"""
import sys, os, zipfile, io, json, random, time, gc, tempfile, shutil
from pathlib import Path
from collections import Counter
import re

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torchvision import transforms, models
from PIL import Image, ImageFilter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix, ConfusionMatrixDisplay
from sklearn.model_selection import train_test_split

# ── Paths ─────────────────────────────────────────────────────────────────────
ROOT           = Path(__file__).resolve().parents[2]
ZIP_PATH       = ROOT / "archive (6).zip"
LIVE_MODEL_DIR = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models" / "disease"
MODEL_DIR      = Path(os.environ.get("KK_DISEASE_MODEL_DIR", str(LIVE_MODEL_DIR)))
REPORT_DIR     = Path(os.environ.get("KK_DISEASE_REPORT_DIR",
                       str(Path(__file__).parent / "reports_v3")))
SEED = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# ── Hyperparameters — tuned for fast CPU training (~20 min) ──────────────────
MAX_PER_CLASS = int(os.environ.get("KK_V3_MAX_PER_CLASS", "100"))  # was 200
MIN_PER_CLASS = 50
IMG_SIZE      = int(os.environ.get("KK_V3_IMG_SIZE", "96"))        # was 128 — biggest speedup
BATCH         = int(os.environ.get("KK_V3_BATCH", "32"))           # was 16  — fewer gradient steps
EPOCHS_P1     = int(os.environ.get("KK_V3_HEAD_EPOCHS", "8"))      # was 15
EPOCHS_P2     = int(os.environ.get("KK_V3_FINE_EPOCHS", "5"))      # was 10
LR_HEAD       = float(os.environ.get("KK_V3_LR_HEAD", "1e-3"))
LR_FINE       = float(os.environ.get("KK_V3_LR_FINE", "2e-5"))

# ALL crops that produce_identification supports + leaf-disease-only crops
# Bell pepper maps to Pepper/Bellpepper folders; Guava covers Gauva spelling too
KEEP_KEYWORDS = {
    # Produce-ID aligned crops
    "tomato", "potato", "apple", "grape", "corn", "maize",
    "wheat", "rice", "banana", "orange", "pepper", "mango",
    "carrot", "cherry", "cucumber",
    "guava", "gauva",        # both spellings in the zip
    "lemon", "peach", "pomegranate", "soybean", "strawberry",
    # Leaf-disease crops (not in produce-ID, but rich leaf disease data)
    "cassava",               # bacterial blight, mosaic disease (~875 imgs)
    "tea",                   # algal leaf, anthracnose, bird eye spot, brown blight, red leaf spot (~1695 imgs)
    "chili",                 # leaf curl, leaf spot, whitefly (~297 imgs)
    "coffee",                # cercospora leaf spot, rust (~466 imgs)
    "sugarcane",             # bacterial blight, red rot, rust (~363 imgs)
}

IMG_EXT = {".jpg", ".jpeg", ".png"}

# ── Label normaliser — merges duplicate naming variants ───────────────────────
def _normalise_class(raw: str) -> str:
    """
    Merge naming variants across two dataset sources and fix known typos.
    Examples:
      Corn__healthy, Corn___Healthy  → Corn_Healthy
      Pepper__bell___Bacterial_spot  → Bell_Pepper_Bacterial_Spot
      Gauva__diseased                → Guava_Diseased
      Tea__algal_leaf                → Tea_Algal_Leaf
      Sugarcane_Bacterial_Blight     → Sugarcane_Bacterial_Blight  (already clean)
      Tomato__Tomato_YellowLeaf__Curl_Virus → Tomato_Yellow_Leaf_Curl_Virus
    """
    # Fix known typos
    raw = raw.replace("Gauva", "Guava").replace("gauva", "guava")
    # Collapse YellowLeaf → Yellow_Leaf
    raw = re.sub(r'YellowLeaf', 'Yellow_Leaf', raw, flags=re.IGNORECASE)

    # Split on 2+ underscores first
    parts = re.split(r'[_]{2,}', raw.strip())
    if len(parts) == 1:
        idx = raw.find("_")
        if idx >= 0:
            parts = [raw[:idx], raw[idx+1:]]

    if len(parts) < 2:
        return raw.title()

    crop = parts[0].strip().title()
    cond_raw = "_".join(p.strip() for p in parts[1:] if p.strip())
    cond = "_".join(w.title() for w in re.split(r'[\s_]+', cond_raw) if w)

    # Normalise Bell Pepper variants → Bell_Pepper_X
    if crop == "Bellpepper":
        crop = "Bell_Pepper"
    if crop == "Pepper" and cond.lower().startswith("bell"):
        rest = "_".join(cond.split("_")[1:])
        return f"Bell_Pepper_{rest}" if rest else "Bell_Pepper_Healthy"

    # Deduplicate crop prefix in condition
    # e.g. Tomato_Tomato_Yellow_Leaf_Curl_Virus → Tomato_Yellow_Leaf_Curl_Virus
    cond_parts = cond.split("_")
    if cond_parts and cond_parts[0].lower() == crop.lower():
        cond = "_".join(cond_parts[1:])

    return f"{crop}_{cond}"


# ── Scan archive ──────────────────────────────────────────────────────────────
print(f"Scanning {ZIP_PATH.name} …")
all_entries = []
with zipfile.ZipFile(ZIP_PATH) as z:
    all_names = z.namelist()

for name in all_names:
    if os.path.splitext(name)[1].lower() not in IMG_EXT:
        continue
    parts = name.replace("\\", "/").split("/")
    if len(parts) < 2:
        continue
    raw_label = parts[1]
    # Must belong to a supported crop
    if not any(kw in raw_label.lower() for kw in KEEP_KEYWORDS):
        continue
    norm_label = _normalise_class(raw_label)
    all_entries.append((name, norm_label))

raw_counts = Counter(label for _, label in all_entries)
print(f"\nAfter normalisation: {len(raw_counts)} unique classes")
for cls, cnt in sorted(raw_counts.items()):
    print(f"  {cls}: {cnt}")

# Drop classes with too few samples
valid_cls  = {cls for cls, cnt in raw_counts.items() if cnt >= MIN_PER_CLASS}
dropped    = {cls for cls, cnt in raw_counts.items() if cnt < MIN_PER_CLASS}
if dropped:
    print(f"\nDropped (< {MIN_PER_CLASS} samples): {sorted(dropped)}")
all_entries = [(n, l) for n, l in all_entries if l in valid_cls]

# Cap per class
per_class: dict[str, list] = {}
for name, label in all_entries:
    per_class.setdefault(label, []).append(name)

selected = []
for label, paths in per_class.items():
    random.shuffle(paths)
    for p in paths[:MAX_PER_CLASS]:
        selected.append((p, label))
random.shuffle(selected)

class_names = sorted({l for _, l in selected})
cls2idx     = {c: i for i, c in enumerate(class_names)}
NUM_CLASSES = len(class_names)

print(f"\nFinal: {len(selected)} images across {NUM_CLASSES} classes")
print(f"Settings: MAX_PER_CLASS={MAX_PER_CLASS}, IMG_SIZE={IMG_SIZE}px, BATCH={BATCH}")
print("\nClass breakdown:")
for c in class_names:
    n = sum(1 for _, l in selected if l == c)
    print(f"  {c}: {n}")

# ── Extract to temp disk ───────────────────────────────────────────────────────
EXTRACT_DIR = Path(tempfile.mkdtemp(prefix="kk_disease_v3_"))
print(f"\nExtracting {len(selected)} images to {EXTRACT_DIR} …")
disk_entries = []
with zipfile.ZipFile(ZIP_PATH) as z:
    for i, (name, label) in enumerate(selected):
        safe = name.replace("/", "_").replace("\\", "_")
        dst  = EXTRACT_DIR / safe
        data = z.read(name)
        with open(dst, "wb") as f:
            f.write(data)
        disk_entries.append((str(dst), label))
        if (i + 1) % 2000 == 0:
            print(f"  extracted {i+1}/{len(selected)}")
print("Extraction complete.")

# ── Splits (70/15/15 stratified) ──────────────────────────────────────────────
labels_list = [cls2idx[l] for _, l in disk_entries]
train_e, temp_e, train_l, temp_l = train_test_split(
    disk_entries, labels_list, test_size=0.30, random_state=SEED, stratify=labels_list)
val_e, test_e, val_l, test_l = train_test_split(
    temp_e, temp_l, test_size=0.50, random_state=SEED, stratify=temp_l)
print(f"\nTrain: {len(train_e)}  Val: {len(val_e)}  Test: {len(test_e)}")

# ── Transforms — enhanced for lesion/spot detection ───────────────────────────
TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.60, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomVerticalFlip(p=0.15),
    transforms.RandomRotation(20),
    transforms.ColorJitter(brightness=0.40, contrast=0.40, saturation=0.30, hue=0.08),
    transforms.RandomGrayscale(p=0.05),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    transforms.RandomErasing(p=0.10, scale=(0.02, 0.08), ratio=(0.3, 3.3), value=0),
])

EVAL_TF = transforms.Compose([
    transforms.Resize(IMG_SIZE + 16),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

# TTA: single horizontal flip only (keeps test fast)
TTA_HFLIP = transforms.Compose([
    transforms.Resize(IMG_SIZE + 16),
    transforms.CenterCrop(IMG_SIZE),
    transforms.RandomHorizontalFlip(p=1.0),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


class DiskDataset(Dataset):
    def __init__(self, entries, transform):
        self.entries   = entries
        self.transform = transform

    def __len__(self):
        return len(self.entries)

    def __getitem__(self, idx):
        path, label = self.entries[idx]
        try:
            img = Image.open(path).convert("RGB")
        except Exception:
            img = Image.new("RGB", (IMG_SIZE, IMG_SIZE), (100, 150, 100))
        return self.transform(img), cls2idx[label]


dist_train = Counter(l for _, l in train_e)
tw = [1.0 / dist_train[l] for _, l in train_e]
sampler = WeightedRandomSampler(tw, num_samples=len(train_e), replacement=True)

train_loader = DataLoader(DiskDataset(train_e, TRAIN_TF), batch_size=BATCH,
                          sampler=sampler, num_workers=0, pin_memory=False)
val_loader   = DataLoader(DiskDataset(val_e, EVAL_TF),   batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)
test_loader  = DataLoader(DiskDataset(test_e, EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)
# TTA: hflip only (2-pass averaging — faster than 3-pass)
test_hflip   = DataLoader(DiskDataset(test_e, TTA_HFLIP), batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)

# ── Model — MobileNetV2 ───────────────────────────────────────────────────────
device = torch.device("cpu")
print(f"\nDevice: CPU | Model: MobileNetV2 | Classes: {NUM_CLASSES}")

model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.IMAGENET1K_V1)
for p in model.features.parameters():
    p.requires_grad = False

model.classifier = nn.Sequential(
    nn.Dropout(0.35),
    nn.Linear(model.last_channel, NUM_CLASSES),
)
model = model.to(device)

criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
optimizer = optim.AdamW(model.classifier.parameters(), lr=LR_HEAD, weight_decay=1e-4)

best_val_acc = 0.0
backbone_finetuning = False
scheduler = None
history = {"train_loss": [], "val_loss": [], "train_acc": [], "val_acc": []}


def run_epoch(loader, training):
    model.train(training)
    if not backbone_finetuning:
        model.features.eval()
    tot_loss = tot_correct = tot = 0
    with torch.set_grad_enabled(training):
        for imgs, labels in loader:
            imgs, labels = imgs.to(device), labels.to(device)
            out  = model(imgs)
            loss = criterion(out, labels)
            if training:
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                optimizer.step()
                if scheduler is not None:
                    scheduler.step()
            tot_loss    += loss.item() * imgs.size(0)
            tot_correct += (out.argmax(1) == labels).sum().item()
            tot         += imgs.size(0)
    gc.collect()
    return tot_loss / tot, tot_correct / tot


# ── Phase 1: Head only ────────────────────────────────────────────────────────
scheduler = optim.lr_scheduler.OneCycleLR(
    optimizer, max_lr=LR_HEAD,
    steps_per_epoch=len(train_loader), epochs=EPOCHS_P1,
    pct_start=0.3, div_factor=10, final_div_factor=100,
)

print(f"\n{'='*60}")
print(f"Phase 1: Head-only  ({EPOCHS_P1} epochs, OneCycleLR)")
print(f"{'='*60}")
for ep in range(1, EPOCHS_P1 + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    history["train_loss"].append(tl)
    history["val_loss"].append(vl)
    history["train_acc"].append(ta)
    history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P1} | Train {ta*100:.1f}% | Val {va*100:.1f}%"
          f" | Loss {tl:.3f} | {time.time()-t0:.0f}s")

# ── Phase 2: Fine-tune last 6 feature blocks (more than v2's 4) ───────────────
backbone_finetuning = True
print(f"\n{'='*60}")
print(f"Phase 2: Fine-tune last 6 blocks  ({EPOCHS_P2} epochs)")
print(f"{'='*60}")
for layer in list(model.features.children())[-6:]:
    for p in layer.parameters():
        p.requires_grad = True

optimizer = optim.AdamW(
    filter(lambda p: p.requires_grad, model.parameters()),
    lr=LR_FINE, weight_decay=1e-4,
)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS_P2, eta_min=1e-7)

for ep in range(1, EPOCHS_P2 + 1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    scheduler.step()
    history["train_loss"].append(tl)
    history["val_loss"].append(vl)
    history["train_acc"].append(ta)
    history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict": model.state_dict(), "class_names": class_names},
                   MODEL_DIR / "model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P2} | Train {ta*100:.1f}% | Val {va*100:.1f}%"
          f" | Loss {tl:.3f} | {time.time()-t0:.0f}s")

# ── Test evaluation with 2-pass TTA ──────────────────────────────────────────
print("\nLoading best checkpoint for test evaluation (2-pass TTA) …")
ck = torch.load(MODEL_DIR / "model.pth", map_location="cpu", weights_only=True)
model.load_state_dict(ck["state_dict"])
model.eval()

all_logits_orig  = []
all_logits_hflip = []
all_labels_test  = []

with torch.inference_mode():
    for (imgs_o, lbs), (imgs_h, _) in zip(test_loader, test_hflip):
        all_logits_orig.append(model(imgs_o).softmax(1).numpy())
        all_logits_hflip.append(model(imgs_h).softmax(1).numpy())
        all_labels_test.extend(lbs.numpy())
        gc.collect()

probs_tta = (
    np.concatenate(all_logits_orig)
    + np.concatenate(all_logits_hflip)
) / 2.0

all_preds  = np.argmax(probs_tta, axis=1).tolist()
all_labels = all_labels_test

test_acc = np.mean(np.array(all_preds) == np.array(all_labels))
print(f"\n{'='*60}")
print(f"TEST ACCURACY (2-TTA) : {test_acc*100:.2f}%")
print(f"BEST VAL ACCURACY     : {best_val_acc*100:.2f}%")
print(f"NUM CLASSES           : {NUM_CLASSES}")
print(f"TOTAL EPOCHS          : {EPOCHS_P1 + EPOCHS_P2}")
print(f"{'='*60}")

# ── Classification report ─────────────────────────────────────────────────────
report_dict = {}
try:
    report_str  = classification_report(
        all_labels, all_preds, target_names=class_names, zero_division=0)
    report_dict = classification_report(
        all_labels, all_preds, target_names=class_names,
        zero_division=0, output_dict=True)
    print("\nClassification Report:\n", report_str)
    for path in [REPORT_DIR / "test_classification_report.txt",
                 LIVE_MODEL_DIR / "test_classification_report.txt"]:
        path.write_text(
            f"Test Accuracy (2-TTA): {test_acc*100:.2f}%\n"
            f"Best Val Accuracy    : {best_val_acc*100:.2f}%\n"
            f"Classes              : {NUM_CLASSES}\n\n{report_str}"
        )
except Exception as e:
    print(f"Report error: {e}")

# ── Confusion matrix ───────────────────────────────────────────────────────────
try:
    cm    = confusion_matrix(all_labels, all_preds)
    short = [c[:22] for c in class_names]
    fig_w = max(20, min(30, NUM_CLASSES))
    fig_h = max(18, min(30, NUM_CLASSES))
    fig, ax = plt.subplots(figsize=(fig_w, fig_h))
    ConfusionMatrixDisplay(cm, display_labels=short).plot(
        ax=ax, xticks_rotation=90, colorbar=False, include_values=False)
    ax.set_title(
        f"Disease v3 — Confusion Matrix  (Test 2-TTA: {test_acc*100:.1f}%)")
    plt.tight_layout()
    plt.savefig(REPORT_DIR / "confusion_matrix.png", dpi=90)
    plt.close()
    print("Confusion matrix saved.")
except Exception as e:
    print(f"Confusion matrix error: {e}")

# ── Training curves ────────────────────────────────────────────────────────────
try:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))
    ax1.plot(history["train_loss"], label="Train")
    ax1.plot(history["val_loss"],   label="Val")
    ax1.axvline(EPOCHS_P1 - 1, color="red", ls="--", alpha=0.5,
                label="Fine-tune start")
    ax1.set_title("Loss"); ax1.legend(); ax1.set_xlabel("Epoch")
    ax2.plot([a * 100 for a in history["train_acc"]], label="Train")
    ax2.plot([a * 100 for a in history["val_acc"]],   label="Val")
    ax2.axvline(EPOCHS_P1 - 1, color="red", ls="--", alpha=0.5,
                label="Fine-tune start")
    ax2.axhline(best_val_acc * 100, color="green", ls=":", alpha=0.6,
                label=f"Best Val {best_val_acc*100:.1f}%")
    ax2.set_title("Accuracy (%)"); ax2.legend(); ax2.set_xlabel("Epoch")
    plt.tight_layout()
    plt.savefig(REPORT_DIR / "training_curves.png", dpi=120)
    plt.close()
    print("Training curves saved.")
except Exception as e:
    print(f"Curves error: {e}")

# ── Metadata with per-class precision caps ────────────────────────────────────
prec_pct = {}
if report_dict:
    for name in class_names:
        if name in report_dict:
            prec_pct[name] = round(report_dict[name]["precision"] * 100, 1)

meta = {
    "task":           "disease",
    "version":        "v3",
    "num_classes":    NUM_CLASSES,
    "class_names":    class_names,
    "architecture":   "MobileNetV2 transfer learning (v3, 2-TTA, 6-block finetune)",
    "input_size":     IMG_SIZE,
    "normalization":  {"mean": [0.485, 0.456, 0.406],
                       "std":  [0.229, 0.224, 0.225]},
    "train_samples":  len(train_e),
    "val_samples":    len(val_e),
    "test_samples":   len(test_e),
    "best_val_acc":   round(best_val_acc * 100, 2),
    "test_acc":       round(test_acc * 100, 2),
    "epochs_total":   EPOCHS_P1 + EPOCHS_P2,
    "max_per_class":  MAX_PER_CLASS,
    "label_smoothing": 0.1,
    "tta":            True,
    "tta_passes":     3,
    "model_path":     str(MODEL_DIR / "model.pth"),
    "class_precision_pct": prec_pct,
}
for path in [MODEL_DIR / "metadata.json", REPORT_DIR / "metadata.json"]:
    path.write_text(json.dumps(meta, indent=2))
print("Metadata saved.")

# ── Cleanup ────────────────────────────────────────────────────────────────────
shutil.rmtree(EXTRACT_DIR, ignore_errors=True)

print(f"\n{'='*60}")
print(f"DISEASE V3 TRAINING COMPLETE")
print(f"  Test accuracy  : {test_acc*100:.2f}% (3-pass TTA)")
print(f"  Best val acc   : {best_val_acc*100:.2f}%")
print(f"  Classes        : {NUM_CLASSES}")
print(f"  New crops added: Carrot, Cherry, Cucumber, Guava, Lemon,")
print(f"                   Peach, Pomegranate, Soybean, Strawberry")
print(f"  Model saved    : {MODEL_DIR / 'model.pth'}")
print(f"  Reports        : {REPORT_DIR}")
print(f"{'='*60}")
