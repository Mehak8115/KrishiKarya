"""Inspect quality dataset class names from data.yaml"""
import zipfile, ast, os, collections

path = r"c:\Users\BIT\Desktop\kk_new\archive (5).zip"
with zipfile.ZipFile(path) as z:
    names = z.namelist()
    yaml_name = next((n for n in names if n.lower().endswith("data.yaml")), None)
    print("YAML:", yaml_name)
    if yaml_name:
        content = z.read(yaml_name).decode("utf-8")
        print("YAML content:\n", content)
    # count labels
    label_counts = collections.Counter()
    for n in names:
        if "/labels/" in n and n.endswith(".txt"):
            try:
                txt = z.read(n).decode("utf-8")
                for line in txt.splitlines():
                    fields = line.split()
                    if fields:
                        label_counts[int(fields[0])] += 1
            except:
                pass
    print("\nLabel ID counts:", dict(label_counts))
    # Also check ripeness zip labels
print("\n--- Ripeness class labels ---")
path2 = r"c:\Users\BIT\Desktop\kk_new\ripeness.zip"
with zipfile.ZipFile(path2) as z:
    names = z.namelist()
    img_names = [n for n in names if n.endswith((".jpg",".jpeg",".png"))]
    classes = set()
    for n in img_names:
        parts = n.split("/")
        if len(parts) >= 4:
            classes.add(parts[2])
    print("All ripeness classes:", sorted(classes))
    counts = collections.Counter()
    for n in img_names:
        parts = n.split("/")
        if len(parts) >= 4:
            counts[parts[2]] += 1
    print("Per class:")
    for cls, cnt in sorted(counts.items()):
        print(f"  {cls}: {cnt}")
