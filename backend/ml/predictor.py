# Mock ML prediction module for crop yields

import random

def predict_yield(crop_name: str, location: str, area_acres: float, soil_type: str = None) -> tuple:
    """
    Mock yield prediction logic based on crop name and area.
    Returns (predicted_yield_str, confidence_score_str)
    """
    # Base yield per acre depending on crop (mock data in tonnes/acre)
    base_yield = {
        "rice": 2.5,
        "wheat": 1.5,
        "cotton": 0.5,
        "sugarcane": 30.0,
        "maize": 2.0
    }
    
    crop_lower = crop_name.lower()
    yield_rate = next((v for k, v in base_yield.items() if k in crop_lower), 1.0)
    
    # Introduce some randomness based on soil (mock factor)
    soil_factor = 1.0
    if soil_type:
        if "loam" in soil_type.lower():
            soil_factor = 1.2
        elif "clay" in soil_type.lower():
            soil_factor = 0.9
            
    total_yield = yield_rate * area_acres * soil_factor * random.uniform(0.85, 1.15)
    confidence = random.uniform(75.0, 95.0)
    
    return f"{total_yield:.2f} tonnes", f"{confidence:.1f}%"
