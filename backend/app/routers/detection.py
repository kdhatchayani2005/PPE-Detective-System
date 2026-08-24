"""
PPE Shield — Detection Router
Endpoints:
  POST /api/detect/frame   → single image inference
  GET  /api/detect/stream  → MJPEG stream (server-side camera)
"""

from __future__ import annotations

import logging

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse

from app.core.config import get_settings
from app.models.detection import DetectionResult
from app.services.yolo_service import yolo_service
from app.routers.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/detect", tags=["Detection"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp"}
MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _decode_upload(data: bytes, content_type: str) -> np.ndarray:
    """Convert raw bytes from an uploaded image into a BGR numpy array."""
    arr = np.frombuffer(data, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not decode the uploaded image. "
                   "Supported formats: JPEG, PNG, WEBP, BMP.",
        )
    return frame


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.post(
    "/frame",
    response_model=DetectionResult,
    summary="Run PPE detection on an uploaded image frame",
    responses={
        200: {"description": "Detections with optional annotated image (base64)"},
        415: {"description": "Unsupported media type"},
        422: {"description": "Cannot decode image"},
    },
)
async def detect_frame(
    file: UploadFile = File(..., description="Image file (JPEG / PNG / WEBP / BMP)"),
    return_annotated: bool = True,
    _user: dict = Depends(get_current_user),
):
    """
    Upload an image frame and receive YOLOv8 PPE detections as JSON.
    Set `return_annotated=false` to skip the base64 annotated image
    (reduces response size, useful for high-frequency polling).
    """
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported content type '{file.content_type}'. "
                   f"Allowed: {', '.join(ALLOWED_IMAGE_TYPES)}",
        )

    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {MAX_UPLOAD_BYTES // (1024*1024)} MB.",
        )

    settings = get_settings()
    frame = _decode_upload(raw, file.content_type)

    result = yolo_service.predict_and_encode(
        frame,
        return_annotated=return_annotated and settings.RETURN_ANNOTATED_IMAGE,
    )

    return DetectionResult(**result)


@router.get(
    "/stream",
    summary="MJPEG annotated video stream (requires server-side camera)",
    responses={
        200: {"content": {"multipart/x-mixed-replace": {}}, "description": "MJPEG stream"},
        503: {"description": "Camera unavailable"},
    },
)
async def stream_video(
    camera_index: int = 0,
    _user: dict = Depends(get_current_user),
):
    """
    Returns a live MJPEG stream from the server's connected camera.
    Useful for IP cameras or when running the backend on the same machine
    as the camera.

    For browser-webcam scenarios, use the frontend's capture-and-POST approach
    via /api/detect/frame instead.
    """
    return StreamingResponse(
        yolo_service.stream_from_camera(camera_index=camera_index),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )
