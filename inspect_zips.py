"""Dataset inspection script - run with: python inspect_zips.py"""
import zipfile
import collections
import os

ZIPS = [
    "Disease.zip",
    "ripeness.zip",
    "archive (5).zip",
    "archive (6).zip",
    "fruits-360-original-size.zip",
    "fruits-360_dataset.zip",
]

IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

def inspect(zname):
    path = os.path.join(r"c:\Users\BIT\Desktop\kk_new", zname)
    if not os.path.exists(path):
        print(f"  NOT FOUND: {path}")
        return
    size_mb = os.path.getsize(path) / 1024 / 1024
    print(f"\n{'='*60}")
    print(f"ZIP: {zname}  ({size_mb:.1f} MB)")
    print(f"{'='*60}")
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        img_names = [n for n in names if os.path.splitext(n)[1].lower() in IMG_EXT]
        print(f"Total entries: {len(names)}")
        print(f"Image files:   {len(img_names)}")
        # Show top-level directories
        top_dirs = collections.Counter()
        for n in names:
            parts = n.split("/")
            if len(parts) >= 2:
                top_dirs[parts[0]] += 1
        print(f"Top-level dirs ({len(top_dirs)}):")
        for d, cnt in top_dirs.most_common(10):
            print(f"  {d}/  ({cnt} entries)")
        # Show first 25 paths
        print("First 25 entries:")
        for n in names[:25]:
            print(f"  {n}")
        # Class analysis: count images per 2nd-level folder
        level2 = collections.Counter()
        for n in img_names:
            parts = n.replace("\\","/").split("/")
            if len(parts) >= 3:
                level2[parts[1]] += 1
            elif len(parts) == 2:
                level2[parts[0]] += 1
        if level2:
            print(f"\nLevel-2 label distribution ({len(level2)} labels):")
            for lbl, cnt in sorted(level2.items()):
                print(f"  {lbl}: {cnt} images")

for z in ZIPS:
    try:
        inspect(z)
    except Exception as e:
        print(f"ERROR inspecting {z}: {e}")
