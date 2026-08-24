"""
PPE Shield — Application Settings
Reads from environment variables / .env file via pydantic-settings.
"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ── Application ─────────────────────────────────────────────────────────
    APP_NAME:    str = "PPE Shield API"
    APP_VERSION: str = "1.0.0"
    DEBUG:       bool = False

    # ── CORS ─────────────────────────────────────────────────────────────────
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000"]

    # ── Firebase ─────────────────────────────────────────────────────────────
    FIREBASE_SERVICE_ACCOUNT_PATH: str = "./firebase-service-account.json"
    FIREBASE_STORAGE_BUCKET:       str = "ppe-shield.appspot.com"
    FIREBASE_DATABASE_URL:         str = "https://ppe-shield-default-rtdb.firebaseio.com"

    # ── YOLOv8 ───────────────────────────────────────────────────────────────
    YOLO_WEIGHTS_PATH: str = "../ml/weights/ppe_yolov8n.pt"
    YOLO_CONF_THRESHOLD: float = 0.40     # minimum confidence to keep a detection
    YOLO_IOU_THRESHOLD:  float = 0.45     # NMS IoU threshold
    YOLO_IMG_SIZE:       int   = 640

    # Return base64 annotated image in response? (adds latency)
    RETURN_ANNOTATED_IMAGE: bool = True

    # ── Streaming ─────────────────────────────────────────────────────────────
    STREAM_CAMERA_INDEX: int = 0           # system camera index for MJPEG stream
    STREAM_FPS:          int = 10          # MJPEG stream target FPS
    STREAM_JPEG_QUALITY: int = 80

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    """Cached singleton — call this everywhere instead of constructing Settings()."""
    return Settings()
