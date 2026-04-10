from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import SoilHealth, Farm, Farmer
from schemas import SoilHealthCreate, SoilHealthResponse, SoilHealthBase
from auth import get_current_farmer

router = APIRouter(prefix="/soil", tags=["Soil Health"])

@router.get("/history", response_model=List[SoilHealthResponse])
def get_soil_history(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    """Fetch soil health history across all farms for the logged-in farmer."""
    return (
        db.query(SoilHealth)
        .join(Farm)
        .filter(Farm.farmer_id == current_farmer.id)
        .order_by(SoilHealth.created_at.desc())
        .all()
    )


@router.post("/{farm_id}", response_model=SoilHealthResponse, status_code=status.HTTP_201_CREATED)
def add_soil_data(
    farm_id: uuid.UUID,
    payload: SoilHealthCreate,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    soil = SoilHealth(**payload.dict(), farm_id=farm_id)
    db.add(soil)
    db.commit()
    db.refresh(soil)
    return soil

@router.put("/{soil_id}", response_model=SoilHealthResponse)
def update_soil_data(
    soil_id: uuid.UUID,
    payload: SoilHealthBase,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    soil = (
        db.query(SoilHealth)
        .join(Farm)
        .filter(SoilHealth.id == soil_id, Farm.farmer_id == current_farmer.id)
        .first()
    )
    if not soil:
        raise HTTPException(status_code=404, detail="Soil record not found")

    for key, value in payload.dict(exclude_unset=True).items():
        setattr(soil, key, value)

    db.commit()
    db.refresh(soil)
    return soil

@router.get("/{farm_id}", response_model=List[SoilHealthResponse])
def get_soil_data(
    farm_id: uuid.UUID,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db)
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
        
    return db.query(SoilHealth).filter(SoilHealth.farm_id == farm_id).order_by(SoilHealth.created_at.desc()).all()
