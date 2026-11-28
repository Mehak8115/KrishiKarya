from __future__ import annotations

import argparse
import ast
import collections
import io
import json
import random
import sys
import zipfile
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
from PIL import Image, ImageOps
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from torch.utils.data import DataLoader, Dataset


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "app"))
from ai_model_architecture import SmallImageClassifier

IMAGE_SIZE = 64


def collect_records(archive: Path, task: str):
    records = []
    with zipfile.ZipFile(archive) as zf:
        names = [name for name in zf.namelist() if not name.endswith("/")]

        if task == "disease":
            sample = next((name for name in names
                           if Path(name).suffix.lower() in {".jpg", ".jpeg", ".png"}), None)
            if sample is None:
                raise ValueError(f"No disease class folders found in {archive}")
            prefix = sample.split("/", 1)[0] + "/"
            for name in names:
                if not name.startswith(prefix) or Path(name).suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                relative = name[len(prefix):].split("/")
                if len(relative) < 2:
                    continue
                label = relative[0]
                records.append({"path": name, "label": label, "group": name})

        elif task == "ripeness":
            root = next((name.rstrip("/") for name in names if name.startswith("dataset_clean/") and
                         len(name.split("/")) >= 4 and name.split("/")[1] in {"train", "val", "test"}), None)
            if root is None:
                raise ValueError(f"No dataset_clean split folders found in {archive}")
            prefix = "dataset_clean/"
            for name in names:
                if not name.startswith(prefix) or Path(name).suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                parts = name.split("/")
                if len(parts) < 4 or parts[1] not in {"train", "val", "test"}:
                    continue
                records.append({"path": name, "label": parts[2], "split": parts[1], "group": name})

        elif task == "quality":
            yaml_name = next((n for n in names if n.lower().endswith("data.yaml")), None)
            if not yaml_name:
                raise ValueError(f"No YOLO data.yaml found in {archive}")
            config = zf.read(yaml_name).decode("utf-8")
            names_line = next((line.split(":", 1)[1].strip() for line in config.splitlines()
                               if line.strip().startswith("names:")), None)
            if not names_line:
                raise ValueError("Quality data.yaml has no class-name list")
            class_names = ast.literal_eval(names_line)
            for image_name in names:
                normalized = image_name.replace("\\", "/")
                if "/images/" not in normalized or Path(normalized).suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                label_name = normalized.replace("/images/", "/labels/")
                label_name = str(Path(label_name).with_suffix(".txt")).replace("\\", "/")
                try:
                    lines = zf.read(label_name).decode("utf-8").splitlines()
                except KeyError:
                    continue
                found = []
                for line in lines:
                    fields = line.split()
                    if fields:
                        class_id = int(fields[0])
                        if 0 <= class_id < len(class_names):
                            found.append(class_id)
                if not found:
                    continue
                label_id = collections.Counter(found).most_common(1)[0][0]
                basename = Path(normalized).name
                group = basename.split(".rf.", 1)[0]
                records.append({
                    "path": normalized,
                    "label": class_names[label_id],
                    "group": group,
                })
        else:
            raise ValueError(f"Unknown task: {task}")
    if not records:
        raise ValueError(f"No labelled images found for {task} in {archive}")
    return records


def split_records(records, task: str, seed: int):
    rng = random.Random(seed)
    if task == "ripeness" and all("split" in r for r in records):
        split_map = {"train": [], "val": [], "test": []}
        for record in records:
            split_map[record["split"]].append(record)
        if all(split_map.values()):
            return split_map

    split_map = {"train": [], "val": [], "test": []}
    groups_by_label = collections.defaultdict(lambda: collections.defaultdict(list))
    for record in records:
        groups_by_label[record["label"]][record["group"]].append(record)
    for label, grouped in groups_by_label.items():
        groups = list(grouped.values())
        rng.shuffle(groups)
        n = len(groups)
        n_test = max(1, round(n * 0.15)) if n >= 3 else 0
        n_val = max(1, round(n * 0.15)) if n - n_test >= 3 else 0
        if n_test + n_val >= n and n >= 3:
            n_test, n_val = 1, 1
        split_map["test"].extend(record for group in groups[:n_test] for record in group)
        split_map["val"].extend(record for group in groups[n_test:n_test + n_val] for record in group)
        split_map["train"].extend(record for group in groups[n_test + n_val:] for record in group)
    if not split_map["train"] or not split_map["val"] or not split_map["test"]:
        raise ValueError("Dataset is too small to produce non-empty train, validation and test splits")
    return split_map


def cap_training(split_map, maximum: int, seed: int):
    rng = random.Random(seed)
    selected = []
    by_label = collections.defaultdict(list)
    for record in split_map["train"]:
        by_label[record["label"]].append(record)
    for label_records in by_label.values():
        rng.shuffle(label_records)
        selected.extend(label_records[:maximum])
    split_map["train"] = selected
    return split_map


class ZipImages(Dataset):
    def __init__(self, archive: Path, records, class_to_index, augment=False):
        self.archive = archive
        self.records = records
        self.class_to_index = class_to_index
        self.augment = augment
        self.zf = zipfile.ZipFile(archive)

    def __len__(self):
        return len(self.records)

    def __getitem__(self, index):
        record = self.records[index]
        content = self.zf.read(record["path"])
        with Image.open(io.BytesIO(content)) as image:
            image = ImageOps.exif_transpose(image).convert("RGB")
            image = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.BILINEAR)
            array = np.asarray(image, dtype=np.float32) / 255.0
        tensor = torch.from_numpy(array).permute(2, 0, 1)
        if self.augment and random.random() < 0.5:
            tensor = torch.flip(tensor, dims=(2,))
        tensor = (tensor - 0.5) / 0.5
        return tensor, self.class_to_index[record["label"]]


def evaluate(model, loader, device, class_count):
    model.eval()
    targets, predictions = [], []
    with torch.no_grad():
        for images, labels in loader:
            logits = model(images.to(device))
            predictions.extend(logits.argmax(dim=1).cpu().tolist())
            targets.extend(labels.tolist())
    return {
        "accuracy": float(accuracy_score(targets, predictions)),
        "targets": targets,
        "predictions": predictions,
        "confusion_matrix": confusion_matrix(targets, predictions, labels=list(range(class_count))).tolist(),
    }


def save_confusion_plot(matrix, class_names, output: Path):
    size = max(8, min(18, len(class_names) * 0.18))
    fig, ax = plt.subplots(figsize=(size, size))
    ax.imshow(matrix, interpolation="nearest", cmap="Greens")
    ax.set(title="Test confusion matrix", xlabel="Predicted label", ylabel="True label")
    ax.set_xticks(range(len(class_names)))
    ax.set_yticks(range(len(class_names)))
    if len(class_names) <= 30:
        ax.set_xticklabels(class_names, rotation=90, fontsize=6)
        ax.set_yticklabels(class_names, fontsize=6)
    else:
        ax.set_xticklabels([])
        ax.set_yticklabels([])
    fig.tight_layout()
    fig.savefig(output, dpi=140)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description="Train a compact CNN from one labelled ZIP dataset.")
    parser.add_argument("--task", choices=("disease", "ripeness", "quality"), required=True)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=None)
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--max-per-class", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    if args.epochs < 1:
        raise ValueError("--epochs must be positive")
    if not args.archive.is_file():
        raise FileNotFoundError(args.archive)
    output = args.output or ROOT / "backend" / "app" / "ml_models" / args.task
    output.mkdir(parents=True, exist_ok=True)

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    torch.set_num_threads(max(1, min(4, torch.get_num_threads())))
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    all_records = collect_records(args.archive, args.task)
    splits = split_records(all_records, args.task, args.seed)
    if args.max_per_class > 0:
        splits = cap_training(splits, args.max_per_class, args.seed)
    class_names = sorted({record["label"] for record in all_records})
    class_to_index = {name: index for index, name in enumerate(class_names)}
    for key in splits:
        if any(record["label"] not in class_to_index for record in splits[key]):
            raise ValueError(f"Unexpected class in {key} split")

    batch_size = args.batch_size
    datasets = {
        key: ZipImages(args.archive, split_records_, class_to_index, augment=(key == "train"))
        for key, split_records_ in splits.items()
    }
    loaders = {
        key: DataLoader(dataset, batch_size=batch_size, shuffle=(key == "train"),
                        num_workers=0, pin_memory=(device.type == "cuda"))
        for key, dataset in datasets.items()
    }
    model = SmallImageClassifier(len(class_names)).to(device)
    label_counts = collections.Counter(class_to_index[record["label"]] for record in splits["train"])
    weights = torch.tensor(
        [len(splits["train"]) / max(1, len(class_names) * label_counts[i]) for i in range(len(class_names))],
        dtype=torch.float32, device=device,
    )
    loss_fn = torch.nn.CrossEntropyLoss(weight=weights)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
    epoch_metrics = []
    for epoch in range(args.epochs):
        model.train()
        train_correct = train_total = 0
        for images, labels in loaders["train"]:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad(set_to_none=True)
            logits = model(images)
            loss = loss_fn(logits, labels)
            loss.backward()
            optimizer.step()
            train_correct += int((logits.argmax(dim=1) == labels).sum().item())
            train_total += len(labels)
        val = evaluate(model, loaders["val"], device, len(class_names))
        current = {
            "epoch": epoch + 1,
            "train_accuracy": train_correct / max(1, train_total),
            "validation_accuracy": val["accuracy"],
        }
        epoch_metrics.append(current)
        print(json.dumps(current), flush=True)

    train_result = evaluate(model, loaders["train"], device, len(class_names))
    val_result = evaluate(model, loaders["val"], device, len(class_names))
    test_result = evaluate(model, loaders["test"], device, len(class_names))
    report = {
        "task": args.task,
        "dataset_zip": args.archive.name,
        "total_labelled_images": len(all_records),
        "classes": class_names,
        "class_distribution": dict(collections.Counter(record["label"] for record in all_records)),
        "split_counts": {key: len(value) for key, value in splits.items()},
        "architecture": "SmallImageClassifier (3 convolution blocks, 64x64 RGB)",
        "preprocessing": {"image_size": [IMAGE_SIZE, IMAGE_SIZE], "channels": "RGB", "normalization": "[-1, 1]", "augmentation": ["horizontal flip, train only"]},
        "training": {"epochs": args.epochs, "batch_size": batch_size, "optimizer": "Adam", "learning_rate": 0.001, "seed": args.seed, "device": str(device), "max_train_images_per_class": args.max_per_class},
        "epoch_metrics": epoch_metrics,
        "train_accuracy": train_result["accuracy"],
        "validation_accuracy": val_result["accuracy"],
        "test_accuracy": test_result["accuracy"],
        "test_classification_report": classification_report(
            test_result["targets"], test_result["predictions"],
            labels=list(range(len(class_names))), target_names=class_names,
            zero_division=0, output_dict=True,
        ),
        "test_confusion_matrix_labels": class_names,
        "test_confusion_matrix": test_result["confusion_matrix"],
        "limitations": [
            "Compact from-scratch CNN; metrics are specific to these supplied datasets.",
            "Training is capped per class when max_train_images_per_class is nonzero.",
            "Real-world field images may differ in lighting, background, camera and crop variety.",
            "Quality labels remain Good/Bad shelf-life categories, not validated A/B/C grades.",
        ] if args.task == "quality" else [
            "Compact from-scratch CNN; metrics are specific to these supplied datasets.",
            "Training is capped per class when max_train_images_per_class is nonzero.",
            "Real-world field images may differ in lighting, background, camera and crop variety.",
        ],
    }
    torch.save({
        "state_dict": model.cpu().state_dict(),
        "class_names": class_names,
        "image_size": IMAGE_SIZE,
        "architecture": "SmallImageClassifier",
    }, output / "model.pth")
    (output / "evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    matrix = np.asarray(test_result["confusion_matrix"], dtype=np.int64)
    np.savetxt(output / "test_confusion_matrix.csv", matrix, fmt="%d", delimiter=",")
    save_confusion_plot(matrix, class_names, output / "test_confusion_matrix.png")
    print(json.dumps({
        "task": args.task, "classes": len(class_names),
        "train_accuracy": report["train_accuracy"],
        "validation_accuracy": report["validation_accuracy"],
        "test_accuracy": report["test_accuracy"],
        "report": str(output / "evaluation.json"),
        "model": str(output / "model.pth"),
    }, indent=2), flush=True)


if __name__ == "__main__":
    main()
