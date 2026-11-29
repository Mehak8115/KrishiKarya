"""
Quick evaluation of already-saved ripeness and quality models.
Runs inference on the test split of each zip and prints accuracy + confusion matrix.
"""
import sys, os, zipfile, io, json, time
from pathlib import Path
from collections import Counter
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms, models
from PIL import Image
from sklearn.metrics import classification_report, confusion_matrix, ConfusionMatrixDisplay
from sklearn.model_selection import train_test_split
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT      = Path(r"c:\Users\BIT\Desktop\kk_new")
MODEL_DIR = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models"
SEED      = 42

IMG_SIZE  = 160
EVAL_TF = transforms.Compose([
    transforms.Resize(180),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

def build_model(n):
    m = models.mobilenet_v2(weights=None)
    m.classifier = nn.Sequential(nn.Dropout(0.3), nn.Linear(m.last_channel, n))
    return m

IMG_EXT = {".jpg",".jpeg",".png"}

# ─── RIPENESS ────────────────────────────────────────────────────────────────
print("\n" + "="*55)
print("RIPENESS MODEL EVALUATION")
print("="*55)

rip_path = MODEL_DIR / "ripeness" / "model.pth"
ck   = torch.load(str(rip_path), map_location="cpu", weights_only=True)
rip_classes = ck["class_names"]
rip_model   = build_model(len(rip_classes))
rip_model.load_state_dict(ck["state_dict"])
rip_model.eval()
cls2idx = {c:i for i,c in enumerate(rip_classes)}

# Load test split from ripeness.zip
rip_zip = ROOT / "ripeness.zip"
test_entries = []
with zipfile.ZipFile(rip_zip) as z:
    for name in z.namelist():
        if os.path.splitext(name)[1].lower() not in IMG_EXT: continue
        parts = name.replace("\\","/").split("/")
        if len(parts) < 4: continue
        if parts[1].lower() == "test":
            test_entries.append((name, parts[2]))

class ZipDS(Dataset):
    def __init__(self, entries, zip_path, tf):
        self.entries = entries; self.zip_path = zip_path; self.tf = tf
    def __len__(self): return len(self.entries)
    def __getitem__(self, i):
        name, lbl = self.entries[i]
        try:
            with zipfile.ZipFile(self.zip_path) as z:
                img = Image.open(io.BytesIO(z.read(name))).convert("RGB")
        except:
            img = Image.new("RGB",(IMG_SIZE,IMG_SIZE),(128,128,128))
        return self.tf(img), cls2idx.get(lbl, 0)

loader = DataLoader(ZipDS(test_entries, str(rip_zip), EVAL_TF), batch_size=16, shuffle=False, num_workers=0)
preds, labels = [], []
with torch.inference_mode():
    for imgs, lbs in loader:
        preds.extend(rip_model(imgs).argmax(1).numpy())
        labels.extend(lbs.numpy())

acc = np.mean(np.array(preds)==np.array(labels))
print(f"Test samples : {len(test_entries)}")
print(f"Test Accuracy: {acc*100:.2f}%")
print("\nClassification Report:")
print(classification_report(labels, preds, target_names=rip_classes))

# Save confusion matrix
cm = confusion_matrix(labels, preds)
fig, ax = plt.subplots(figsize=(12,10))
ConfusionMatrixDisplay(cm, display_labels=[c[:18] for c in rip_classes]).plot(ax=ax, xticks_rotation=45, colorbar=False)
ax.set_title(f"Ripeness — Confusion Matrix (Test Acc: {acc*100:.1f}%)")
plt.tight_layout()
out_dir = ROOT / "ml_training" / "ripeness_detection" / "reports"
out_dir.mkdir(parents=True, exist_ok=True)
plt.savefig(out_dir / "confusion_matrix.png", dpi=120)
plt.close()
print(f"Confusion matrix saved → {out_dir/'confusion_matrix.png'}")

# Save metadata
meta = {
    "task":"ripeness","num_classes":len(rip_classes),"class_names":rip_classes,
    "architecture":"MobileNetV2 transfer learning, input 160x160, batch 16",
    "test_samples":len(test_entries),"test_accuracy_pct":round(acc*100,2),
    "train_val_split":"pre-split in zip (train/val/test folders)",
    "epochs":"Phase1=10 (head only) + Phase2=8 (fine-tune last 3 blocks)",
    "note":"Trained on CPU with batch=16"
}
with open(out_dir/"metadata.json","w") as f: json.dump(meta,f,indent=2)
with open(MODEL_DIR/"ripeness"/"metadata.json","w") as f: json.dump(meta,f,indent=2)


# ─── QUALITY ─────────────────────────────────────────────────────────────────
print("\n" + "="*55)
print("QUALITY MODEL EVALUATION")
print("="*55)

q_path = MODEL_DIR / "quality" / "model.pth"
ck     = torch.load(str(q_path), map_location="cpu", weights_only=True)
q_classes = ck["class_names"]
q_model   = build_model(len(q_classes))
q_model.load_state_dict(ck["state_dict"])
q_model.eval()
q2idx = {c:i for i,c in enumerate(q_classes)}

import re, collections
q_zip = ROOT / "archive (5).zip"
with zipfile.ZipFile(q_zip) as z:
    all_names = z.namelist()
    yaml_name = next(n for n in all_names if n.lower().endswith("data.yaml"))
    yaml_text = z.read(yaml_name).decode("utf-8")

m_yaml = re.search(r"names:\s*\[(.*?)\]", yaml_text, re.S)
raw_names = [s.strip().strip("'\"") for s in m_yaml.group(1).split(",")]
def canonical(name):
    n = name.replace(" ","-")
    fruit = n.split("_")[1].split("-")[0].lower()
    quality = "Good" if n.lower().startswith("good") else "Bad"
    return f"{quality}_{fruit}"

entries_q = []
with zipfile.ZipFile(q_zip) as z:
    label_map = {}
    for n in all_names:
        if "/labels/" in n and n.endswith(".txt"):
            stem = os.path.basename(n)[:-4]
            label_map[stem] = n
    for n in all_names:
        if "/images/" not in n: continue
        if os.path.splitext(n)[1].lower() not in IMG_EXT: continue
        stem_noext = os.path.splitext(os.path.basename(n))[0]
        lbl_path = label_map.get(stem_noext)
        if lbl_path is None: continue
        txt = z.read(lbl_path).decode("utf-8")
        class_ids = collections.Counter()
        for line in txt.splitlines():
            parts_ = line.split()
            if parts_:
                try: class_ids[int(parts_[0])] += 1
                except: pass
        if not class_ids: continue
        maj_id = class_ids.most_common(1)[0][0]
        if maj_id >= len(raw_names): continue
        c = canonical(raw_names[maj_id])
        if c in q2idx:
            entries_q.append((n, c))

# Recreate same 70/15/15 split with same seed
labels_list_q = [q2idx[c] for _,c in entries_q]
_, temp, _, temp_l = train_test_split(entries_q, labels_list_q, test_size=0.30, random_state=SEED, stratify=labels_list_q)
test_q, _, test_ql, _ = train_test_split(temp, temp_l, test_size=0.50, random_state=SEED, stratify=temp_l)

loader_q = DataLoader(ZipDS(test_q, str(q_zip), EVAL_TF), batch_size=16, shuffle=False, num_workers=0)
preds_q, labels_q = [], []
with torch.inference_mode():
    for imgs, lbs in loader_q:
        preds_q.extend(q_model(imgs).argmax(1).numpy())
        labels_q.extend(lbs.numpy())

acc_q = np.mean(np.array(preds_q)==np.array(labels_q))
print(f"Test samples : {len(test_q)}")
print(f"Test Accuracy: {acc_q*100:.2f}%")
print("\nClassification Report:")
print(classification_report(labels_q, preds_q, target_names=q_classes))

cm_q = confusion_matrix(labels_q, preds_q)
fig, ax = plt.subplots(figsize=(8,6))
ConfusionMatrixDisplay(cm_q, display_labels=q_classes).plot(ax=ax, xticks_rotation=45, colorbar=False)
ax.set_title(f"Quality Grading — Confusion Matrix (Test Acc: {acc_q*100:.1f}%)")
plt.tight_layout()
out_dir_q = ROOT / "ml_training" / "quality_grading" / "reports"
out_dir_q.mkdir(parents=True, exist_ok=True)
plt.savefig(out_dir_q / "confusion_matrix.png", dpi=120)
plt.close()
print(f"Confusion matrix saved → {out_dir_q/'confusion_matrix.png'}")

meta_q = {
    "task":"quality","num_classes":len(q_classes),"class_names":q_classes,
    "architecture":"MobileNetV2 transfer learning, input 160x160, batch 16",
    "test_samples":len(test_q),"test_accuracy_pct":round(acc_q*100,2),
    "train_val_split":"stratified 70/15/15 from YOLO dataset",
    "epochs":"Phase1=10 (head only) + Phase2=8 (fine-tune last 3 blocks)",
    "note":"Good/Bad classifier. A/B/C grade is a rule-based mapping, not a trained label."
}
with open(out_dir_q/"metadata.json","w") as f: json.dump(meta_q,f,indent=2)
with open(MODEL_DIR/"quality"/"metadata.json","w") as f: json.dump(meta_q,f,indent=2)

print("\n✅ Evaluation complete.")
