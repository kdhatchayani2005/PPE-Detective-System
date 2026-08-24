"""
PPE Shield — FastAPI Application Entry Point
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.firebase_admin import get_firebase_app
from app.models.detection import HealthResponse
from app.routers.auth import router as auth_router
from app.routers.detection import router as detection_router
from app.services.yolo_service import yolo_service

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Lifespan (startup / shutdown)
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run initialization tasks on startup."""
    settings = get_settings()
    logger.info("Starting %s v%s …", settings.APP_NAME, settings.APP_VERSION)

    # Firebase Admin SDK
    try:
        get_firebase_app()
        logger.info("Firebase Admin SDK ready.")
    except Exception as exc:
        logger.warning("Firebase init warning: %s", exc)

    # YOLO model status
    if yolo_service.is_loaded:
        logger.info("YOLOv8 model loaded ✓")
    else:
        logger.warning(
            "YOLOv8 model NOT loaded — running in mock mode. "
            "Place weights at: %s",
            settings.YOLO_WEIGHTS_PATH,
        )

    yield  # app is running

    logger.info("Shutting down PPE Shield API.")


# ---------------------------------------------------------------------------
# App factory
# ---------------------------------------------------------------------------

def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "PPE Shield — AI Workplace Safety Monitoring System. "
            "Phase 1: Authentication + PPE Detection API."
        ),
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # ── CORS ────────────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Routers ─────────────────────────────────────────────────────────────
    app.include_router(auth_router)
    app.include_router(detection_router)

    # ── Health ──────────────────────────────────────────────────────────────
    @app.get(
        "/health",
        response_model=HealthResponse,
        tags=["System"],
        summary="API health check",
    )
    async def health():
        return HealthResponse(
            status="ok",
            model_loaded=yolo_service.is_loaded,
            model_path=yolo_service.weights_path,
            version=settings.APP_VERSION,
            message=(
                "YOLOv8 model loaded and ready."
                if yolo_service.is_loaded
                else "Running in mock mode — place YOLOv8 weights to enable inference."
            ),
        )

    @app.get("/", include_in_schema=False)
    async def root():
        return JSONResponse(
            {"message": "PPE Shield API is running. Visit /docs for documentation."}
        )

    return app


app = create_app()
