from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class RecommendationContext:
    crop_name: str
    soil_ph: Optional[float] = None
    nitrogen: Optional[str] = None
    phosphorus: Optional[str] = None
    potassium: Optional[str] = None
    organic_carbon: Optional[float] = None
    humidity_pct: Optional[float] = None
    temperature_c: Optional[float] = None
    rainfall_mm: Optional[float] = None
    forecast_rain_next_3d_mm: Optional[float] = None


def _parse_float(v: Any) -> Optional[float]:
    try:
        if v is None:
            return None
        if isinstance(v, (int, float)):
            return float(v)
        s = str(v).strip()
        if not s:
            return None
        return float(s)
    except Exception:
        return None


def _is_low(value: Optional[str]) -> Optional[bool]:
    if value is None:
        return None
    s = str(value).strip().lower()
    if not s:
        return None
    if s in {"low", "l"}:
        return True
    if s in {"high", "h"}:
        return False
    if s in {"med", "medium", "m"}:
        return False
    # numeric heuristic (very rough)
    n = _parse_float(s)
    if n is None:
        return None
    return n < 50


def generate_recommendations(ctx: RecommendationContext) -> List[Dict[str, str]]:
    """
    Rule-based recommendation engine.
    Returns a list of {type, content}.
    """
    crop = (ctx.crop_name or "Unknown").strip()
    crop_l = crop.lower()
    recs: List[Dict[str, str]] = []

    # ── Irrigation scheduling ────────────────────────────────────────────────
    rain_soon = ctx.forecast_rain_next_3d_mm
    rain_now = ctx.rainfall_mm
    if rain_soon is not None and rain_soon < 10:
        recs.append({
            "type": "irrigation",
            "content": f"Low rain expected in next 3 days (~{rain_soon:.1f} mm). Plan an irrigation cycle to avoid moisture stress."
        })
    elif rain_now is not None and rain_now < 1:
        recs.append({
            "type": "irrigation",
            "content": "No recent rainfall detected. Monitor soil moisture and irrigate during early morning/evening to reduce evaporation."
        })
    else:
        recs.append({
            "type": "irrigation",
            "content": "Maintain consistent soil moisture during critical growth stages. Adjust irrigation based on upcoming rainfall."
        })

    if "rice" in crop_l or "paddy" in crop_l:
        recs.append({
            "type": "irrigation",
            "content": "For rice: consider alternate wetting and drying (AWD) to save water while maintaining yield."
        })

    # ── Fertilizer suggestions ──────────────────────────────────────────────
    ph = ctx.soil_ph
    if ph is not None and ph < 5.5:
        recs.append({
            "type": "fertilizer",
            "content": f"Soil pH is acidic (pH {ph:.1f}). Consider liming and split fertilizer application to improve nutrient uptake."
        })
    elif ph is not None and ph > 8.0:
        recs.append({
            "type": "fertilizer",
            "content": f"Soil pH is alkaline (pH {ph:.1f}). Consider gypsum/organic amendments and avoid over-applying phosphorus."
        })

    n_low = _is_low(ctx.nitrogen)
    p_low = _is_low(ctx.phosphorus)
    k_low = _is_low(ctx.potassium)
    if n_low or p_low or k_low:
        missing = []
        if n_low:
            missing.append("Nitrogen")
        if p_low:
            missing.append("Phosphorus")
        if k_low:
            missing.append("Potassium")
        recs.append({
            "type": "fertilizer",
            "content": f"Low nutrient levels detected ({', '.join(missing)}). Use soil-test-based NPK recommendations and apply in split doses."
        })
    else:
        recs.append({
            "type": "fertilizer",
            "content": "Use balanced fertilization based on your latest soil test. Prefer split application to reduce losses."
        })

    if ctx.organic_carbon is not None and ctx.organic_carbon < 0.5:
        recs.append({
            "type": "fertilizer",
            "content": f"Organic carbon is low ({ctx.organic_carbon:.2f}). Add compost/green manure to improve soil structure and nutrient holding capacity."
        })

    # ── Pest risk alerts ────────────────────────────────────────────────────
    if ctx.humidity_pct is not None and ctx.temperature_c is not None:
        if ctx.humidity_pct >= 80 and 20 <= ctx.temperature_c <= 35:
            recs.append({
                "type": "pest",
                "content": "High humidity and warm temperatures increase fungal disease risk. Inspect leaves and avoid overhead irrigation late in the day."
            })

    # ── Crop health monitoring ──────────────────────────────────────────────
    recs.append({
        "type": "crop_health",
        "content": "Monitor crop health weekly: check for discoloration, pest presence, and signs of nutrient deficiency. Record observations for trend tracking."
    })

    # Keep output reasonably sized
    return recs[:8]
