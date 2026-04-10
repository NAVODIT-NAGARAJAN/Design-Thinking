from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from auth import get_current_farmer
from models import Farmer
from schemas import PredictYieldRequest, PredictYieldResponse, PredictYieldData
from ml.yield_api_predictor import YieldFeatures, baseline_predict_yield


router = APIRouter(tags=["Prediction API"])


def _validate_ranges(p: PredictYieldRequest):
    if not (0.0 <= p.humidity <= 100.0):
        raise HTTPException(status_code=422, detail="humidity must be between 0 and 100")
    if not (0.0 <= p.rainfall <= 2000.0):
        raise HTTPException(status_code=422, detail="rainfall must be between 0 and 2000 (mm)")
    if not (-10.0 <= p.temperature <= 60.0):
        raise HTTPException(status_code=422, detail="temperature must be between -10 and 60 (°C)")
    if not (0.0 <= p.soil_ph <= 14.0):
        raise HTTPException(status_code=422, detail="soil_ph must be between 0 and 14")


@router.post("/predict-yield", response_model=PredictYieldResponse)
def predict_yield_api(
    payload: PredictYieldRequest,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    # Keep endpoint stable for future ML model integration.
    _validate_ranges(payload)

    x = YieldFeatures(
        crop_type=payload.crop_type,
        soil_ph=payload.soil_ph,
        nitrogen=payload.nitrogen,
        phosphorus=payload.phosphorus,
        potassium=payload.potassium,
        rainfall=payload.rainfall,
        temperature=payload.temperature,
        humidity=payload.humidity,
    )

    y = baseline_predict_yield(x)

    return PredictYieldResponse(
        success=True,
        data=PredictYieldData(predicted_yield=y),
        meta={
            "notes": "Baseline rule predictor. Replaceable with ML model later.",
        },
    )

