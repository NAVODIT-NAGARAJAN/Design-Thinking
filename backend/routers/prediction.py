import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import Prediction, Farm, Farmer
from schemas import PredictionCreate, PredictionResponse
from auth import get_current_farmer
from ml.predictor import predict_yield
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/predict", tags=["Prediction"])

@router.get("/history", response_model=List[PredictionResponse])
def get_prediction_history(
    limit: int = 20,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    limit = max(1, min(limit, 100))
    preds = (
        db.query(Prediction)
        .join(Farm)
        .filter(Farm.farmer_id == current_farmer.id)
        .order_by(Prediction.created_at.desc())
        .limit(limit)
        .all()
    )
    res = []
    for p in preds:
        pd = PredictionResponse.from_orm(p)
        pd.crop_name = translate_text(pd.crop_name, target_lang)
        res.append(pd)
    return res


@router.get("/latest", response_model=Optional[PredictionResponse])
def get_latest_prediction(
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    p = (
        db.query(Prediction)
        .join(Farm)
        .filter(Farm.farmer_id == current_farmer.id)
        .order_by(Prediction.created_at.desc())
        .first()
    )
    if not p:
        return None
    pd = PredictionResponse.from_orm(p)
    pd.crop_name = translate_text(pd.crop_name, target_lang)
    return pd


@router.post("", response_model=PredictionResponse, status_code=status.HTTP_201_CREATED)
def create_prediction(
    payload: PredictionCreate,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    # Get farm details to pass area_acres and soil_type to predictor
    farm = db.query(Farm).filter(Farm.farmer_id == current_farmer.id).first()
    if not farm:
        raise HTTPException(status_code=400, detail="Please add a farm before predicting yield.")
        
    area = float(farm.area_acres) if farm.area_acres and farm.area_acres.replace(".", "").isdigit() else 1.0
    
    predicted_yield, confidence = predict_yield(
        crop_name=payload.crop_name,
        location=farm.location or "Unknown",
        area_acres=area,
        soil_type=farm.soil_type
    )
    
    prediction = Prediction(
        farm_id=farm.id,
        crop_name=payload.crop_name,
        predicted_yield=predicted_yield,
        confidence_score=confidence,
    )
    db.add(prediction)
    db.commit()
    db.refresh(prediction)
    
    pd = PredictionResponse.from_orm(prediction)
    pd.crop_name = translate_text(pd.crop_name, target_lang)
    return pd
