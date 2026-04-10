import os
import json
from datetime import datetime, timezone
import requests
from fastapi import APIRouter, Depends, HTTPException
from auth import get_current_farmer
from database import get_db
from models import Farmer, WeatherRecord
from sqlalchemy.orm import Session
from translator import get_target_lang, translate_text

router = APIRouter(prefix="/weather", tags=["Weather"])

def _save_weather_record(db: Session, *, location: str, kind: str, provider: str, payload: dict):
    rec = WeatherRecord(
        location=location,
        kind=kind,
        provider=provider,
        data=json.dumps(payload, ensure_ascii=False),
    )
    db.add(rec)
    db.commit()
    return rec


def _provider_keys():
    # Support multiple env var names for compatibility with existing .env.example
    openweather = os.getenv("OPENWEATHER_API_KEY") or os.getenv("WEATHER_API_KEY")
    weatherbit = os.getenv("WEATHERBIT_API_KEY")
    return openweather, weatherbit


def _fetch_current_weatherbit(location: str, api_key: str):
    url = "https://api.weatherbit.io/v2.0/current"
    r = requests.get(url, params={"city": location, "key": api_key, "units": "M"}, timeout=15)
    if r.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch weather for this location")
    data = r.json().get("data", [{}])[0]
    return {
        "location": f"{data.get('city_name', location)}",
        "provider": "weatherbit",
        "temperature_c": data.get("temp"),
        "humidity_pct": data.get("rh"),
        "wind_speed_mps": data.get("wind_spd"),
        "rainfall_mm": data.get("precip"),
        "condition": data.get("weather", {}).get("description"),
        "observed_at": data.get("ob_time"),
    }


def _fetch_forecast_weatherbit(location: str, api_key: str):
    url = "https://api.weatherbit.io/v2.0/forecast/daily"
    r = requests.get(url, params={"city": location, "key": api_key, "days": 7, "units": "M"}, timeout=15)
    if r.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch 7-day forecast for this location")
    body = r.json()
    days = []
    for d in body.get("data", [])[:7]:
        days.append({
            "date": d.get("valid_date"),
            "temp_max_c": d.get("max_temp"),
            "temp_min_c": d.get("min_temp"),
            "rainfall_mm": d.get("precip"),
            "humidity_pct": d.get("rh"),
            "wind_speed_mps": d.get("wind_spd"),
            "condition": d.get("weather", {}).get("description"),
        })
    return {
        "location": body.get("city_name", location),
        "provider": "weatherbit",
        "days": days,
    }


def _fetch_current_openweather(location: str, api_key: str):
    url = "https://api.openweathermap.org/data/2.5/weather"
    r = requests.get(url, params={"q": location, "appid": api_key, "units": "metric"}, timeout=15)
    if r.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch weather for this location")
    data = r.json()
    return {
        "location": data.get("name", location),
        "provider": "openweathermap",
        "temperature_c": data.get("main", {}).get("temp"),
        "humidity_pct": data.get("main", {}).get("humidity"),
        "wind_speed_mps": data.get("wind", {}).get("speed"),
        "rainfall_mm": (data.get("rain", {}) or {}).get("1h") or (data.get("rain", {}) or {}).get("3h"),
        "condition": (data.get("weather", [{}]) or [{}])[0].get("main"),
        "description": (data.get("weather", [{}]) or [{}])[0].get("description"),
        "observed_at": datetime.fromtimestamp(data.get("dt", 0), tz=timezone.utc).isoformat() if data.get("dt") else None,
    }


def _fetch_forecast_openweather(location: str, api_key: str):
    # OpenWeather 7-day forecast typically uses One Call API; attempt via geocoding + One Call.
    geo = requests.get(
        "https://api.openweathermap.org/geo/1.0/direct",
        params={"q": location, "limit": 1, "appid": api_key},
        timeout=15,
    )
    if geo.status_code != 200 or not geo.json():
        raise HTTPException(status_code=400, detail="Could not geocode location for forecast")
    g = geo.json()[0]
    lat, lon = g.get("lat"), g.get("lon")
    if lat is None or lon is None:
        raise HTTPException(status_code=400, detail="Could not geocode location for forecast")

    # One Call 3.0 endpoint (may require subscription on some keys). If it fails, return a helpful error.
    onecall = requests.get(
        "https://api.openweathermap.org/data/3.0/onecall",
        params={"lat": lat, "lon": lon, "exclude": "minutely,hourly,alerts", "appid": api_key, "units": "metric"},
        timeout=15,
    )
    if onecall.status_code != 200:
        raise HTTPException(
            status_code=400,
            detail="Could not fetch 7-day forecast with current OpenWeather key. Set WEATHERBIT_API_KEY for reliable 7-day forecasts.",
        )
    body = onecall.json()
    days = []
    for d in (body.get("daily") or [])[:7]:
        days.append({
            "date": datetime.fromtimestamp(d.get("dt", 0), tz=timezone.utc).date().isoformat() if d.get("dt") else None,
            "temp_max_c": (d.get("temp") or {}).get("max"),
            "temp_min_c": (d.get("temp") or {}).get("min"),
            "rainfall_mm": d.get("rain") or 0,
            "humidity_pct": d.get("humidity"),
            "wind_speed_mps": d.get("wind_speed"),
            "condition": ((d.get("weather") or [{}])[0] or {}).get("main"),
        })
    return {"location": location, "provider": "openweathermap", "days": days}


def _geocode_openmeteo(location: str):
    geo = requests.get(
        "https://geocoding-api.open-meteo.com/v1/search",
        params={"name": location, "count": 1, "language": "en", "format": "json"},
        timeout=15,
    )
    if geo.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not geocode location")
    body = geo.json()
    results = body.get("results") or []
    if not results:
        raise HTTPException(status_code=400, detail="Could not geocode location")
    top = results[0]
    name = top.get("name") or location
    admin = top.get("admin1")
    country = top.get("country")
    label_parts = [name]
    if admin and admin.lower() != str(name).lower():
        label_parts.append(admin)
    if country:
        label_parts.append(country)
    return top.get("latitude"), top.get("longitude"), ", ".join(label_parts)


def _fetch_current_openmeteo(location: str):
    lat, lon, resolved_name = _geocode_openmeteo(location)
    r = requests.get(
        "https://api.open-meteo.com/v1/forecast",
        params={
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code",
            "timezone": "auto",
        },
        timeout=15,
    )
    if r.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch weather for this location")
    body = r.json()
    cur = body.get("current") or {}
    return {
        "location": resolved_name,
        "provider": "open-meteo",
        "temperature_c": cur.get("temperature_2m"),
        "humidity_pct": cur.get("relative_humidity_2m"),
        "wind_speed_mps": cur.get("wind_speed_10m"),
        "rainfall_mm": cur.get("precipitation"),
        "condition": f"Code {cur.get('weather_code')}" if cur.get("weather_code") is not None else None,
        "observed_at": cur.get("time"),
    }


def _fetch_forecast_openmeteo(location: str):
    lat, lon, resolved_name = _geocode_openmeteo(location)
    r = requests.get(
        "https://api.open-meteo.com/v1/forecast",
        params={
            "latitude": lat,
            "longitude": lon,
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,relative_humidity_2m_mean,weather_code",
            "timezone": "auto",
            "forecast_days": 7,
        },
        timeout=15,
    )
    if r.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch 7-day forecast for this location")
    body = r.json()
    daily = body.get("daily") or {}
    dates = daily.get("time") or []
    days = []
    for i in range(min(7, len(dates))):
        code = (daily.get("weather_code") or [None])[i]
        days.append({
            "date": dates[i],
            "temp_max_c": (daily.get("temperature_2m_max") or [None])[i],
            "temp_min_c": (daily.get("temperature_2m_min") or [None])[i],
            "rainfall_mm": (daily.get("precipitation_sum") or [0])[i],
            "humidity_pct": (daily.get("relative_humidity_2m_mean") or [None])[i],
            "wind_speed_mps": (daily.get("wind_speed_10m_max") or [None])[i],
            "condition": f"Code {code}" if code is not None else None,
        })
    return {"location": resolved_name, "provider": "open-meteo", "days": days}


@router.get("/current")
def get_weather_current(
    location: str,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    openweather_key, weatherbit_key = _provider_keys()

    if weatherbit_key:
        try:
            payload = _fetch_current_weatherbit(location, weatherbit_key)
            _save_weather_record(db, location=payload["location"], kind="current", provider="weatherbit", payload=payload)
            payload["condition"] = translate_text(payload.get("condition"), target_lang)
            return payload
        except (HTTPException, requests.RequestException):
            # Fall back to another provider or mock data if this provider fails.
            pass

    if openweather_key:
        try:
            payload = _fetch_current_openweather(location, openweather_key)
            _save_weather_record(db, location=payload["location"], kind="current", provider="openweathermap", payload=payload)
            payload["condition"] = translate_text(payload.get("condition"), target_lang)
            payload["description"] = translate_text(payload.get("description"), target_lang)
            return payload
        except (HTTPException, requests.RequestException):
            # Fall back to mock data for unsupported/invalid locations.
            pass

    try:
        payload = _fetch_current_openmeteo(location)
        _save_weather_record(db, location=payload["location"], kind="current", provider="open-meteo", payload=payload)
        payload["condition"] = translate_text(payload.get("condition"), target_lang)
        return payload
    except (HTTPException, requests.RequestException):
        pass

    payload = {
        "location": location,
        "provider": "mock",
        "temperature_c": 28.5,
        "humidity_pct": 65,
        "wind_speed_mps": 3.4,
        "rainfall_mm": 0.0,
        "condition": "Partly Cloudy",
        "observed_at": datetime.now(tz=timezone.utc).isoformat(),
    }
    _save_weather_record(db, location=location, kind="current", provider="mock", payload=payload)
    payload["condition"] = translate_text(payload.get("condition"), target_lang)
    return payload


@router.get("/forecast")
def get_weather_forecast(
    location: str,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
    target_lang: str = Depends(get_target_lang),
):
    openweather_key, weatherbit_key = _provider_keys()

    if weatherbit_key:
        try:
            payload = _fetch_forecast_weatherbit(location, weatherbit_key)
            _save_weather_record(db, location=payload["location"], kind="forecast", provider="weatherbit", payload=payload)
            for d in payload.get("days", []):
                d["condition"] = translate_text(d.get("condition"), target_lang)
            return payload
        except (HTTPException, requests.RequestException):
            # Fall back to another provider or mock data if this provider fails.
            pass

    if openweather_key:
        try:
            payload = _fetch_forecast_openweather(location, openweather_key)
            _save_weather_record(db, location=payload["location"], kind="forecast", provider="openweathermap", payload=payload)
            for d in payload.get("days", []):
                d["condition"] = translate_text(d.get("condition"), target_lang)
            return payload
        except (HTTPException, requests.RequestException):
            # Fall back to mock data for unsupported/invalid locations.
            pass

    try:
        payload = _fetch_forecast_openmeteo(location)
        _save_weather_record(db, location=payload["location"], kind="forecast", provider="open-meteo", payload=payload)
        for d in payload.get("days", []):
            d["condition"] = translate_text(d.get("condition"), target_lang)
        return payload
    except (HTTPException, requests.RequestException):
        pass

    payload = {
        "location": location,
        "provider": "mock",
        "days": [
            {"date": "Day 1", "temp_max_c": 32, "temp_min_c": 24, "rainfall_mm": 1.2, "humidity_pct": 60, "wind_speed_mps": 3.2, "condition": "Cloudy"},
            {"date": "Day 2", "temp_max_c": 33, "temp_min_c": 25, "rainfall_mm": 0.0, "humidity_pct": 58, "wind_speed_mps": 3.8, "condition": "Sunny"},
            {"date": "Day 3", "temp_max_c": 31, "temp_min_c": 24, "rainfall_mm": 4.8, "humidity_pct": 66, "wind_speed_mps": 4.1, "condition": "Light rain"},
            {"date": "Day 4", "temp_max_c": 30, "temp_min_c": 23, "rainfall_mm": 2.0, "humidity_pct": 63, "wind_speed_mps": 3.0, "condition": "Rain"},
            {"date": "Day 5", "temp_max_c": 32, "temp_min_c": 24, "rainfall_mm": 0.5, "humidity_pct": 59, "wind_speed_mps": 2.9, "condition": "Partly cloudy"},
            {"date": "Day 6", "temp_max_c": 34, "temp_min_c": 26, "rainfall_mm": 0.0, "humidity_pct": 55, "wind_speed_mps": 3.7, "condition": "Sunny"},
            {"date": "Day 7", "temp_max_c": 33, "temp_min_c": 25, "rainfall_mm": 0.0, "humidity_pct": 57, "wind_speed_mps": 3.5, "condition": "Sunny"},
        ],
    }
    _save_weather_record(db, location=location, kind="forecast", provider="mock", payload=payload)
    for d in payload.get("days", []):
        d["condition"] = translate_text(d.get("condition"), target_lang)
    return payload


@router.get("")
def get_weather(
    location: str,
    current_farmer: Farmer = Depends(get_current_farmer)
):
    # Backward-compatible endpoint used by older frontend code.
    api_key = os.getenv("OPENWEATHER_API_KEY") or os.getenv("WEATHER_API_KEY")
    if not api_key:
        # Mock weather response if API key is not set
        return {
            "location": location,
            "temperature": 28.5,
            "humidity": 65,
            "condition": "Partly Cloudy",
            "forecast": "Expected light rain in the evening."
        }
        
    url = f"http://api.openweathermap.org/data/2.5/weather?q={location}&appid={api_key}&units=metric"
    response = requests.get(url)
    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="Could not fetch weather for this location")
        
    data = response.json()
    return {
        "location": data.get("name"),
        "temperature": data.get("main", {}).get("temp"),
        "humidity": data.get("main", {}).get("humidity"),
        "condition": data.get("weather", [{}])[0].get("main"),
        "description": data.get("weather", [{}])[0].get("description")
    }
