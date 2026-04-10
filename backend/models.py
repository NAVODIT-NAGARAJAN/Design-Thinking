import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, ForeignKey, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from database import Base
import enum


class LanguageEnum(str, enum.Enum):
    en = "en"
    ta = "ta"
    hi = "hi"
    te = "te"


class Farmer(Base):
    __tablename__ = "farmers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, nullable=True, index=True)
    phone_number = Column(String(15), unique=True, nullable=True, index=True)
    password_hash = Column(Text, nullable=False)
    preferred_language = Column(SAEnum(LanguageEnum), default=LanguageEnum.en, nullable=False)
    region = Column(String(100), nullable=True)
    profile_photo_url = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    fcm_token = Column(Text, nullable=True)  # Firebase Cloud Messaging device token
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    auth_tokens = relationship("AuthToken", back_populates="farmer", cascade="all, delete-orphan")
    farms = relationship("Farm", back_populates="farmer", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="farmer", cascade="all, delete-orphan")


class AuthToken(Base):
    __tablename__ = "auth_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    farmer_id = Column(UUID(as_uuid=True), ForeignKey("farmers.id", ondelete="CASCADE"), nullable=False)
    refresh_token = Column(Text, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    farmer = relationship("Farmer", back_populates="auth_tokens")


class Farm(Base):
    __tablename__ = "farms"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farmer_id = Column(UUID(as_uuid=True), ForeignKey("farmers.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(120), nullable=False)
    location = Column(String(200), nullable=True)
    area_acres = Column(String(20), nullable=True)
    irrigation_type = Column(String(60), nullable=True)
    soil_type = Column(String(60), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    farmer = relationship("Farmer", back_populates="farms")


class Crop(Base):
    __tablename__ = "crops"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farm_id = Column(UUID(as_uuid=True), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)  # crop type
    variety = Column(String(100), nullable=True)
    planting_date = Column(DateTime, nullable=True)
    expected_harvest = Column(DateTime, nullable=True)
    harvest_date = Column(DateTime, nullable=True)  # actual harvest date
    fertilizer_usage = Column(String(200), nullable=True)  # e.g. "50 kg NPK", "Organic"
    previous_yield = Column(String(100), nullable=True)  # e.g. "10 tons", "500 kg"
    created_at = Column(DateTime, default=datetime.utcnow)

    farm = relationship("Farm", backref="crops")


class SoilHealth(Base):
    __tablename__ = "soil_health"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farm_id = Column(UUID(as_uuid=True), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False)
    ph_level = Column(String(10), nullable=True)
    nitrogen = Column(String(20), nullable=True)
    phosphorus = Column(String(20), nullable=True)
    potassium = Column(String(20), nullable=True)
    organic_carbon = Column(String(20), nullable=True)
    moisture = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class WeatherCache(Base):
    __tablename__ = "weather_cache"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    location = Column(String(200), nullable=False, index=True)
    data = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class WeatherRecord(Base):
    __tablename__ = "weather_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    location = Column(String(200), nullable=False, index=True)
    kind = Column(String(20), nullable=False)  # current | forecast
    provider = Column(String(50), nullable=True)  # openweathermap | weatherbit | mock
    data = Column(Text, nullable=False)  # JSON string
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farm_id = Column(UUID(as_uuid=True), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False)
    crop_name = Column(String(100), nullable=False)
    predicted_yield = Column(String(50), nullable=False)
    confidence_score = Column(String(10), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farm_id = Column(UUID(as_uuid=True), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(50), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    """In-app notification inbox + FCM push history."""
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farmer_id = Column(UUID(as_uuid=True), ForeignKey("farmers.id", ondelete="CASCADE"), nullable=False)
    type = Column(
        String(50), nullable=False
    )  # weather_alert | pest_warning | irrigation_reminder | fertilizer_suggestion
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    sent_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)

    farmer = relationship("Farmer", back_populates="notifications")
