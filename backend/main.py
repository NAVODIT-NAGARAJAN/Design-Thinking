import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from database import Base, engine
from routers import (
    auth as auth_router,
    farms as farms_router,
    crops as crops_router,
    soil as soil_router,
    weather as weather_router,
    prediction as prediction_router,
    recommendations as recommendations_router,
    predict_yield_api as predict_yield_api_router,
    notifications as notifications_router,
)

load_dotenv()

# ─── Create DB tables on startup ─────────────────────────────
Base.metadata.create_all(bind=engine)

# ─── App ─────────────────────────────────────────────────────
app = FastAPI(
    title="Crop Yield Prediction Platform API",
    description="AI-powered crop advisory system for small-scale farmers",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ─── CORS ────────────────────────────────────────────────────
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ─────────────────────────────────────────────────
app.include_router(auth_router.router)
app.include_router(farms_router.router)
app.include_router(crops_router.router)
app.include_router(soil_router.router)
app.include_router(weather_router.router)
app.include_router(prediction_router.router)
app.include_router(recommendations_router.router)
app.include_router(predict_yield_api_router.router)
app.include_router(notifications_router.router)


# ─── Health check ─────────────────────────────────────────────
@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "message": "Crop Yield API is running 🌱"}
