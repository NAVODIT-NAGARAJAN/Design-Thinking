import uuid
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import Recommendation, Farm, Crop, Farmer, SoilHealth, WeatherRecord
from schemas import RecommendationResponse
from auth import get_current_farmer
from ml.recommender import generate_recommendations, RecommendationContext
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])

def _latest_weather(db: Session, location: str, kind: str):
    if not location:
        return None
    rec = (
        db.query(WeatherRecord)
        .filter(WeatherRecord.location == location, WeatherRecord.kind == kind)
        .order_by(WeatherRecord.created_at.desc())
        .first()
    )
    if not rec:
        return None
    try:
        return json.loads(rec.data)
    except Exception:
        return None


@router.get("/{farm_id}", response_model=List[RecommendationResponse])
def get_recommendations(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    crop = db.query(Crop).filter(Crop.farm_id == farm_id).order_by(Crop.created_at.desc()).first()
    crop_name = crop.name if crop else "Unknown"

    soil = (
        db.query(SoilHealth)
        .filter(SoilHealth.farm_id == farm_id)
        .order_by(SoilHealth.created_at.desc())
        .first()
    )

    location = farm.location or ""
    current_w = _latest_weather(db, location, "current")
    forecast_w = _latest_weather(db, location, "forecast")
    forecast_rain_3d = None
    try:
        if forecast_w and isinstance(forecast_w.get("days"), list):
            forecast_rain_3d = sum([(d.get("rainfall_mm") or 0) for d in forecast_w["days"][:3]])
    except Exception:
        forecast_rain_3d = None

    ctx = RecommendationContext(
        crop_name=crop_name,
        soil_ph=(float(soil.ph_level) if soil and soil.ph_level and str(soil.ph_level).strip().replace(".", "", 1).isdigit() else None),
        nitrogen=(soil.nitrogen if soil else None),
        phosphorus=(soil.phosphorus if soil else None),
        potassium=(soil.potassium if soil else None),
        organic_carbon=(float(soil.organic_carbon) if soil and soil.organic_carbon and str(soil.organic_carbon).strip().replace(".", "", 1).isdigit() else None),
        humidity_pct=(current_w.get("humidity_pct") if current_w else None),
        temperature_c=(current_w.get("temperature_c") if current_w else None),
        rainfall_mm=(current_w.get("rainfall_mm") if current_w else None),
        forecast_rain_next_3d_mm=forecast_rain_3d,
    )

    raw_recs = generate_recommendations(ctx)
    
    # Store or retrieve existing today's recommendations (simplified: just generate and return new for mock)
    recs_out = []
    for r in raw_recs:
        rec = Recommendation(
            farm_id=farm.id,
            type=r["type"],
            content=r["content"]
        )
        db.add(rec)
        recs_out.append(rec)
        
    db.commit()
    
    res = []
    for rec in recs_out:
        db.refresh(rec)
        pd = RecommendationResponse.from_orm(rec)
        pd.type = translate_text(pd.type, target_lang)
        pd.content = translate_text(pd.content, target_lang)
        res.append(pd)
        
    return res
