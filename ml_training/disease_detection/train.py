"""
Disease Detection Trainer — Memory-Optimised for CPU
Dataset : archive (6).zip — dataset_clean_final/{Crop__Condition}/
Classes : selected Indian-agriculture-relevant crops, including mango
Model   : warm-started MobileNetV2 head → fine-tune last 3 blocks
Image   : 96×96, batch 8
"""
import sys, os, zipfile, io, json, random, time, gc, tempfile, shutil
from pathlib import Path
from collections import Counter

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
ROOT      = Path(__file__).resolve().parents[2]
ZIP_PATH  = ROOT / "archive (6).zip"
LIVE_MODEL_DIR = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models" / "disease"
MODEL_DIR = Path(os.environ.get("KK_DISEASE_MODEL_DIR", str(LIVE_MODEL_DIR)))
BASE_MODEL_PATH = Path(os.environ.get("KK_DISEASE_BASE_MODEL", str(LIVE_MODEL_DIR / "model.pth")))
REPORT_DIR= Path(os.environ.get("KK_DISEASE_REPORT_DIR", str(Path(__file__).parent / "reports")))
SEED      = 42

MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# ── Class selection ────────────────────────────────────────────────────────────
MAX_PER_CLASS = int(os.environ.get("KK_DISEASE_MAX_PER_CLASS", "150"))
MIN_PER_CLASS = 50
INCREMENTAL = os.environ.get("KK_DISEASE_INCREMENTAL") == "1"
KEEP_KEYWORDS = {
    "tomato","potato","apple","grape","corn",
    "wheat","rice","banana","orange","pepper","mango",
}
IMG_EXT = {".jpg",".jpeg",".png"}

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
    label = parts[1]
    if not any(kw in label.lower() for kw in KEEP_KEYWORDS):
        continue
    all_entries.append((name, label))

raw_counts = Counter(l for _,l in all_entries)
valid_cls  = {c for c,n in raw_counts.items() if n >= MIN_PER_CLASS}
all_entries = [(n,l) for n,l in all_entries if l in valid_cls]

per_class = {}
for name, label in all_entries:
    per_class.setdefault(label, []).append(name)

selected = []     # (zip_name, label)
for label, paths in per_class.items():
    random.shuffle(paths)
    for p in paths[:MAX_PER_CLASS]:
        selected.append((p, label))
random.shuffle(selected)

class_names = sorted({l for _,l in selected})
cls2idx     = {c:i for i,c in enumerate(class_names)}
NUM_CLASSES = len(class_names)

print(f"Selected {len(selected)} images across {NUM_CLASSES} classes")
for c in class_names:
    print(f"  {c}: {sum(1 for _,l in selected if l==c)}")

# ── Extract to disk (avoids reopening zip for every image) ────────────────────
EXTRACT_DIR = Path(tempfile.mkdtemp(prefix="kk_disease_imgs_"))
print(f"\nExtracting {len(selected)} images to temp disk …")
disk_entries = []   # (disk_path, label)
with zipfile.ZipFile(ZIP_PATH) as z:
    for i, (name, label) in enumerate(selected):
        # flatten path: use unique filename
        safe = name.replace("/","_").replace("\\","_")
        dst  = EXTRACT_DIR / safe
        data = z.read(name)
        with open(dst,"wb") as f:
            f.write(data)
        disk_entries.append((str(dst), label))
        if (i+1) % 2000 == 0:
            print(f"  extracted {i+1}/{len(selected)}")
print("Extraction complete.\n")

# ── Splits (70/15/15 stratified) ─────────────────────────────────────────────
labels_list = [cls2idx[l] for _,l in disk_entries]
train_e, temp_e, train_l, temp_l = train_test_split(
    disk_entries, labels_list,
    test_size=0.30, random_state=SEED, stratify=labels_list)
val_e, test_e, val_l, test_l = train_test_split(
    temp_e, temp_l,
    test_size=0.50, random_state=SEED, stratify=temp_l)

print(f"Train: {len(train_e)}  Val: {len(val_e)}  Test: {len(test_e)}")

# ── Transforms ────────────────────────────────────────────────────────────────
IMG_SIZE = 96   # 96px — fits in RAM comfortably on CPU

TRAIN_TF = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.75,1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(15),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2, hue=0.05),
    transforms.ToTensor(),
    transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
])
EVAL_TF = transforms.Compose([
    transforms.Resize(IMG_SIZE+8),
    transforms.CenterCrop(IMG_SIZE),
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

BATCH = 8   # small batch for low-RAM CPU
dist_train = Counter(l for _,l in train_e)
tw = [1.0/dist_train[l] for _,l in train_e]
sampler = WeightedRandomSampler(tw, num_samples=len(train_e), replacement=True)

train_loader = DataLoader(DiskDataset(train_e, TRAIN_TF), batch_size=BATCH,
                          sampler=sampler, num_workers=0, pin_memory=False)
val_loader   = DataLoader(DiskDataset(val_e,   EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)
test_loader  = DataLoader(DiskDataset(test_e,  EVAL_TF),  batch_size=BATCH,
                          shuffle=False, num_workers=0, pin_memory=False)

# ── Model ─────────────────────────────────────────────────────────────────────
device = torch.device("cpu")
print("Device: CPU")

model = models.mobilenet_v2(
    weights=None if BASE_MODEL_PATH.is_file() else models.MobileNet_V2_Weights.IMAGENET1K_V1
)
for p in model.features.parameters():
    p.requires_grad = False
model.classifier = nn.Sequential(
    nn.Dropout(0.3),
    nn.Linear(model.last_channel, NUM_CLASSES),
)
base_classes = []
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
    base_weights = base_state["classifier.1.weight"]
    base_bias = base_state["classifier.1.bias"]
    with torch.no_grad():
        for label, new_index in cls2idx.items():
            if label in base_classes:
                old_index = base_classes.index(label)
                model.classifier[1].weight[new_index].copy_(base_weights[old_index])
                model.classifier[1].bias[new_index].copy_(base_bias[old_index])
                continue
            lowered = label.lower()
            if "healthy" in lowered:
                related = [i for i, old in enumerate(base_classes) if "healthy" in old.lower()]
            elif "rotten" in lowered:
                related = [i for i, old in enumerate(base_classes) if "rotten" in old.lower()]
            else:
                related = [i for i, old in enumerate(base_classes) if "healthy" not in old.lower()]
            if not related:
                related = list(range(len(base_classes)))
            model.classifier[1].weight[new_index].copy_(base_weights[related].mean(dim=0))
            model.classifier[1].bias[new_index].copy_(base_bias[related].mean())
elif INCREMENTAL:
    raise RuntimeError("Incremental disease training requires an existing base checkpoint")
model = model.to(device)
criterion = nn.CrossEntropyLoss()
if INCREMENTAL:
    trainable_rows = torch.tensor(
        [label not in base_classes for label in class_names], dtype=torch.float32
    )
    weight_mask = trainable_rows[:, None]
    model.classifier[1].weight.register_hook(lambda grad: grad * weight_mask)
    model.classifier[1].bias.register_hook(lambda grad: grad * trainable_rows)
optimizer = optim.AdamW(
    model.classifier.parameters(),
    lr=1e-3,
    weight_decay=0.0 if INCREMENTAL else 1e-4,
)

EPOCHS_P1  = int(os.environ.get("KK_DISEASE_HEAD_EPOCHS", "15"))
EPOCHS_P2  = 0 if INCREMENTAL else int(os.environ.get("KK_DISEASE_FINETUNE_EPOCHS", "10"))
best_val_acc = 0.0
history = {"train_loss":[], "val_loss":[], "train_acc":[], "val_acc":[]}

def run_epoch(loader, training):
    model.train(training)
    if INCREMENTAL:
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
            tot_loss    += loss.item() * imgs.size(0)
            tot_correct += (out.argmax(1) == labels).sum().item()
            tot         += imgs.size(0)
    gc.collect()
    return tot_loss/tot, tot_correct/tot

print(f"\n{'='*55}")
print(f"Phase 1: Head-only ({EPOCHS_P1} epochs)")
print(f"{'='*55}")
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
    print(f"Ep {ep:02d}/{EPOCHS_P1} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")

if not INCREMENTAL:
    print(f"\n{'='*55}")
    print(f"Phase 2: Fine-tune last 3 blocks ({EPOCHS_P2} epochs)")
    print(f"{'='*55}")
    for layer in list(model.features.children())[-3:]:
        for p in layer.parameters():
            p.requires_grad = True
    optimizer = optim.AdamW(filter(lambda p: p.requires_grad, model.parameters()),
                            lr=5e-5, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS_P2)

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
        print(f"Ep {ep:02d}/{EPOCHS_P2} | Train {ta*100:.1f}% | Val {va*100:.1f}% | {time.time()-t0:.0f}s")

# ── Test evaluation ────────────────────────────────────────────────────────────
print("\nLoading best checkpoint …")
ck = torch.load(MODEL_DIR/"model.pth", map_location="cpu", weights_only=True)
model.load_state_dict(ck["state_dict"])
model.eval()

all_preds, all_labels = [], []
with torch.inference_mode():
    for imgs, labels in test_loader:
        all_preds.extend(model(imgs).argmax(1).cpu().numpy())
        all_labels.extend(labels.numpy())

test_acc = np.mean(np.array(all_preds)==np.array(all_labels))
print(f"\nTest Accuracy : {test_acc*100:.2f}%  ({len(test_e)} samples)")
report_metrics = classification_report(
    all_labels,
    all_preds,
    target_names=class_names,
    zero_division=0,
    output_dict=True,
)
report = classification_report(
    all_labels, all_preds, target_names=class_names, zero_division=0
)
print("\nClassification Report:\n", report)

with open(REPORT_DIR/"test_classification_report.txt","w") as f:
    f.write(f"Test Accuracy: {test_acc*100:.2f}%\n\n{report}")

# Confusion matrix
cm = confusion_matrix(all_labels, all_preds)
short = [c[:22] for c in class_names]
fig, ax = plt.subplots(
    figsize=(max(16, min(24, NUM_CLASSES)), max(14, min(24, NUM_CLASSES)))
)
ConfusionMatrixDisplay(cm, display_labels=short).plot(
    ax=ax, xticks_rotation=90, colorbar=False, include_values=False)
ax.set_title(f"Disease Detection — Confusion Matrix (Test Acc: {test_acc*100:.1f}%)")
plt.tight_layout()
plt.savefig(REPORT_DIR/"confusion_matrix.png", dpi=90)
plt.close()
print("Confusion matrix saved.")

# Training curves
fig, (ax1,ax2) = plt.subplots(1,2,figsize=(12,4))
ax1.plot(history["train_loss"],label="Train"); ax1.plot(history["val_loss"],label="Val")
ax1.set_title("Loss"); ax1.legend(); ax1.set_xlabel("Epoch")
ax2.plot([a*100 for a in history["train_acc"]],label="Train")
ax2.plot([a*100 for a in history["val_acc"]],  label="Val")
ax2.set_title("Accuracy (%)"); ax2.legend(); ax2.set_xlabel("Epoch")
plt.tight_layout()
plt.savefig(REPORT_DIR/"training_curves.png", dpi=120)
plt.close()

meta = {
    "task":"disease", "num_classes":NUM_CLASSES, "class_names":class_names,
    "architecture":"MobileNetV2 transfer learning",
    "input_size":IMG_SIZE,
    "normalization":{"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225]},
    "train_samples":len(train_e), "val_samples":len(val_e), "test_samples":len(test_e),
    "best_val_acc":round(best_val_acc*100,2),
    "test_acc":round(test_acc*100,2),
    "class_precision_pct": {
        name: round(report_metrics[name]["precision"] * 100, 1)
        for name in class_names
    },
    "class_predicted_support": {
        name: int(np.sum(np.array(all_preds) == index))
        for index, name in enumerate(class_names)
    },
    "epochs_total":EPOCHS_P1+EPOCHS_P2,
    "model_path":str(MODEL_DIR/"model.pth"),
}
with open(MODEL_DIR/"metadata.json","w") as f: json.dump(meta,f,indent=2)
with open(REPORT_DIR/"metadata.json","w") as f: json.dump(meta,f,indent=2)

# Cleanup temp files
shutil.rmtree(EXTRACT_DIR, ignore_errors=True)

print(f"\nModel saved to {MODEL_DIR/'model.pth'}")
print(f"Reports: {REPORT_DIR}")
print("DISEASE TRAINING COMPLETE")

# ── Supplementary binary check with Disease.zip ───────────────────────────────
# Disease.zip has only 2 folders: Dataset/Disease/ and Dataset/Healthy/
# We test whether the model's top-1 prediction matches "healthy" vs "diseased"
DISEASE_ZIP = ROOT / "Disease.zip"
if DISEASE_ZIP.exists() and os.environ.get("KK_DISEASE_SKIP_BINARY_CHECK") != "1":
    print("\n" + "="*55)
    print("Supplementary check: Disease.zip (binary Healthy/Disease)")
    print("="*55)
    try:
        binary_entries = []
        with zipfile.ZipFile(DISEASE_ZIP) as z:
            for name in z.namelist():
                if os.path.splitext(name)[1].lower() not in {".jpg",".jpeg",".png"}:
                    continue
                parts = name.replace("\\","/").split("/")
                if len(parts) < 3:
                    continue
                folder = parts[1].lower()   # "disease" or "healthy"
                binary_entries.append((name, folder))

        # Reload best model
        ck2 = torch.load(MODEL_DIR/"model.pth", map_location="cpu", weights_only=True)
        model.load_state_dict(ck2["state_dict"])
        model.eval()

        correct = total = 0
        with zipfile.ZipFile(DISEASE_ZIP) as z:
            for name, folder in binary_entries:
                try:
                    img = Image.open(io.BytesIO(z.read(name))).convert("RGB")
                    tensor = EVAL_TF(img).unsqueeze(0)
                    with torch.inference_mode():
                        probs = torch.softmax(model(tensor), dim=1)[0]
                    pred_class = class_names[probs.argmax().item()]
                    # check if prediction contains "healthy"
                    pred_binary = "healthy" if "healthy" in pred_class.lower() else "disease"
                    if pred_binary == folder:
                        correct += 1
                    total += 1
                except Exception:
                    pass

        bin_acc = correct / total if total else 0
        print(f"Binary healthy/disease accuracy: {bin_acc*100:.1f}%  ({correct}/{total})")
        meta["disease_zip_binary_acc"] = round(bin_acc * 100, 2)
        with open(MODEL_DIR/"metadata.json","w") as f: json.dump(meta,f,indent=2)
        with open(REPORT_DIR/"metadata.json","w") as f: json.dump(meta,f,indent=2)
        print(f"Note: Disease.zip has only binary labels (Healthy/Disease) with no crop identity.")
        print(f"      Used as supplementary validation only.")
    except Exception as e:
        print(f"Disease.zip check skipped: {e}")
