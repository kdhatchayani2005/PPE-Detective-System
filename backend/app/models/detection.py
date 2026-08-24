"""
PPE Shield — Detection Data Models
Pydantic v2 schemas for all detection-related request/response payloads.
"""

from __future__ import annotations

from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Enumerations
# ---------------------------------------------------------------------------

class PPEClass(str, Enum):
    HELMET  = "helmet"
    GLOVES  = "gloves"
    BOOTS   = "boots"
    JACKET  = "jacket"
    GOGGLES = "goggles"
    PERSON  = "person"


class RiskLevel(str, Enum):
    LOW    = "low"
    MEDIUM = "medium"
    HIGH   = "high"


# ---------------------------------------------------------------------------
# Detection primitives
# ---------------------------------------------------------------------------

class BoundingBox(BaseModel):
    """Single detected object with its location and class."""

    x1: float = Field(..., description="Left edge (pixels)")
    y1: float = Field(..., description="Top edge (pixels)")
    x2: float = Field(..., description="Right edge (pixels)")
    y2: float = Field(..., description="Bottom edge (pixels)")
    confidence: float = Field(..., ge=0.0, le=1.0)
    class_id: int
    class_name: str = Field(..., description="One of the PPEClass values")

    @property
    def width(self) -> float:
        return self.x2 - self.x1

    @property
    def height(self) -> float:
        return self.y2 - self.y1

    @property
    def area(self) -> float:
        return self.width * self.height


# ---------------------------------------------------------------------------
# Frame-level result
# ---------------------------------------------------------------------------

class DetectionResult(BaseModel):
    """
    Full inference result for a single frame.
    Returned by POST /api/detect/frame.
    """

    frame_id: str       = Field(..., description="UUID for this frame")
    timestamp: str      = Field(..., description="ISO-8601 UTC timestamp")
    detections: List[BoundingBox]
    inference_ms: float = Field(..., description="YOLOv8 inference time in ms")
    person_count: int   = Field(0, description="Number of 'person' boxes detected")
    ppe_counts: Dict[str, int] = Field(
        default_factory=dict,
        description="Count of each PPE class detected",
    )
    frame_width:  int = 0
    frame_height: int = 0

    # Optional base64-encoded annotated JPEG returned to the frontend
    annotated_image_b64: Optional[str] = Field(
        None,
        description="Base64-encoded annotated JPEG (omit if not requested)",
    )


# ---------------------------------------------------------------------------
# API request / response wrappers
# ---------------------------------------------------------------------------

class HealthResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    status: str
    model_loaded: bool
    model_path: str
    version: str
    message: str


class AuthVerifyRequest(BaseModel):
    id_token: str = Field(..., description="Firebase ID token from the client")


class AuthVerifyResponse(BaseModel):
    uid: str
    email: Optional[str]
    role: str = "viewer"          # "supervisor" | "viewer"
    display_name: Optional[str]
