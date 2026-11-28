import sys; print("Python:", sys.version)
try:
    import torch; print("torch:", torch.__version__, "cuda:", torch.cuda.is_available())
except Exception as e: print("torch: MISSING -", e)
try:
    import sklearn; print("sklearn:", sklearn.__version__)
except Exception as e: print("sklearn: MISSING -", e)
try:
    import pandas; print("pandas:", pandas.__version__)
except Exception as e: print("pandas: MISSING -", e)
try:
    import numpy; print("numpy:", numpy.__version__)
except Exception as e: print("numpy: MISSING -", e)
try:
    import matplotlib; print("matplotlib:", matplotlib.__version__)
except Exception as e: print("matplotlib: MISSING -", e)
try:
    import PIL; print("Pillow:", PIL.__version__)
except Exception as e: print("Pillow: MISSING -", e)
try:
    import joblib; print("joblib:", joblib.__version__)
except Exception as e: print("joblib: MISSING -", e)
