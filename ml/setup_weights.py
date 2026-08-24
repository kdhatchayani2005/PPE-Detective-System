"""
PPE Shield — YOLOv8 Model Weights Setup Utility

This script prepares the YOLO model weights for PPE Shield.
Options:
  1. Quick Baseline: Download standard YOLOv8 nano (`yolov8n.pt`) and save as `ml/weights/ppe_yolov8n.pt`.
     This enables immediate live object detection in backend without waiting for dataset training.
  2. Dataset Setup & Training: Provides guidance and helpers for downloading Roboflow PPE dataset
     and fine-tuning with train.py.
"""

import argparse
import sys
from pathlib import Path

WEIGHTS_DIR = Path(__file__).parent / "weights"
TARGET_WEIGHTS = WEIGHTS_DIR / "ppe_yolov8n.pt"


def setup_baseline_weights():
    """Download standard YOLOv8n weights and place them at ml/weights/ppe_yolov8n.pt."""
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[INFO] Ensuring weights directory exists at: {WEIGHTS_DIR}")
    try:
        from ultralytics import YOLO
    except ImportError:
        print("[ERROR] 'ultralytics' package is not installed.")
        print("        Install it using: pip install ultralytics")
        sys.exit(1)

    print("[INFO] Initializing base YOLOv8 nano model (yolov8n.pt)...")
    model = YOLO("yolov8n.pt")

    # Save weights file to target path
    import shutil
    base_pt = Path("yolov8n.pt")
    if base_pt.exists():
        shutil.copy(base_pt, TARGET_WEIGHTS)
        print(f"[SUCCESS] Baseline YOLOv8 weights created at: {TARGET_WEIGHTS}")
    else:
        print("[INFO] Model initialized. Exporting/saving to weights folder...")
        model.save(str(TARGET_WEIGHTS))
        print(f"[SUCCESS] Saved to: {TARGET_WEIGHTS}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Setup YOLOv8 weights for PPE Shield")
    parser.add_argument(
        "--baseline",
        action="store_true",
        help="Download standard YOLOv8 base model to enable immediate backend inference",
    )
    args = parser.parse_args()

    if args.baseline or len(sys.argv) == 1:
        setup_baseline_weights()
