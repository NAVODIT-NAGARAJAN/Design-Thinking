# Placeholder model-ready predictor for POST /predict-yield.
# Replace `baseline_predict_yield` with an ML model later without changing the API.

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class YieldFeatures:
    crop_type: str
    soil_ph: float
    nitrogen: float
    phosphorus: float
    potassium: float
    rainfall: float
    temperature: float
    humidity: float


def baseline_predict_yield(x: YieldFeatures) -> float:
    """
    Deterministic, simple baseline that returns a plausible yield number (t/ha).
    This is intentionally basic so it can be swapped for an ML model later.
    """
    crop = (x.crop_type or "").strip().lower()

    # Very rough crop baselines (t/ha)
    base = 3.0
    if "rice" in crop or "paddy" in crop:
        base = 4.2
    elif "wheat" in crop:
        base = 3.5
    elif "maize" in crop or "corn" in crop:
        base = 5.0
    elif "cotton" in crop:
        base = 2.0
    elif "sugarcane" in crop:
        base = 70.0

    # Soil pH: best around 6.5; penalty when far away
    ph_penalty = max(0.0, abs(x.soil_ph - 6.5) - 0.5) * 0.15

    # Nutrient balance: gentle boost for higher NPK (scaled)
    nutrient_boost = min(1.2, 0.9 + (x.nitrogen + x.phosphorus + x.potassium) / 600.0)

    # Weather factors
    # rainfall in mm: mild penalty for extremes
    rain_penalty = 0.0
    if x.rainfall < 20:
        rain_penalty = 0.10
    elif x.rainfall > 300:
        rain_penalty = 0.08

    # temperature in °C: ideal ~26 for many crops
    temp_penalty = max(0.0, abs(x.temperature - 26.0) - 6.0) * 0.01

    # humidity in %: ideal ~60, mild penalty outside
    hum_penalty = max(0.0, abs(x.humidity - 60.0) - 20.0) * 0.003

    y = base * nutrient_boost
    y *= (1.0 - ph_penalty)
    y *= (1.0 - rain_penalty)
    y *= (1.0 - temp_penalty)
    y *= (1.0 - hum_penalty)

    return max(0.1, float(round(y, 3)))

