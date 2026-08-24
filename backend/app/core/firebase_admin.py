"""
PPE Shield — Firebase Admin SDK Initializer
Call `get_firebase_app()` to obtain the initialized app singleton.
"""

import logging
from pathlib import Path

import firebase_admin
from firebase_admin import credentials

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_firebase_app: firebase_admin.App | None = None


def get_firebase_app() -> firebase_admin.App:
    """
    Initialize Firebase Admin SDK once and return the singleton app.
    Safe to call multiple times — subsequent calls are no-ops.
    """
    global _firebase_app

    if _firebase_app is not None:
        return _firebase_app

    settings = get_settings()
    sa_path = Path(settings.FIREBASE_SERVICE_ACCOUNT_PATH)

    if not sa_path.exists():
        logger.warning(
            "Firebase service account file not found at '%s'. "
            "Auth verification will be unavailable. "
            "Create the file or set FIREBASE_SERVICE_ACCOUNT_PATH in .env.",
            sa_path,
        )
        # Initialize with no credentials — app still starts but auth routes fail
        try:
            _firebase_app = firebase_admin.get_app()
        except ValueError:
            _firebase_app = firebase_admin.initialize_app()
        return _firebase_app

    cred = credentials.Certificate(str(sa_path))
    options: dict = {}

    if settings.FIREBASE_STORAGE_BUCKET:
        options["storageBucket"] = settings.FIREBASE_STORAGE_BUCKET
    if settings.FIREBASE_DATABASE_URL:
        options["databaseURL"] = settings.FIREBASE_DATABASE_URL

    try:
        _firebase_app = firebase_admin.get_app()
    except ValueError:
        _firebase_app = firebase_admin.initialize_app(cred, options)
        logger.info("Firebase Admin SDK initialized successfully.")

    return _firebase_app
