from fastapi.testclient import TestClient
from main import app
from database import get_db
from models import Farmer, Farm
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

client = TestClient(app)

# We need to authenticate, so let's use the register/login endpoints directly via TestClient
def setup_test_user():
    user = {
        "full_name": "Test Local",
        "email": "testlocal@example.com",
        "password": "password123",
        "preferred_language": "en"
    }
    client.post("/auth/register", json=user)
    
    res = client.post("/auth/login", json={"identifier": "testlocal@example.com", "password": "password123"})
    if res.status_code != 200:
        print("Login failed:", res.text)
        return None
    return res.json().get("access_token")

token = setup_test_user()
if token:
    headers = {"Authorization": f"Bearer {token}"}
    farm_data = {
        "name": "Local Rice",
        "location": "Trichy",
        "area_acres": "1.50",
        "irrigation_type": "Sprinkler",
        "soil_type": "Clay"
    }
    print("Sending POST /farms request...")
    try:
        res = client.post("/farms", json=farm_data, headers=headers)
        print("Status Code:", res.status_code)
        print("Response:", res.text)
    except Exception as e:
        import traceback
        with open("trace.log", "w") as f:
            traceback.print_exc(file=f)

