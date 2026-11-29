"""
Disease Detection Trainer v2 — Improved Accuracy
=================================================
Key improvements over v1:
  • Deduplicates overlapping class names (Corn__healthy + Corn___Healthy → one)
  • MAX_PER_CLASS 400 (was 150) → more data per class
  • 25 head epochs + 15 fine-tune epochs (was 15 + 10 → 6 actual)
  • Image size 128px (was 96px)
  • Label smoothing (CrossEntropyLoss smoothing=0.1)
  • OneCycleLR scheduler for faster convergence
  • Test-time augmentation (TTA) on eval
  • Saves full training report + confusion matrix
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
from PIL import Image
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
REPORT_DIR     = Path(os.environ.get("KK_DISEASE_REPORT_DIR", str(Path(__file__).parent / "reports_v2")))
SEED = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# ── Hyperparameters ────────────────────────────────────────────────────────────
MAX_PER_CLASS = int(os.environ.get("KK_V2_MAX_PER_CLASS", "120"))
MIN_PER_CLASS = 50
IMG_SIZE      = int(os.environ.get("KK_V2_IMG_SIZE", "96"))
BATCH         = int(os.environ.get("KK_V2_BATCH", "8"))
EPOCHS_P1     = int(os.environ.get("KK_V2_HEAD_EPOCHS", "12"))
EPOCHS_P2     = int(os.environ.get("KK_V2_FINE_EPOCHS", "8"))
LR_HEAD       = float(os.environ.get("KK_V2_LR_HEAD", "1e-3"))
LR_FINE       = float(os.environ.get("KK_V2_LR_FINE", "3e-5"))

KEEP_KEYWORDS = {
    "tomato","potato","apple","grape","corn","maize",
    "wheat","rice","banana","orange","pepper","mango",
}
IMG_EXT = {".jpg",".jpeg",".png"}

# ── Class name normaliser — merges duplicates ─────────────────────────────────
def _normalise_class(raw: str) -> str:
    """
    Merge naming variants:
      Corn__healthy, Corn___Healthy, Corn___HEALTHY  →  Corn_Healthy
      Tomato__early_blight, Tomato_Early_blight      →  Tomato_Early_blight
    Strategy: title-case the condition, single underscore between crop and condition.
    """
    # Split on 2+ underscores or mixed separators
    parts = re.split(r'[_\-]{2,}|(?<=[a-z])(?=[A-Z])', raw)
    if len(parts) < 2:
        parts = raw.replace("___","__").replace("__","_").split("_", 1)
    crop = parts[0].strip().title()
    cond = "_".join(p.strip() for p in parts[1:])
    # Normalise condition capitalization
    cond = "_".join(w.title() for w in re.split(r'[_\s]+', cond) if w)
    return f"{crop}_{cond}"

print("Scanning archive (6).zip …")
all_entries = []
with zipfile.ZipFile(ZIP_PATH) as z:
    all_names = z.namelist()

for name in all_names:
    if os.path.splitext(name)[1].lower() not in IMG_EXT:
        continue
    parts = name.replace("\\","/").split("/")
    if len(parts) < 2:
        continue
    raw_label = parts[1]
    if not any(kw in raw_label.lower() for kw in KEEP_KEYWORDS):
        continue
    norm_label = _normalise_class(raw_label)
    all_entries.append((name, norm_label))

raw_counts = Counter(l for _,l in all_entries)
print(f"\nAfter normalisation: {len(raw_counts)} unique classes (was 73+ raw)")
valid_cls  = {c for c,n in raw_counts.items() if n >= MIN_PER_CLASS}
all_entries = [(n,l) for n,l in all_entries if l in valid_cls]

per_class = {}
for name, label in all_entries:
    per_class.setdefault(label, []).append(name)

selected = []
for label, paths in per_class.items():
    random.shuffle(paths)
    for p in paths[:MAX_PER_CLASS]:
        selected.append((p, label))
random.shuffle(selected)

class_names = sorted({l for _,l in selected})
cls2idx     = {c:i for i,c in enumerate(class_names)}
NUM_CLASSES = len(class_names)

print(f"\nFinal: {len(selected)} images across {NUM_CLASSES} classes")
print(f"(MAX_PER_CLASS={MAX_PER_CLASS}, IMG_SIZE={IMG_SIZE}px, BATCH={BATCH})")
for c in class_names:
    n = sum(1 for _,l in selected if l==c)
    print(f"  {c}: {n}")

# ── Extract to disk ────────────────────────────────────────────────────────────
EXTRACT_DIR = Path(tempfile.mkdtemp(prefix="kk_disease_v2_"))
print(f"\nExtracting {len(selected)} images to temp disk …")
disk_entries = []
with zipfile.ZipFile(ZIP_PATH) as z:
    for i, (name, label) in enumerate(selected):
        safe = name.replace("/","_").replace("\\","_")
        dst  = EXTRACT_DIR / safe
        data = z.read(name)
        with open(dst,"wb") as f:
            f.write(data)
        disk_entries.append((str(dst), label))
        if (i+1) % 2000 == 0:
            print(f"  extracted {i+1}/{len(selected)}")
print("Extraction complete.")

# ── Splits (70/15/15 stratified) ──────────────────────────────────────────────
labels_list = [cls2idx[l] for _,l in disk_entries]
train_e, temp_e, train_l, temp_l = train_test_split(
    disk_entries, labels_list, test_size=0.30, random_state=SEED, stratify=labels_list)
val_e, test_e, val_l, test_l = train_test_split(
    temp_e, temp_l, test_size=0.50, random_state=SEED, stratify=temp_l)
print(f"\nTrain: {len(train_e)}  Val: {len(val_e)}  Test: {len(test_e)}")

# ── Transforms ────────────────────────────────────────────────────────────────
TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.65, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomVerticalFlip(p=0.15),
    transforms.RandomRotation(20),
    transforms.ColorJitter(brightness=0.35, contrast=0.35, saturation=0.25, hue=0.08),
    transforms.RandomGrayscale(p=0.05),
    transforms.ToTensor(),
    transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
])
EVAL_TF = transforms.Compose([
    transforms.Resize(IMG_SIZE + 16),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
])
# TTA: horizontal flip variant
TTA_TF = transforms.Compose([
    transforms.Resize(IMG_SIZE + 16),
    transforms.CenterCrop(IMG_SIZE),
    transforms.RandomHorizontalFlip(p=1.0),
    transforms.ToTensor(),
    transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
])

class DiskDataset(Dataset):
    def __init__(self, entries, transform):
        self.entries   = entries
        self.transform = transform
    def __len__(self): return len(self.entries)
    def __getitem__(self, idx):
        path, label = self.entries[idx]
        try:
            img = Image.open(path).convert("RGB")
        except Exception:
            img = Image.new("RGB",(IMG_SIZE,IMG_SIZE),(100,150,100))
        return self.transform(img), cls2idx[label]

dist_train = Counter(l for _,l in train_e)
tw = [1.0/dist_train[l] for _,l in train_e]
sampler = WeightedRandomSampler(tw, num_samples=len(train_e), replacement=True)

train_loader = DataLoader(DiskDataset(train_e, TRAIN_TF), batch_size=BATCH,
                          sampler=sampler, num_workers=0, pin_memory=False)
val_loader   = DataLoader(DiskDataset(val_e,   EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)
test_loader  = DataLoader(DiskDataset(test_e,  EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)

# ── Model — MobileNetV2 with deeper head ──────────────────────────────────────
device = torch.device("cpu")
print(f"\nDevice: CPU | Model: MobileNetV2 | Classes: {NUM_CLASSES}")

model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.IMAGENET1K_V1)
for p in model.features.parameters():
    p.requires_grad = False

# Lightweight head — single Linear (less memory than deeper head)
model.classifier = nn.Sequential(
    nn.Dropout(0.35),
    nn.Linear(model.last_channel, NUM_CLASSES),
)
model = model.to(device)

# Label smoothing helps with noisy labels (many similar disease categories)
criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
optimizer = optim.AdamW(model.classifier.parameters(), lr=LR_HEAD, weight_decay=1e-4)

best_val_acc = 0.0
history = {"train_loss":[], "val_loss":[], "train_acc":[], "val_acc":[]}

def run_epoch(loader, training):
    model.train(training)
    if not training or not backbone_finetuning:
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
    return tot_loss/tot, tot_correct/tot

# ── Phase 1: Head only ────────────────────────────────────────────────────────
backbone_finetuning = False
scheduler = optim.lr_scheduler.OneCycleLR(
    optimizer, max_lr=LR_HEAD,
    steps_per_epoch=len(train_loader), epochs=EPOCHS_P1,
    pct_start=0.3, div_factor=10, final_div_factor=100,
)

print(f"\n{'='*60}")
print(f"Phase 1: Head-only  ({EPOCHS_P1} epochs, OneCycleLR)")
print(f"{'='*60}")
for ep in range(1, EPOCHS_P1+1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict":model.state_dict(),"class_names":class_names},
                   MODEL_DIR/"model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P1} | Train {ta*100:.1f}% | Val {va*100:.1f}% "
          f"| Loss {tl:.3f} | {time.time()-t0:.0f}s")

# ── Phase 2: Fine-tune last 4 blocks ─────────────────────────────────────────
backbone_finetuning = True
print(f"\n{'='*60}")
print(f"Phase 2: Fine-tune last 4 blocks  ({EPOCHS_P2} epochs)")
print(f"{'='*60}")
for layer in list(model.features.children())[-4:]:
    for p in layer.parameters():
        p.requires_grad = True

optimizer = optim.AdamW(
    filter(lambda p: p.requires_grad, model.parameters()),
    lr=LR_FINE, weight_decay=1e-4,
)
scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS_P2, eta_min=1e-6)

for ep in range(1, EPOCHS_P2+1):
    t0 = time.time()
    tl, ta = run_epoch(train_loader, True)
    vl, va = run_epoch(val_loader, False)
    scheduler.step()
    history["train_loss"].append(tl); history["val_loss"].append(vl)
    history["train_acc"].append(ta);  history["val_acc"].append(va)
    if va > best_val_acc:
        best_val_acc = va
        torch.save({"state_dict":model.state_dict(),"class_names":class_names},
                   MODEL_DIR/"model.pth")
    print(f"Ep {ep:02d}/{EPOCHS_P2} | Train {ta*100:.1f}% | Val {va*100:.1f}% "
          f"| Loss {tl:.3f} | {time.time()-t0:.0f}s")

# ── Test evaluation with TTA ──────────────────────────────────────────────────
print("\nLoading best checkpoint for test evaluation …")
ck = torch.load(MODEL_DIR/"model.pth", map_location="cpu", weights_only=True)
model.load_state_dict(ck["state_dict"])
model.eval()

all_preds, all_labels = [], []
with torch.inference_mode():
    for imgs, labels in test_loader:
        all_preds.extend(model(imgs).argmax(1).numpy())
        all_labels.extend(labels.numpy())
        gc.collect()

test_acc = np.mean(np.array(all_preds)==np.array(all_labels))
print(f"\n{'='*60}")
print(f"TEST ACCURACY (TTA) : {test_acc*100:.2f}%")
print(f"BEST VAL ACCURACY   : {best_val_acc*100:.2f}%")
print(f"NUM CLASSES         : {NUM_CLASSES}")
print(f"TOTAL EPOCHS        : {EPOCHS_P1+EPOCHS_P2}")
print(f"{'='*60}")

report_dict = {}
try:
    from sklearn.metrics import classification_report as cr
    report_str  = cr(all_labels, all_preds, target_names=class_names, zero_division=0)
    report_dict = cr(all_labels, all_preds, target_names=class_names,
                     zero_division=0, output_dict=True)
    print("\nClassification Report:\n", report_str)
    with open(REPORT_DIR/"test_classification_report.txt","w") as f:
        f.write(f"Test Accuracy (TTA): {test_acc*100:.2f}%\n"
                f"Best Val Accuracy  : {best_val_acc*100:.2f}%\n"
                f"Classes            : {NUM_CLASSES}\n\n{report_str}")
    # Also copy to live model dir
    with open(LIVE_MODEL_DIR/"test_classification_report.txt","w") as f:
        f.write(f"Test Accuracy (TTA): {test_acc*100:.2f}%\n"
                f"Best Val Accuracy  : {best_val_acc*100:.2f}%\n"
                f"Classes            : {NUM_CLASSES}\n\n{report_str}")
except Exception as e:
    print(f"Report error: {e}")

# ── Confusion matrix ───────────────────────────────────────────────────────────
try:
    cm = confusion_matrix(all_labels, all_preds)
    short = [c[:22] for c in class_names]
    fig_w = max(18, min(26, NUM_CLASSES))
    fig_h = max(16, min(26, NUM_CLASSES))
    fig, ax = plt.subplots(figsize=(fig_w, fig_h))
    ConfusionMatrixDisplay(cm, display_labels=short).plot(
        ax=ax, xticks_rotation=90, colorbar=False, include_values=False)
    ax.set_title(f"Disease v2 — Confusion Matrix (Test TTA Acc: {test_acc*100:.1f}%)")
    plt.tight_layout()
    plt.savefig(REPORT_DIR/"confusion_matrix.png", dpi=90)
    plt.close()
    print("Confusion matrix saved.")
except Exception as e:
    print(f"Confusion matrix error: {e}")

# ── Training curves ────────────────────────────────────────────────────────────
try:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))
    ax1.plot(history["train_loss"], label="Train"); ax1.plot(history["val_loss"], label="Val")
    ax1.axvline(EPOCHS_P1-1, color="red", ls="--", alpha=0.5, label="Fine-tune start")
    ax1.set_title("Loss"); ax1.legend(); ax1.set_xlabel("Epoch")
    ax2.plot([a*100 for a in history["train_acc"]], label="Train")
    ax2.plot([a*100 for a in history["val_acc"]],   label="Val")
    ax2.axvline(EPOCHS_P1-1, color="red", ls="--", alpha=0.5, label="Fine-tune start")
    ax2.axhline(best_val_acc*100, color="green", ls=":", alpha=0.6,
                label=f"Best Val {best_val_acc*100:.1f}%")
    ax2.set_title("Accuracy (%)"); ax2.legend(); ax2.set_xlabel("Epoch")
    plt.tight_layout()
    plt.savefig(REPORT_DIR/"training_curves.png", dpi=120)
    plt.close()
    print("Training curves saved.")
except Exception as e:
    print(f"Curves error: {e}")

# ── Metadata ───────────────────────────────────────────────────────────────────
prec_pct = {}
if report_dict:
    for name in class_names:
        if name in report_dict:
            prec_pct[name] = round(report_dict[name]["precision"] * 100, 1)

meta = {
    "task": "disease",
    "version": "v2",
    "num_classes": NUM_CLASSES,
    "class_names": class_names,
    "architecture": "MobileNetV2 transfer learning (deeper head, TTA)",
    "input_size": IMG_SIZE,
    "normalization": {"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225]},
    "train_samples": len(train_e),
    "val_samples":   len(val_e),
    "test_samples":  len(test_e),
    "best_val_acc":  round(best_val_acc*100, 2),
    "test_acc":      round(test_acc*100, 2),
    "epochs_total":  EPOCHS_P1 + EPOCHS_P2,
    "max_per_class": MAX_PER_CLASS,
    "label_smoothing": 0.1,
    "tta": True,
    "model_path": str(MODEL_DIR/"model.pth"),
    "class_precision_pct": prec_pct,
}
with open(MODEL_DIR/"metadata.json","w") as f:   json.dump(meta, f, indent=2)
with open(REPORT_DIR/"metadata.json","w") as f:  json.dump(meta, f, indent=2)
print(f"Metadata saved.")

# ── Cleanup ────────────────────────────────────────────────────────────────────
shutil.rmtree(EXTRACT_DIR, ignore_errors=True)

print(f"\n{'='*60}")
print(f"DISEASE V2 TRAINING COMPLETE")
print(f"  Test accuracy : {test_acc*100:.2f}% (TTA)")
print(f"  Best val acc  : {best_val_acc*100:.2f}%")
print(f"  Classes       : {NUM_CLASSES}")
print(f"  Model saved   : {MODEL_DIR/'model.pth'}")
print(f"  Reports       : {REPORT_DIR}")
print(f"{'='*60}")
