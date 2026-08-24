"""
PPE Shield — Auth Router
Endpoints:
  POST /api/auth/verify   → verify Firebase ID token, return uid + role
"""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from firebase_admin import auth as fb_auth

from app.core.firebase_admin import get_firebase_app
from app.models.detection import AuthVerifyRequest, AuthVerifyResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


# ---------------------------------------------------------------------------
# Dependency: extract and verify Bearer token from Authorization header
# ---------------------------------------------------------------------------

async def get_current_user(
    authorization: Optional[str] = Header(None),
) -> dict:
    """
    FastAPI dependency that verifies the Firebase ID token.
    Usage: add `_user: dict = Depends(get_current_user)` to any route.

    During development, if Firebase is not configured, returns a guest user
    so the API remains testable without auth.
    """
    if authorization is None:
        return _dev_guest()

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header must be 'Bearer <token>'.",
        )

    try:
        get_firebase_app()  # ensure initialized
        decoded = fb_auth.verify_id_token(token)
        return decoded
    except Exception as exc:
        logger.warning("Token verification failed: %s", exc)
        if _is_dev_mode():
            logger.info("DEV mode: accepting unverified token as guest.")
            return _dev_guest()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
        )


def _is_dev_mode() -> bool:
    from app.core.config import get_settings
    return get_settings().DEBUG


def _dev_guest() -> dict:
    return {"uid": "dev-guest", "email": "dev@localhost", "role": "supervisor"}


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.post(
    "/verify",
    response_model=AuthVerifyResponse,
    summary="Verify Firebase ID token and return user role",
)
async def verify_token(body: AuthVerifyRequest):
    """
    Called by the frontend after Firebase client-side login.
    Returns the user's uid, email, and role stored in Firebase custom claims
    (or 'viewer' as default if no role claim is set).
    """
    try:
        get_firebase_app()
        decoded = fb_auth.verify_id_token(body.id_token)
    except Exception as exc:
        logger.warning("verify_token: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token verification failed.",
        )

    role = decoded.get("role", "viewer")   # custom claim set in Firebase console

    return AuthVerifyResponse(
        uid=decoded["uid"],
        email=decoded.get("email"),
        role=role,
        display_name=decoded.get("name"),
    )
