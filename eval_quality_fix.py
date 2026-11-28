"""
Quick test of quality model: load model, run on actual images from the zip,
using the classes stored in the checkpoint (not reconstructed).
"""
import zipfile, io, os, json, collections, re
from pathlib import Path
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms, models
from PIL import Image
from sklearn.metrics import classification_report, confusion_matrix, ConfusionMatrixDisplay
from sklearn.model_selection import train_test_split
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT      = Path(r"c:\Users\BIT\Desktop\kk_new")
ZIP_PATH  = ROOT / "archive (5).zip"
MODEL_DIR = ROOT / "krishi-karya-website_claude" / "backend" / "app" / "ml_models" / "quality"
REPORT    = ROOT / "ml_training" / "quality_grading" / "reports"
REPORT.mkdir(parents=True, exist_ok=True)
SEED = 42

IMG_SIZE = 160
EVAL_TF = transforms.Compose([
    transforms.Resize(180), transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
])

# Load model
ck = torch.load(str(MODEL_DIR/"model.pth"), map_location="cpu", weights_only=True)
class_names = ck["class_names"]
cls2idx     = {c:i for i,c in enumerate(class_names)}
NUM_CLASSES = len(class_names)

m = models.mobilenet_v2(weights=None)
m.classifier = nn.Sequential(nn.Dropout(0.3), nn.Linear(m.last_channel, NUM_CLASSES))
m.load_state_dict(ck["state_dict"])
m.eval()

print(f"Classes ({NUM_CLASSES}): {class_names}")

# Rebuild dataset identically to train.py
with zipfile.ZipFile(ZIP_PATH) as z:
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

IMG_EXT = {".jpg",".jpeg",".png"}
all_entries = []
with zipfile.ZipFile(ZIP_PATH) as z:
    label_map = {os.path.basename(n)[:-4]: n
                 for n in all_names if "/labels/" in n and n.endswith(".txt")}
    for n in all_names:
        if "/images/" not in n: continue
        if os.path.splitext(n)[1].lower() not in IMG_EXT: continue
        stem = os.path.splitext(os.path.basename(n))[0]
        lbl_path = label_map.get(stem)
        if not lbl_path: continue
        txt = z.read(lbl_path).decode("utf-8")
        ids = collections.Counter()
        for line in txt.splitlines():
            p = line.split()
            if p:
                try: ids[int(p[0])] += 1
                except: pass
        if not ids: continue
        maj = ids.most_common(1)[0][0]
        if maj >= len(raw_names): continue
        c = canonical(raw_names[maj])
        if c in cls2idx:
            all_entries.append((n, c))

# Filter small classes (same as train.py: >= 40)
dist = collections.Counter(c for _,c in all_entries)
valid = {c for c,n in dist.items() if n >= 40}
all_entries = [(n,c) for n,c in all_entries if c in valid]

# Stratified 70/15/15 — identical seed/params as train.py
labels_list = [cls2idx[c] for _,c in all_entries]
train_e, temp_e, train_l, temp_l = train_test_split(
    all_entries, labels_list, test_size=0.30, random_state=SEED, stratify=labels_list)
val_e, test_e, val_l, test_l = train_test_split(
    temp_e, temp_l, test_size=0.50, random_state=SEED, stratify=temp_l)
print(f"Train {len(train_e)} | Val {len(val_e)} | Test {len(test_e)}")

class ZipDS(Dataset):
    def __init__(self, entries, tf):
        self.entries = entries; self.tf = tf
    def __len__(self): return len(self.entries)
    def __getitem__(self, i):
        name, lbl = self.entries[i]
        try:
            with zipfile.ZipFile(ZIP_PATH) as z:
                img = Image.open(io.BytesIO(z.read(name))).convert("RGB")
        except:
            img = Image.new("RGB",(IMG_SIZE,IMG_SIZE),(120,120,120))
        return self.tf(img), cls2idx[lbl]

loader = DataLoader(ZipDS(test_e, EVAL_TF), batch_size=16, shuffle=False, num_workers=0)
preds, lbls = [], []
with torch.inference_mode():
    for imgs, lb in loader:
        preds.extend(m(imgs).argmax(1).numpy())
        lbls.extend(lb.numpy())

acc = np.mean(np.array(preds)==np.array(lbls))
report = classification_report(lbls, preds, target_names=class_names)
print(f"\nTest Accuracy: {acc*100:.2f}%  ({len(test_e)} samples)")
print(report)

cm = confusion_matrix(lbls, preds)
fig,ax = plt.subplots(figsize=(8,6))
ConfusionMatrixDisplay(cm, display_labels=class_names).plot(ax=ax, xticks_rotation=45, colorbar=False)
ax.set_title(f"Quality — Confusion Matrix (Test Acc: {acc*100:.1f}%)")
plt.tight_layout()
plt.savefig(REPORT/"confusion_matrix.png", dpi=120); plt.close()

meta = {
    "task":"quality","num_classes":NUM_CLASSES,"class_names":class_names,
    "architecture":"MobileNetV2 transfer learning, input 160x160, batch 16",
    "epochs":"Phase1=10 (head only) + Phase2=8 (fine-tune last 3 blocks)",
    "test_samples":len(test_e),"test_accuracy_pct":round(acc*100,2),
    "note":"Good/Bad per fruit; A/B/C is a rule-based probability mapping, not a trained label."
}
with open(REPORT/"metadata.json","w") as f: json.dump(meta,f,indent=2)
with open(MODEL_DIR/"metadata.json","w") as f: json.dump(meta,f,indent=2)
print("\n✅ Quality evaluation complete.")
