import requests

BASE_URL = "http://127.0.0.1:8000"

# 1. Register a test user
register_data = {
    "full_name": "Navodit",
    "email": "navoditnavodit3@gmail.com",
    "password": "navodit637",
    "preferred_language": "en"
}
res = requests.post(f"{BASE_URL}/auth/register", json=register_data)
print("Register:", res.status_code, res.text)

# 2. Login
login_data = {
    "identifier": "navoditnavodit3@gmail.com",
    "password": "navodit637"
}
res = requests.post(f"{BASE_URL}/auth/login", json=login_data)
print("Login:", res.status_code, res.text)

if res.status_code == 200:
    token = res.json().get("access_token")
    headers = {"Authorization": f"Bearer {token}"}
    
    # 3. Create a farm
    farm_data = {
        "name": "Rice",
        "location": "Trichy",
        "area_acres": "1.50",
        "irrigation_type": "Sprinkler",
        "soil_type": "Clay"
    }
    
    res = requests.post(f"{BASE_URL}/farms", json=farm_data, headers=headers)
    print("Create Farm:", res.status_code, res.text)
    
    # 4. Get farms
    res = requests.get(f"{BASE_URL}/farms", headers=headers)
    print("Get Farms:", res.status_code, res.text)
