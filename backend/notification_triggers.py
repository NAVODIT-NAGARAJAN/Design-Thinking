"""
notification_triggers.py — Rule-based engine that derives notifications from
weather and soil readings for a given farm.

Rules:
    Weather alerts:       temperature > 38°C, temperature < 10°C, rainfall > 50 mm
    Pest warnings:        humidity > 80%
    Irrigation reminders: rainfall < 2 mm (very low precipitation)
    Fertilizer tips:      nitrogen < 20, phosphorus < 15, or potassium < 15
"""

from dataclasses import dataclass
from typing import Optional


@dataclass
class NotificationTrigger:
    type: str    # one of: weather_alert | pest_warning | irrigation_reminder | fertilizer_suggestion
    title: str
    body: str


def evaluate_triggers(
    *,
    temperature_c: Optional[float] = None,
    rainfall_mm: Optional[float] = None,
    humidity_pct: Optional[float] = None,
    nitrogen: Optional[float] = None,
    phosphorus: Optional[float] = None,
    potassium: Optional[float] = None,
) -> list[NotificationTrigger]:
    """
    Evaluate weather and soil conditions against threshold rules.
    Returns a (possibly empty) list of NotificationTrigger objects.
    """
    results: list[NotificationTrigger] = []

    # ── Weather alerts ────────────────────────────────────────────────────────
    if temperature_c is not None:
        if temperature_c > 38:
            results.append(NotificationTrigger(
                type="weather_alert",
                title="🌡️ Extreme Heat Warning",
                body=(
                    f"Temperature is very high ({temperature_c:.1f}°C). "
                    "Increase irrigation frequency and provide shade for sensitive crops."
                ),
            ))
        elif temperature_c < 10:
            results.append(NotificationTrigger(
                type="weather_alert",
                title="❄️ Cold Wave Alert",
                body=(
                    f"Temperature has dropped to {temperature_c:.1f}°C. "
                    "Protect frost-sensitive crops with covers or mulch."
                ),
            ))

    if rainfall_mm is not None and rainfall_mm > 50:
        results.append(NotificationTrigger(
            type="weather_alert",
            title="🌧️ Heavy Rainfall Alert",
            body=(
                f"Heavy rain detected ({rainfall_mm:.1f} mm). "
                "Ensure field drainage is clear to prevent waterlogging and root rot."
            ),
        ))

    # ── Pest warnings ─────────────────────────────────────────────────────────
    if humidity_pct is not None and humidity_pct > 80:
        results.append(NotificationTrigger(
            type="pest_warning",
            title="🐛 Pest Outbreak Risk",
            body=(
                f"Humidity is very high ({humidity_pct:.0f}%). "
                "High moisture creates ideal conditions for fungal diseases and aphids. "
                "Consider preventive pesticide application."
            ),
        ))

    # ── Irrigation reminders ──────────────────────────────────────────────────
    if rainfall_mm is not None and rainfall_mm < 2:
        results.append(NotificationTrigger(
            type="irrigation_reminder",
            title="💧 Irrigation Reminder",
            body=(
                f"Very low rainfall ({rainfall_mm:.1f} mm). "
                "Your crops may need irrigation today to maintain soil moisture."
            ),
        ))

    # ── Fertilizer suggestions ────────────────────────────────────────────────
    deficiencies = []
    if nitrogen is not None and nitrogen < 20:
        deficiencies.append(f"Nitrogen ({nitrogen:.1f})")
    if phosphorus is not None and phosphorus < 15:
        deficiencies.append(f"Phosphorus ({phosphorus:.1f})")
    if potassium is not None and potassium < 15:
        deficiencies.append(f"Potassium ({potassium:.1f})")

    if deficiencies:
        results.append(NotificationTrigger(
            type="fertilizer_suggestion",
            title="🌿 Fertilizer Recommendation",
            body=(
                f"Low soil nutrients detected: {', '.join(deficiencies)}. "
                "Apply a balanced NPK fertilizer to support healthy crop growth."
            ),
        ))

    return results
