"""
PPE Shield — YOLOv8 Fine-Tuning Script
Trains YOLOv8-nano on the PPE dataset downloaded by download_dataset.py.

Usage:
    python train.py [--epochs 50] [--batch 16] [--model yolov8n.pt]

Output:
    runs/ppe_shield_v1/weights/best.pt   ← copy this to ../ml/weights/ppe_yolov8n.pt
"""

import argparse
import shutil
from pathlib import Path


def train(model_name: str, epochs: int, batch: int, img_size: int, name: str):
    try:
        from ultralytics import YOLO
    except ImportError:
        print("[ERROR] ultralytics not installed. Run: pip install ultralytics")
        raise

    dataset_yaml = Path(__file__).parent / "dataset.yaml"
    if not dataset_yaml.exists():
        print(f"[ERROR] dataset.yaml not found at {dataset_yaml}")
        print("        Download dataset first: python download_dataset.py --api-key YOUR_KEY")
        raise FileNotFoundError(dataset_yaml)

    print(f"[INFO] Loading base model: {model_name}")
    model = YOLO(model_name)

    print(f"[INFO] Starting training — epochs={epochs}, batch={batch}, imgsz={img_size}")
    results = model.train(
        data=str(dataset_yaml),
        epochs=epochs,
        imgsz=img_size,
        batch=batch,
        name=name,
        project="runs",
        patience=10,          # early stopping
        save=True,
        save_period=10,
        val=True,
        verbose=True,
        # Augmentation
        degrees=10.0,
        flipud=0.0,
        fliplr=0.5,
        mosaic=1.0,
        mixup=0.1,
    )

    # Copy best weights to standard location
    best = Path("runs") / name / "weights" / "best.pt"
    out  = Path(__file__).parent / "weights" / "ppe_yolov8n.pt"
    out.parent.mkdir(exist_ok=True)

    if best.exists():
        shutil.copy(best, out)
        print(f"[OK] Best weights saved to: {out}")
        print(f"[INFO] mAP@0.5 : {results.results_dict.get('metrics/mAP50(B)', 'N/A'):.4f}")
        print(f"[INFO] mAP@0.5:0.95: {results.results_dict.get('metrics/mAP50-95(B)', 'N/A'):.4f}")
    else:
        print(f"[WARN] best.pt not found at {best}. Check training output in runs/{name}/")

    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fine-tune YOLOv8 on PPE dataset")
    parser.add_argument("--model",   default="yolov8n.pt",          help="Base YOLO model")
    parser.add_argument("--epochs",  type=int, default=50,           help="Training epochs")
    parser.add_argument("--batch",   type=int, default=16,           help="Batch size")
    parser.add_argument("--imgsz",   type=int, default=640,          help="Image size")
    parser.add_argument("--name",    default="ppe_shield_v1",        help="Run name")
    args = parser.parse_args()

    train(args.model, args.epochs, args.batch, args.imgsz, args.name)

# ─── Quick start: Use a pre-trained PPE model (skip training) ─────────────────
#
# Option A — Roboflow hosted model inference (no local training needed):
#   from roboflow import Roboflow
#   rf = Roboflow(api_key="YOUR_KEY")
#   project = rf.workspace("workspace").project("ppe-project")
#   model = project.version(1).model
#   result = model.predict("test.jpg").json()
#
# Option B — Download a community pre-trained .pt from Roboflow Universe
#   and place it directly at: ml/weights/ppe_yolov8n.pt
# ─────────────────────────────────────────────────────────────────────────────
