"""
Tests for Detection API (/api/detect/frame).
"""

import io
import cv2
import numpy as np
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_detect_frame_with_valid_image():
    # Create a synthetic 640x480 RGB image frame
    img = np.zeros((480, 640, 3), dtype=np.uint8)
    # Draw a rectangle to simulate an object
    cv2.rectangle(img, (100, 100), (300, 400), (0, 255, 0), -1)
    
    is_success, buffer = cv2.imencode(".jpg", img)
    assert is_success, "Failed to encode synthetic test image"
    
    img_bytes = io.BytesIO(buffer.tobytes())

    response = client.post(
        "/api/detect/frame?return_annotated=true",
        files={"file": ("test.jpg", img_bytes, "image/jpeg")}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert "frame_id" in data
    assert "detections" in data
    assert "inference_ms" in data
    assert "person_count" in data
    assert "ppe_counts" in data
    assert data["frame_width"] == 640
    assert data["frame_height"] == 480


def test_detect_frame_unsupported_media():
    response = client.post(
        "/api/detect/frame",
        files={"file": ("test.txt", b"not an image", "text/plain")}
    )
    assert response.status_code == 415
