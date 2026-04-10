from typing import List
import uuid
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Crop, Farm, Farmer
from schemas import CropCreate, CropResponse, CropBase, CropAnalyticsResponse
from auth import get_current_farmer
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/crops", tags=["Crops"])

def _to_datetime(v):
    if v is None:
        return None
    if isinstance(v, datetime):
        return v
    if isinstance(v, date):
        # Accept date-only input from frontend date picker and normalize to midnight.
        return datetime.combine(v, datetime.min.time())
    return v


@router.get("/history", response_model=List[CropResponse])
def get_crop_history(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang)
):
    """Fetch all crop records for the logged-in farmer across all farms."""
    crops = (
        db.query(Crop)
        .join(Farm)
        .filter(Farm.farmer_id == current_farmer.id)
        .order_by(Crop.created_at.desc())
        .all()
    )
    res = []
    for c in crops:
        cd = CropResponse.from_orm(c)
        cd.name = translate_text(cd.name, target_lang)
        res.append(cd)
    return res


@router.get("/analytics")
def get_crop_analytics(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang)
):
    """View analytics of past yields: summaries by crop type."""
    crops = (
        db.query(Crop)
        .join(Farm)
        .filter(Farm.farmer_id == current_farmer.id)
        .all()
    )
    by_crop = {}
    for c in crops:
        name = translate_text(c.name or "Unknown", target_lang)
        if name not in by_crop:
            by_crop[name] = {"crop_name": name, "record_count": 0, "yields": [], "fertilizer_usage": []}
        by_crop[name]["record_count"] += 1
        if c.previous_yield:
            by_crop[name]["yields"].append(c.previous_yield)
        if c.fertilizer_usage:
            by_crop[name]["fertilizer_usage"].append(c.fertilizer_usage)
    by_crop_list = [
        {
            "crop_name": v["crop_name"],
            "record_count": v["record_count"],
            "total_yield_recorded": None,
            "avg_fertilizer_usage": None
        }
        for v in by_crop.values()
    ]
    return {"by_crop": by_crop_list, "total_records": len(crops)}


@router.post("/{farm_id}", response_model=CropResponse, status_code=status.HTTP_201_CREATED)
def create_crop(
    farm_id: uuid.UUID,
    payload: CropCreate,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    payload_data = payload.dict()
    payload_data["planting_date"] = _to_datetime(payload_data.get("planting_date"))
    payload_data["expected_harvest"] = _to_datetime(payload_data.get("expected_harvest"))
    payload_data["harvest_date"] = _to_datetime(payload_data.get("harvest_date"))
    crop = Crop(**payload_data, farm_id=farm_id)
    db.add(crop)
    db.commit()
    db.refresh(crop)
    return crop

@router.get("/{farm_id}", response_model=List[CropResponse])
def get_crops(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    return db.query(Crop).filter(Crop.farm_id == farm_id).all()

@router.put("/{crop_id}", response_model=CropResponse)
def update_crop(
    crop_id: uuid.UUID,
    payload: CropBase,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    crop = db.query(Crop).join(Farm).filter(Crop.id == crop_id, Farm.farmer_id == current_farmer.id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found")
    
    update_data = payload.dict(exclude_unset=True)
    if "planting_date" in update_data:
        update_data["planting_date"] = _to_datetime(update_data.get("planting_date"))
    if "expected_harvest" in update_data:
        update_data["expected_harvest"] = _to_datetime(update_data.get("expected_harvest"))
    if "harvest_date" in update_data:
        update_data["harvest_date"] = _to_datetime(update_data.get("harvest_date"))

    for key, value in update_data.items():
        setattr(crop, key, value)
        
    db.commit()
    db.refresh(crop)
    return crop

@router.delete("/{crop_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_crop(
    crop_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    crop = db.query(Crop).join(Farm).filter(Crop.id == crop_id, Farm.farmer_id == current_farmer.id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found")
        
    db.delete(crop)
    db.commit()
    return None
