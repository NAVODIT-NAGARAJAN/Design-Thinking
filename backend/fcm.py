"""
fcm.py — Firebase Cloud Messaging helper (Firebase Admin SDK).

Setup:
    1. Go to Firebase Console → Project Settings → Service Accounts → Generate new private key
    2. Save the downloaded JSON as serviceAccountKey.json (outside the repo)
    3. Set FIREBASE_SERVICE_ACCOUNT_JSON=/path/to/serviceAccountKey.json in .env

If FIREBASE_SERVICE_ACCOUNT_JSON is not set, push notifications are silently skipped
(in-app notifications still work via the database).
"""

import os
import logging

logger = logging.getLogger(__name__)

_firebase_app = None
_fcm_available = False


def _init_firebase():
    """Initialise Firebase Admin SDK once on first call."""
    global _firebase_app, _fcm_available
    if _firebase_app is not None or _fcm_available:
        return

    service_account_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "")
    if not service_account_path or not os.path.isfile(service_account_path):
        logger.warning(
            "FIREBASE_SERVICE_ACCOUNT_JSON is not set or file not found. "
            "Push notifications are disabled."
        )
        return

    try:
        import firebase_admin
        from firebase_admin import credentials

        cred = credentials.Certificate(service_account_path)
        _firebase_app = firebase_admin.initialize_app(cred)
        _fcm_available = True
        logger.info("Firebase Admin SDK initialised successfully.")
    except Exception as exc:
        logger.error("Failed to initialise Firebase Admin SDK: %s", exc)


def send_push(token: str | None, title: str, body: str) -> bool:
    """
    Send a FCM push notification to a single device token.

    Returns True if the message was sent, False if skipped or failed.
    """
    _init_firebase()

    if not _fcm_available:
        logger.debug("FCM not available — skipping push for title=%r", title)
        return False

    if not token:
        logger.debug("No FCM token for farmer — skipping push.")
        return False

    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            token=token,
        )
        response = messaging.send(message)
        logger.info("FCM push sent: %s | message_id=%s", title, response)
        return True
    except Exception as exc:
        logger.error("FCM send failed: %s", exc)
        return False
