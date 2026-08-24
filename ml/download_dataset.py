"""
PPE Shield — Roboflow Dataset Downloader
Downloads a PPE detection dataset from Roboflow Universe in YOLOv8 format.

Usage:
    pip install roboflow
    python download_dataset.py --api-key YOUR_KEY

After download, your ml/data/ folder will be ready for train.py.
"""

import argparse
import sys
from pathlib import Path


def download(api_key: str, workspace: str, project: str, version: int):
    try:
        from roboflow import Roboflow
    except ImportError:
        print("[ERROR] roboflow package not installed. Run: pip install roboflow")
        sys.exit(1)

    print(f"[INFO] Connecting to Roboflow workspace '{workspace}' …")
    rf = Roboflow(api_key=api_key)

    proj = rf.workspace(workspace).project(project)
    dataset = proj.version(version).download(
        "yolov8",
        location=str(Path(__file__).parent / "data"),
        overwrite=True,
    )
    print(f"[OK] Dataset downloaded to: {dataset.location}")
    print("[INFO] Now run: python train.py")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Download PPE dataset from Roboflow")
    parser.add_argument(
        "--api-key",
        required=True,
        help="Your Roboflow API key (roboflow.com → account → API key)",
    )
    parser.add_argument(
        "--workspace",
        default="roboflow-universe-projects",
        help="Roboflow workspace slug",
    )
    parser.add_argument(
        "--project",
        default="construction-site-safety",
        help="Roboflow project slug",
    )
    parser.add_argument(
        "--version",
        type=int,
        default=1,
        help="Dataset version number",
    )
    args = parser.parse_args()
    download(args.api_key, args.workspace, args.project, args.version)

# ─── Alternative: manual Roboflow download ────────────────────────────────────
#
# 1. Go to https://universe.roboflow.com
# 2. Search: "PPE detection YOLOv8" or "construction safety helmet"
# 3. Click a dataset → Download → YOLOv8 format → "show download code"
# 4. Paste the generated snippet here and run it.
#
# Recommended datasets (search these on universe.roboflow.com):
#   - "Hard Hat Workers"
#   - "PPE Detection v2"
#   - "Construction Site Safety"
#
# After download, copy/rename the class names in data/data.yaml to match:
#   helmet, gloves, boots, jacket, goggles, person
# ─────────────────────────────────────────────────────────────────────────────
