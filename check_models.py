import torch, json
from pathlib import Path

MODEL_ROOT = Path(r'c:\Users\BIT\Desktop\kk_new\krishi-karya-website_claude\backend\app\ml_models')

for task in ['ripeness', 'quality', 'disease']:
    p = MODEL_ROOT / task / 'model.pth'
    if p.exists():
        ck = torch.load(str(p), map_location='cpu', weights_only=True)
        cn = ck['class_names']
        print(f"\n=== {task.upper()} MODEL ===")
        print(f"  Classes  : {len(cn)}")
        print(f"  Names    : {cn}")
        print(f"  File size: {p.stat().st_size/1024/1024:.2f} MB")
    else:
        print(f"\n=== {task.upper()} MODEL === NOT FOUND at {p}")

# also check demand
dp = MODEL_ROOT / 'demand_forecasting' / 'model.joblib'
print(f"\n=== DEMAND FORECASTING ===")
print(f"  model.joblib exists: {dp.exists()} ({dp.stat().st_size/1024:.1f} KB)" if dp.exists() else "  NOT FOUND")
