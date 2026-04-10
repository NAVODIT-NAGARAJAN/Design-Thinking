from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, Any
from datetime import datetime, date
from enum import Enum
import uuid


class LanguageEnum(str, Enum):
    en = "en"
    ta = "ta"
    hi = "hi"
    te = "te"


# ─── Auth Schemas ────────────────────────────────────────────────────────────

class FarmerRegister(BaseModel):
    full_name: str
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = None
    password: str
    preferred_language: LanguageEnum = LanguageEnum.en
    region: Optional[str] = None

    @classmethod

    def model_post_init(self, __context):
        if not self.email and not self.phone_number:
            raise ValueError("At least one of email or phone_number is required")


class FarmerLogin(BaseModel):
    identifier: str      # email OR phone_number
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    farmer_id: str
    full_name: str
    preferred_language: str


class RefreshTokenRequest(BaseModel):
    refresh_token: str


# ─── Profile Schemas ─────────────────────────────────────────────────────────

class FarmerProfile(BaseModel):
    id: uuid.UUID
    full_name: str
    email: Optional[str]
    phone_number: Optional[str]
    preferred_language: LanguageEnum
    region: Optional[str]
    profile_photo_url: Optional[str]
    is_active: bool
    created_at: datetime

    class Config:
        orm_mode = True


class FarmerProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    region: Optional[str] = None
    preferred_language: Optional[LanguageEnum] = None
    profile_photo_url: Optional[str] = None


# ─── Farm Schemas ────────────────────────────────────────────────────────────

class FarmBase(BaseModel):
    name: str
    location: Optional[str] = None
    area_acres: Optional[str] = None
    irrigation_type: Optional[str] = None
    soil_type: Optional[str] = None
    
class FarmCreate(FarmBase):
    pass
    
class FarmResponse(FarmBase):
    id: uuid.UUID
    farmer_id: uuid.UUID
    created_at: datetime

    class Config:
        orm_mode = True


# ─── Crop Schemas ────────────────────────────────────────────────────────────

class CropBase(BaseModel):
    name: str
    variety: Optional[str] = None
    planting_date: Optional[datetime | date] = None
    expected_harvest: Optional[datetime | date] = None
    harvest_date: Optional[datetime | date] = None
    fertilizer_usage: Optional[str] = None
    previous_yield: Optional[str] = None

class CropCreate(CropBase):
    pass

class CropResponse(CropBase):
    id: uuid.UUID
    farm_id: uuid.UUID
    created_at: datetime

    class Config:
        orm_mode = True


class CropAnalyticsSummary(BaseModel):
    crop_name: str
    record_count: int
    total_yield_recorded: Optional[str] = None
    avg_fertilizer_usage: Optional[str] = None


class CropAnalyticsResponse(BaseModel):
    by_crop: list
    total_records: int


# ─── Soil Health Schemas ─────────────────────────────────────────────────────

class SoilHealthBase(BaseModel):
    ph_level: Optional[str] = None
    nitrogen: Optional[str] = None
    phosphorus: Optional[str] = None
    potassium: Optional[str] = None
    organic_carbon: Optional[str] = None
    moisture: Optional[str] = None

class SoilHealthCreate(SoilHealthBase):
    pass

class SoilHealthResponse(SoilHealthBase):
    id: uuid.UUID
    farm_id: uuid.UUID
    created_at: datetime

    class Config:
        orm_mode = True


# ─── Prediction Schemas ──────────────────────────────────────────────────────

class PredictionBase(BaseModel):
    crop_name: str
    predicted_yield: str
    confidence_score: Optional[str] = None

class PredictionCreate(PredictionBase):
    pass

class PredictionResponse(PredictionBase):
    id: uuid.UUID
    farm_id: uuid.UUID
    created_at: datetime

    class Config:
        orm_mode = True


# ─── Recommendation Schemas ──────────────────────────────────────────────────

class RecommendationResponse(BaseModel):
    id: uuid.UUID
    farm_id: uuid.UUID
    type: str # irrigation, fertilization, pest
    content: str
    created_at: datetime

    class Config:
        orm_mode = True


# ─── Standalone Prediction API Schemas (/predict-yield) ──────────────────────

class PredictYieldRequest(BaseModel):
    crop_type: str
    soil_ph: float
    nitrogen: float
    phosphorus: float
    potassium: float
    rainfall: float
    temperature: float
    humidity: float


class PredictYieldData(BaseModel):
    predicted_yield: float
    unit: str = "t/ha"
    model: str = "baseline_rule_v1"
    model_ready: bool = True


class PredictYieldResponse(BaseModel):
    success: bool = True
    data: PredictYieldData
    meta: Dict[str, Any] = {}


# ─── Notification Schemas ────────────────────────────────────────────────────

class FCMTokenRegister(BaseModel):
    fcm_token: str


class NotificationResponse(BaseModel):
    id: uuid.UUID
    farmer_id: uuid.UUID
    type: str   # weather_alert | pest_warning | irrigation_reminder | fertilizer_suggestion
    title: str
    body: str
    is_read: bool
    sent_at: datetime

    class Config:
        orm_mode = True
