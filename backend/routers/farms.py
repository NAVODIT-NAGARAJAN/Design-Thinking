from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Farm, Farmer
from schemas import FarmCreate, FarmResponse, FarmBase
from auth import get_current_farmer
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/farms", tags=["Farms"])

@router.post("", response_model=FarmResponse, status_code=status.HTTP_201_CREATED)
def create_farm(
    payload: FarmCreate,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = Farm(**payload.dict(), farmer_id=current_farmer.id)
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return farm

@router.get("", response_model=List[FarmResponse])
def get_farms(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    farms = db.query(Farm).filter(Farm.farmer_id == current_farmer.id).all()
    for farm in farms:
        farm.name = translate_text(farm.name, target_lang)
        farm.location = translate_text(farm.location, target_lang)
        farm.irrigation_type = translate_text(farm.irrigation_type, target_lang)
        farm.soil_type = translate_text(farm.soil_type, target_lang)
    return farms

@router.get("/{farm_id}", response_model=FarmResponse)
def get_farm(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    farm.name = translate_text(farm.name, target_lang)
    farm.location = translate_text(farm.location, target_lang)
    farm.irrigation_type = translate_text(farm.irrigation_type, target_lang)
    farm.soil_type = translate_text(farm.soil_type, target_lang)
    return farm

@router.put("/{farm_id}", response_model=FarmResponse)
def update_farm(
    farm_id: uuid.UUID,
    payload: FarmBase,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    
    for key, value in payload.dict(exclude_unset=True).items():
        setattr(farm, key, value)
        
    db.commit()
    db.refresh(farm)
    return farm

@router.delete("/{farm_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_farm(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    db.delete(farm)
    db.commit()
    return None
