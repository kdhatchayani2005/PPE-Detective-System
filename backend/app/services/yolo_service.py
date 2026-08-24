"""
PPE Shield — YOLOv8 Inference Service
Wraps Ultralytics YOLO with annotation helpers and dynamic class mapping.
Falls back to a mock detector when weights are not present (for development).
"""

from __future__ import annotations

import base64
import logging
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# PPE Class Registry
# ---------------------------------------------------------------------------

PPE_CLASS_MAP: dict[int, str] = {
    0: "helmet",
    1: "gloves",
    2: "boots",
    3: "jacket",
    4: "goggles",
    5: "person",
}

# BGR color per class for annotation
CLASS_COLORS: dict[str, tuple[int, int, int]] = {
    "helmet":  (0,   255, 80),    # lime green
    "gloves":  (255, 160, 0),     # orange
    "boots":   (0,   160, 255),   # sky blue
    "jacket":  (0,   230, 230),   # cyan
    "goggles": (200, 0,   255),   # violet
    "person":  (200, 200, 200),   # light grey
}

PPE_CLASSES = ["helmet", "gloves", "boots", "jacket", "goggles"]


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class YOLOService:
    """Thread-safe YOLOv8 inference wrapper with dynamic class resolution."""

    def __init__(self) -> None:
        self._model = None
        self._model_loaded = False
        self._settings = get_settings()
        self._load_model()

    # ── Initialization ──────────────────────────────────────────────────────

    def _load_model(self) -> None:
        weights = Path(self._settings.YOLO_WEIGHTS_PATH)
        if not weights.exists():
            root_dir = Path(__file__).resolve().parent.parent.parent.parent
            candidate = root_dir / "ml" / "weights" / "ppe_yolov8n.pt"
            if candidate.exists():
                weights = candidate

        if not weights.exists():
            logger.warning(
                "YOLOv8 weights not found at '%s'. "
                "Running in MOCK mode — detections will be placeholder data. "
                "Download weights: see ml/download_dataset.py",
                weights,
            )
            self._model_loaded = False
            return

        try:
            import torch
            _original_load = torch.load
            def _custom_load(*args, **kwargs):
                kwargs.pop("weights_only", None)
                return _original_load(*args, weights_only=False, **kwargs)

            try:
                torch.load = _custom_load
                from ultralytics import YOLO  # lazy import — only when weights exist
                self._model = YOLO(str(weights))
                self._model_loaded = True
                logger.info("YOLOv8 model loaded from '%s'.", weights)
            finally:
                torch.load = _original_load
        except Exception as exc:
            logger.error("Failed to load YOLOv8 model: %s", exc)
            self._model_loaded = False

    # ── Public API ───────────────────────────────────────────────────────────

    @property
    def is_loaded(self) -> bool:
        return self._model_loaded

    @property
    def weights_path(self) -> str:
        return self._settings.YOLO_WEIGHTS_PATH

    def _map_class_name(self, cls_id: int) -> str:
        """Dynamically map model class name or ID to standard PPE Shield class names."""
        if self._model and hasattr(self._model, "names") and self._model.names:
            raw = str(self._model.names.get(cls_id, "")).lower()
            if "person" in raw or "human" in raw:
                return "person"
            elif "helmet" in raw or "hardhat" in raw:
                return "helmet"
            elif "vest" in raw or "jacket" in raw or "coat" in raw:
                return "jacket"
            elif "glove" in raw:
                return "gloves"
            elif "boot" in raw or "shoe" in raw:
                return "boots"
            elif "goggle" in raw or "glasses" in raw:
                return "goggles"

        return PPE_CLASS_MAP.get(cls_id, "unknown")

    def _analyze_person_ppe(
        self, frame: np.ndarray, x1: float, y1: float, x2: float, y2: float
    ) -> list[dict]:
        """
        Analyze upper body region of detected person for safety gear (Helmet, High-Vis Vest/Jacket).
        """
        fh, fw = frame.shape[:2]
        ix1, iy1, ix2, iy2 = max(0, int(x1)), max(0, int(y1)), min(fw, int(x2)), min(fh, int(y2))
        pw, ph = ix2 - ix1, iy2 - iy1

        if pw < 30 or ph < 40:
            return []

        person_crop = frame[iy1:iy2, ix1:ix2]
        ppe_found = []

        # 1. Head Region Analysis (top 25% of person box)
        head_h = max(10, int(ph * 0.25))
        head_crop = person_crop[:head_h, :]
        if head_crop.size > 0:
            hsv_head = cv2.cvtColor(head_crop, cv2.COLOR_BGR2HSV)
            # Hardhat color ranges: Yellow, Orange, White, Bright Red, Blue
            yellow_mask = cv2.inRange(hsv_head, (15, 100, 120), (35, 255, 255))
            orange_mask = cv2.inRange(hsv_head, (5, 110, 120), (18, 255, 255))
            white_mask  = cv2.inRange(hsv_head, (0, 0, 200), (180, 45, 255))
            red_mask1   = cv2.inRange(hsv_head, (0, 120, 120), (8, 255, 255))
            red_mask2   = cv2.inRange(hsv_head, (170, 120, 120), (180, 255, 255))

            combined_helmet_mask = yellow_mask | orange_mask | white_mask | red_mask1 | red_mask2
            helmet_ratio = np.count_nonzero(combined_helmet_mask) / float(head_crop.shape[0] * head_crop.shape[1])

            if helmet_ratio > 0.08:
                ppe_found.append({
                    "x1": round(ix1, 1),
                    "y1": round(iy1, 1),
                    "x2": round(ix2, 1),
                    "y2": round(iy1 + head_h, 1),
                    "confidence": round(min(0.98, 0.70 + helmet_ratio * 0.5), 4),
                    "class_id": 0,
                    "class_name": "helmet",
                })

        # 2. Torso Region Analysis (middle 45% of person box for Safety Vest / Jacket)
        torso_y1 = int(ph * 0.20)
        torso_y2 = int(ph * 0.65)
        torso_crop = person_crop[torso_y1:torso_y2, :]
        if torso_crop.size > 0:
            hsv_torso = cv2.cvtColor(torso_crop, cv2.COLOR_BGR2HSV)
            # High-Vis Vest Colors: Safety Orange & Bright Lime/Yellow
            orange_vest = cv2.inRange(hsv_torso, (4, 110, 110), (22, 255, 255))
            lime_vest   = cv2.inRange(hsv_torso, (22, 100, 100), (45, 255, 255))

            combined_vest_mask = orange_vest | lime_vest
            vest_ratio = np.count_nonzero(combined_vest_mask) / float(torso_crop.shape[0] * torso_crop.shape[1])

            if vest_ratio > 0.07:
                ppe_found.append({
                    "x1": round(ix1, 1),
                    "y1": round(iy1 + torso_y1, 1),
                    "x2": round(ix2, 1),
                    "y2": round(iy1 + torso_y2, 1),
                    "confidence": round(min(0.99, 0.75 + vest_ratio * 0.5), 4),
                    "class_id": 3,
                    "class_name": "jacket",
                })

        return ppe_found

    def predict(self, frame: np.ndarray) -> dict:
        """
        Run inference on a single BGR frame (numpy array).
        Returns a DetectionResult-compatible dict.
        """
        if not self._model_loaded:
            return self._mock_prediction(frame)

        t0 = time.perf_counter()

        results = self._model(
            frame,
            conf=self._settings.YOLO_CONF_THRESHOLD,
            iou=self._settings.YOLO_IOU_THRESHOLD,
            imgsz=self._settings.YOLO_IMG_SIZE,
            verbose=False,
        )[0]

        inference_ms = (time.perf_counter() - t0) * 1000

        detections = []
        ppe_counts: dict[str, int] = {c: 0 for c in PPE_CLASSES}
        person_count = 0

        # Check if the underlying model is standard COCO (0 = person)
        is_coco = False
        if self._model and hasattr(self._model, "names") and self._model.names:
            if self._model.names.get(0, "").lower() == "person":
                is_coco = True

        for box in results.boxes:
            cls_id = int(box.cls[0])
            conf   = float(box.conf[0])
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            if is_coco:
                raw_name = str(self._model.names.get(cls_id, "")).lower()
                if raw_name == "person":
                    person_count += 1
                    detections.append({
                        "x1": round(x1, 1),
                        "y1": round(y1, 1),
                        "x2": round(x2, 1),
                        "y2": round(y2, 1),
                        "confidence": round(conf, 4),
                        "class_id": 5,
                        "class_name": "person",
                    })

                    # Perform secondary safety gear analysis on detected person
                    gear_dets = self._analyze_person_ppe(frame, x1, y1, x2, y2)
                    for g in gear_dets:
                        detections.append(g)
                        cname = g["class_name"]
                        if cname in ppe_counts:
                            ppe_counts[cname] += 1
            else:
                cls_name = self._map_class_name(cls_id)
                detections.append({
                    "x1": round(x1, 1),
                    "y1": round(y1, 1),
                    "x2": round(x2, 1),
                    "y2": round(y2, 1),
                    "confidence": round(conf, 4),
                    "class_id":   cls_id,
                    "class_name": cls_name,
                })

                if cls_name == "person":
                    person_count += 1
                elif cls_name in ppe_counts:
                    ppe_counts[cls_name] += 1

        h, w = frame.shape[:2]

        return {
            "frame_id":     str(uuid.uuid4()),
            "timestamp":    datetime.now(timezone.utc).isoformat(),
            "detections":   detections,
            "inference_ms": round(inference_ms, 2),
            "person_count": person_count,
            "ppe_counts":   ppe_counts,
            "frame_width":  w,
            "frame_height": h,
        }

    def annotate(self, frame: np.ndarray) -> np.ndarray:
        """Return a copy of frame with bounding boxes drawn."""
        result = self.predict(frame)
        annotated = frame.copy()

        for det in result["detections"]:
            cls  = det["class_name"]
            conf = det["confidence"]
            color = CLASS_COLORS.get(cls, (255, 255, 255))

            pt1 = (int(det["x1"]), int(det["y1"]))
            pt2 = (int(det["x2"]), int(det["y2"]))

            # Box
            cv2.rectangle(annotated, pt1, pt2, color, 2)

            # Label background
            label = f"{cls}  {conf:.0%}"
            (lw, lh), baseline = cv2.getTextSize(
                label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2
            )
            cv2.rectangle(
                annotated,
                (pt1[0], max(0, pt1[1] - lh - baseline - 4)),
                (pt1[0] + lw + 4, pt1[1]),
                color,
                -1,
            )
            cv2.putText(
                annotated,
                label,
                (pt1[0] + 2, max(lh + 2, pt1[1] - baseline - 2)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 0, 0),
                2,
            )

        return annotated

    def predict_and_encode(
        self, frame: np.ndarray, return_annotated: bool = True
    ) -> dict:
        """predict() + optionally encode annotated frame to base64 JPEG."""
        result = self.predict(frame)

        if return_annotated:
            annotated = self.annotate(frame)
            _, buf = cv2.imencode(
                ".jpg",
                annotated,
                [cv2.IMWRITE_JPEG_QUALITY, self._settings.STREAM_JPEG_QUALITY],
            )
            result["annotated_image_b64"] = base64.b64encode(buf.tobytes()).decode()

        return result

    # ── MJPEG stream ─────────────────────────────────────────────────────────

    def stream_from_camera(self, camera_index: Optional[int] = None):
        """
        Generator yielding MJPEG frames from the system camera.
        Used by the /stream endpoint when the backend has camera access.
        """
        idx = camera_index if camera_index is not None else self._settings.STREAM_CAMERA_INDEX
        cap = cv2.VideoCapture(idx)

        if not cap.isOpened():
            logger.error("Cannot open camera index %s", idx)
            return

        try:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break

                annotated = self.annotate(frame)
                _, buf = cv2.imencode(
                    ".jpg",
                    annotated,
                    [cv2.IMWRITE_JPEG_QUALITY, self._settings.STREAM_JPEG_QUALITY],
                )
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n\r\n"
                    + buf.tobytes()
                    + b"\r\n"
                )
        finally:
            cap.release()

    # ── Mock (no weights) ────────────────────────────────────────────────────

    @staticmethod
    def _mock_prediction(frame: np.ndarray) -> dict:
        """Return placeholder detections when weights are unavailable."""
        h, w = frame.shape[:2]
        return {
            "frame_id":     str(uuid.uuid4()),
            "timestamp":    datetime.now(timezone.utc).isoformat(),
            "inference_ms": 0.0,
            "person_count": 0,
            "ppe_counts":   {c: 0 for c in PPE_CLASSES},
            "frame_width":  w,
            "frame_height": h,
            "detections":   [],
            "_mock": True,
        }


# Singleton instance — imported by routers
yolo_service = YOLOService()
