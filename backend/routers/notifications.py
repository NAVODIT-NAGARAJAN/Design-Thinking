"""
routers/notifications.py — Farmer notification inbox + FCM push endpoints.

Endpoints:
    POST   /notifications/register-token        Save FCM device token for the current farmer
    GET    /notifications/                      List all notifications for the current farmer
    PUT    /notifications/{id}/read             Mark a notification as read
    DELETE /notifications/{id}                  Delete a notification
    POST   /notifications/trigger/{farm_id}     Evaluate rules + store + send push for one farm
"""

import json
import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import get_current_farmer
from database import get_db
from fcm import send_push
from models import Farm, Farmer, Notification, SoilHealth, WeatherRecord
from notification_triggers import evaluate_triggers
from schemas import FCMTokenRegister, NotificationResponse
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/notifications", tags=["Notifications"])


# ─── FCM token registration ───────────────────────────────────────────────────

@router.post("/register-token", summary="Register FCM device token")
def register_fcm_token(
    payload: FCMTokenRegister,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Save the Firebase Cloud Messaging registration token for push delivery."""
    current_farmer.fcm_token = payload.fcm_token
    db.commit()
    return {"status": "ok", "message": "FCM token registered successfully."}


# ─── Notification inbox ───────────────────────────────────────────────────────

@router.get("/", response_model=List[NotificationResponse], summary="List my notifications")
def list_notifications(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    """Return all notifications for the logged-in farmer, newest first."""
    notifs = (
        db.query(Notification)
        .filter(Notification.farmer_id == current_farmer.id)
        .order_by(Notification.sent_at.desc())
        .all()
    )
    res = []
    for n in notifs:
        nd = NotificationResponse.from_orm(n)
        nd.title = translate_text(nd.title, target_lang)
        nd.body = translate_text(nd.body, target_lang)
        res.append(nd)
    return res


@router.put("/{notification_id}/read", summary="Mark notification as read")
def mark_notification_read(
    notification_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.farmer_id == current_farmer.id,
        )
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"status": "ok"}


@router.delete("/{notification_id}", summary="Delete a notification")
def delete_notification(
    notification_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.farmer_id == current_farmer.id,
        )
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    db.delete(notif)
    db.commit()
    return {"status": "ok"}


# ─── Trigger notifications for a farm ────────────────────────────────────────

def _parse_float(value) -> float | None:
    """Safely coerce a string/number to float."""
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


@router.post(
    "/trigger/{farm_id}",
    response_model=List[NotificationResponse],
    summary="Trigger rule-based notifications for a farm",
)
def trigger_notifications(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """
    Evaluate weather and soil conditions for the farm against rule thresholds.
    Creates in-app notifications and sends FCM push if a token is registered.
    """
    farm = (
        db.query(Farm)
        .filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id)
        .first()
    )
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found.")

    # ── Pull latest weather record ────────────────────────────────────────────
    weather_data: dict = {}
    if farm.location:
        weather_rec = (
            db.query(WeatherRecord)
            .filter(WeatherRecord.location == farm.location, WeatherRecord.kind == "current")
            .order_by(WeatherRecord.created_at.desc())
            .first()
        )
        if weather_rec:
            try:
                weather_data = json.loads(weather_rec.data)
            except Exception:
                weather_data = {}

    # ── Pull latest soil record ───────────────────────────────────────────────
    soil = (
        db.query(SoilHealth)
        .filter(SoilHealth.farm_id == farm_id)
        .order_by(SoilHealth.created_at.desc())
        .first()
    )

    # ── Evaluate rules ────────────────────────────────────────────────────────
    triggers = evaluate_triggers(
        temperature_c=_parse_float(weather_data.get("temperature_c")),
        rainfall_mm=_parse_float(weather_data.get("rainfall_mm")),
        humidity_pct=_parse_float(weather_data.get("humidity_pct")),
        nitrogen=_parse_float(soil.nitrogen if soil else None),
        phosphorus=_parse_float(soil.phosphorus if soil else None),
        potassium=_parse_float(soil.potassium if soil else None),
    )

    if not triggers:
        return []

    # ── Create DB records + send push ─────────────────────────────────────────
    created: list[Notification] = []
    for t in triggers:
        notif = Notification(
            farmer_id=current_farmer.id,
            type=t.type,
            title=t.title,
            body=t.body,
        )
        db.add(notif)
        created.append(notif)

        # Send FCM push (silently skipped if token or config missing)
        send_push(token=current_farmer.fcm_token, title=t.title, body=t.body)

    db.commit()
    for n in created:
        db.refresh(n)

    return created
