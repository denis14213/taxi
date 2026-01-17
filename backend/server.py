from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, WebSocket, WebSocketDisconnect
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import json
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'taxi242')]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'taxi242-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI(title="Taxi242 API")
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================
class UserType(str, Enum):
    CLIENT = "client"
    DRIVER = "driver"

class VehicleType(str, Enum):
    TAXI = "taxi"
    MOTO = "moto"

class RideStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    DRIVER_ARRIVED = "driver_arrived"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

class PaymentMethod(str, Enum):
    CASH = "cash"
    MOBILE_MONEY = "mobile_money"

# ==================== MODELS ====================
class Location(BaseModel):
    latitude: float
    longitude: float
    address: Optional[str] = None

class UserBase(BaseModel):
    email: Optional[EmailStr] = None
    phone: str
    full_name: str
    user_type: UserType

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    phone: str
    password: str

class User(UserBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True
    profile_picture: Optional[str] = None
    rating: float = 5.0
    total_rides: int = 0

class DriverProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    vehicle_type: VehicleType
    vehicle_brand: str
    vehicle_model: str
    vehicle_color: str
    license_plate: str
    is_verified: bool = False
    is_available: bool = False
    current_location: Optional[Location] = None
    documents_submitted: bool = False
    license_document: Optional[str] = None
    insurance_document: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class DriverProfileCreate(BaseModel):
    vehicle_type: VehicleType
    vehicle_brand: str
    vehicle_model: str
    vehicle_color: str
    license_plate: str

class RideRequest(BaseModel):
    pickup_location: Location
    destination_location: Location
    vehicle_type: VehicleType
    payment_method: PaymentMethod = PaymentMethod.CASH

class Ride(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_id: str
    driver_id: Optional[str] = None
    pickup_location: Location
    destination_location: Location
    vehicle_type: VehicleType
    status: RideStatus = RideStatus.PENDING
    payment_method: PaymentMethod
    estimated_fare: float
    final_fare: Optional[float] = None
    distance_km: float
    duration_minutes: int
    created_at: datetime = Field(default_factory=datetime.utcnow)
    accepted_at: Optional[datetime] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    cancelled_at: Optional[datetime] = None
    client_rating: Optional[int] = None
    driver_rating: Optional[int] = None
    cancellation_reason: Optional[str] = None

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    ride_id: str
    sender_id: str
    message: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Token(BaseModel):
    access_token: str
    token_type: str
    user: Dict[str, Any]

# ==================== AUTH HELPERS ====================
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"id": user_id})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# ==================== FARE CALCULATION ====================
BASE_FARE = {"taxi": 500, "moto": 300}  # XAF
PER_KM_RATE = {"taxi": 200, "moto": 100}  # XAF per km
PER_MINUTE_RATE = {"taxi": 50, "moto": 25}  # XAF per minute

def calculate_fare(distance_km: float, duration_minutes: int, vehicle_type: VehicleType) -> float:
    base = BASE_FARE[vehicle_type.value]
    distance_cost = distance_km * PER_KM_RATE[vehicle_type.value]
    time_cost = duration_minutes * PER_MINUTE_RATE[vehicle_type.value]
    total = base + distance_cost + time_cost
    return round(total, 0)

def calculate_distance(loc1: Location, loc2: Location) -> tuple:
    """Simulate distance and duration calculation (replace with Google Maps API later)"""
    import math
    # Haversine formula for distance
    R = 6371  # Earth's radius in km
    lat1, lon1 = math.radians(loc1.latitude), math.radians(loc1.longitude)
    lat2, lon2 = math.radians(loc2.latitude), math.radians(loc2.longitude)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon/2)**2
    c = 2 * math.asin(math.sqrt(a))
    distance = R * c
    # Estimate duration (assume average 30 km/h in city)
    duration = int(distance / 30 * 60) + 5  # Add 5 min buffer
    return round(distance, 2), duration

# ==================== WEBSOCKET MANAGER ====================
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        self.active_connections[user_id] = websocket
        logger.info(f"User {user_id} connected")
    
    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
            logger.info(f"User {user_id} disconnected")
    
    async def send_personal_message(self, message: dict, user_id: str):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_json(message)
    
    async def broadcast_to_drivers(self, message: dict, vehicle_type: str):
        # Get all available drivers with matching vehicle type
        drivers = await db.driver_profiles.find({
            "is_available": True,
            "is_verified": True,
            "vehicle_type": vehicle_type
        }).to_list(100)
        
        for driver in drivers:
            if driver["user_id"] in self.active_connections:
                await self.active_connections[driver["user_id"]].send_json(message)

manager = ConnectionManager()

# ==================== AUTH ROUTES ====================
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if phone already exists
    existing = await db.users.find_one({"phone": user_data.phone})
    if existing:
        raise HTTPException(status_code=400, detail="Ce numéro de téléphone est déjà utilisé")
    
    # Create user
    user_dict = user_data.model_dump()
    user_dict["password"] = get_password_hash(user_data.password)
    user_obj = User(**{k: v for k, v in user_dict.items() if k != "password"})
    user_to_save = {**user_obj.model_dump(), "password": user_dict["password"]}
    
    await db.users.insert_one(user_to_save)
    
    # Create token
    access_token = create_access_token({"sub": user_obj.id})
    user_response = user_obj.model_dump()
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"phone": credentials.phone})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Numéro de téléphone ou mot de passe incorrect")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Compte désactivé")
    
    access_token = create_access_token({"sub": user["id"]})
    user_response = {k: v for k, v in user.items() if k not in ["password", "_id"]}
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    user_response = {k: v for k, v in current_user.items() if k not in ["password", "_id"]}
    
    # If driver, include profile
    if current_user.get("user_type") == "driver":
        driver_profile = await db.driver_profiles.find_one({"user_id": current_user["id"]})
        if driver_profile:
            driver_profile.pop("_id", None)
            user_response["driver_profile"] = driver_profile
    
    return user_response

# ==================== DRIVER ROUTES ====================
@api_router.post("/driver/profile")
async def create_driver_profile(profile_data: DriverProfileCreate, current_user: dict = Depends(get_current_user)):
    if current_user.get("user_type") != "driver":
        raise HTTPException(status_code=403, detail="Seuls les chauffeurs peuvent créer un profil")
    
    # Check if profile already exists
    existing = await db.driver_profiles.find_one({"user_id": current_user["id"]})
    if existing:
        raise HTTPException(status_code=400, detail="Profil chauffeur déjà existant")
    
    profile = DriverProfile(**profile_data.model_dump(), user_id=current_user["id"])
    await db.driver_profiles.insert_one(profile.model_dump())
    
    return {"message": "Profil créé avec succès", "profile": profile.model_dump()}

@api_router.get("/driver/profile")
async def get_driver_profile(current_user: dict = Depends(get_current_user)):
    profile = await db.driver_profiles.find_one({"user_id": current_user["id"]})
    if not profile:
        raise HTTPException(status_code=404, detail="Profil non trouvé")
    profile.pop("_id", None)
    return profile

@api_router.put("/driver/availability")
async def toggle_availability(is_available: bool, current_user: dict = Depends(get_current_user)):
    result = await db.driver_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"is_available": is_available}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Profil non trouvé")
    return {"message": "Disponibilité mise à jour", "is_available": is_available}

@api_router.put("/driver/location")
async def update_driver_location(location: Location, current_user: dict = Depends(get_current_user)):
    await db.driver_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"current_location": location.model_dump()}}
    )
    return {"message": "Position mise à jour"}

@api_router.get("/driver/rides")
async def get_driver_rides(status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {"driver_id": current_user["id"]}
    if status:
        query["status"] = status
    rides = await db.rides.find(query).sort("created_at", -1).to_list(100)
    for ride in rides:
        ride.pop("_id", None)
    return rides

@api_router.get("/driver/earnings")
async def get_driver_earnings(current_user: dict = Depends(get_current_user)):
    # Get completed rides
    rides = await db.rides.find({
        "driver_id": current_user["id"],
        "status": "completed"
    }).to_list(1000)
    
    total_earnings = sum(ride.get("final_fare", ride.get("estimated_fare", 0)) for ride in rides)
    total_rides = len(rides)
    
    # Today's earnings
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_rides = [r for r in rides if r.get("completed_at") and r["completed_at"] >= today]
    today_earnings = sum(ride.get("final_fare", ride.get("estimated_fare", 0)) for ride in today_rides)
    
    return {
        "total_earnings": total_earnings,
        "total_rides": total_rides,
        "today_earnings": today_earnings,
        "today_rides": len(today_rides)
    }

@api_router.get("/driver/pending-rides")
async def get_pending_rides(current_user: dict = Depends(get_current_user)):
    """Get pending ride requests for drivers"""
    profile = await db.driver_profiles.find_one({"user_id": current_user["id"]})
    if not profile:
        raise HTTPException(status_code=404, detail="Profil chauffeur non trouvé")
    
    rides = await db.rides.find({
        "status": "pending",
        "vehicle_type": profile["vehicle_type"]
    }).sort("created_at", -1).to_list(20)
    
    for ride in rides:
        ride.pop("_id", None)
        # Get client info
        client = await db.users.find_one({"id": ride["client_id"]})
        if client:
            ride["client_name"] = client.get("full_name", "Client")
            ride["client_rating"] = client.get("rating", 5.0)
    
    return rides

# ==================== CLIENT ROUTES ====================
@api_router.post("/rides/estimate")
async def estimate_ride(request: RideRequest, current_user: dict = Depends(get_current_user)):
    distance, duration = calculate_distance(request.pickup_location, request.destination_location)
    fare = calculate_fare(distance, duration, request.vehicle_type)
    
    return {
        "distance_km": distance,
        "duration_minutes": duration,
        "estimated_fare": fare,
        "vehicle_type": request.vehicle_type
    }

@api_router.post("/rides", response_model=dict)
async def create_ride(request: RideRequest, current_user: dict = Depends(get_current_user)):
    distance, duration = calculate_distance(request.pickup_location, request.destination_location)
    fare = calculate_fare(distance, duration, request.vehicle_type)
    
    ride = Ride(
        client_id=current_user["id"],
        pickup_location=request.pickup_location,
        destination_location=request.destination_location,
        vehicle_type=request.vehicle_type,
        payment_method=request.payment_method,
        estimated_fare=fare,
        distance_km=distance,
        duration_minutes=duration
    )
    
    await db.rides.insert_one(ride.model_dump())
    
    # Notify available drivers via WebSocket
    await manager.broadcast_to_drivers({
        "type": "new_ride",
        "ride": ride.model_dump()
    }, request.vehicle_type.value)
    
    return {"message": "Course créée", "ride": ride.model_dump()}

@api_router.get("/rides/{ride_id}")
async def get_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    # Check permission
    if ride["client_id"] != current_user["id"] and ride.get("driver_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Accès non autorisé")
    
    ride.pop("_id", None)
    
    # Add driver info if assigned
    if ride.get("driver_id"):
        driver = await db.users.find_one({"id": ride["driver_id"]})
        driver_profile = await db.driver_profiles.find_one({"user_id": ride["driver_id"]})
        if driver:
            ride["driver_name"] = driver.get("full_name")
            ride["driver_phone"] = driver.get("phone")
            ride["driver_rating"] = driver.get("rating", 5.0)
        if driver_profile:
            ride["vehicle_brand"] = driver_profile.get("vehicle_brand")
            ride["vehicle_model"] = driver_profile.get("vehicle_model")
            ride["vehicle_color"] = driver_profile.get("vehicle_color")
            ride["license_plate"] = driver_profile.get("license_plate")
            ride["driver_location"] = driver_profile.get("current_location")
    
    return ride

@api_router.put("/rides/{ride_id}/accept")
async def accept_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    if ride["status"] != "pending":
        raise HTTPException(status_code=400, detail="Cette course n'est plus disponible")
    
    # Update ride
    await db.rides.update_one(
        {"id": ride_id},
        {"$set": {
            "driver_id": current_user["id"],
            "status": "accepted",
            "accepted_at": datetime.utcnow()
        }}
    )
    
    # Set driver as unavailable
    await db.driver_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"is_available": False}}
    )
    
    # Notify client
    await manager.send_personal_message({
        "type": "ride_accepted",
        "ride_id": ride_id,
        "driver_id": current_user["id"]
    }, ride["client_id"])
    
    return {"message": "Course acceptée"}

@api_router.put("/rides/{ride_id}/arrived")
async def driver_arrived(ride_id: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id, "driver_id": current_user["id"]})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    await db.rides.update_one(
        {"id": ride_id},
        {"$set": {"status": "driver_arrived"}}
    )
    
    await manager.send_personal_message({
        "type": "driver_arrived",
        "ride_id": ride_id
    }, ride["client_id"])
    
    return {"message": "Client notifié de votre arrivée"}

@api_router.put("/rides/{ride_id}/start")
async def start_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id, "driver_id": current_user["id"]})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    await db.rides.update_one(
        {"id": ride_id},
        {"$set": {"status": "in_progress", "started_at": datetime.utcnow()}}
    )
    
    await manager.send_personal_message({
        "type": "ride_started",
        "ride_id": ride_id
    }, ride["client_id"])
    
    return {"message": "Course démarrée"}

@api_router.put("/rides/{ride_id}/complete")
async def complete_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id, "driver_id": current_user["id"]})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    final_fare = ride.get("estimated_fare", 0)
    
    await db.rides.update_one(
        {"id": ride_id},
        {"$set": {
            "status": "completed",
            "completed_at": datetime.utcnow(),
            "final_fare": final_fare
        }}
    )
    
    # Update ride counts
    await db.users.update_one({"id": ride["client_id"]}, {"$inc": {"total_rides": 1}})
    await db.users.update_one({"id": current_user["id"]}, {"$inc": {"total_rides": 1}})
    
    # Set driver as available again
    await db.driver_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"is_available": True}}
    )
    
    await manager.send_personal_message({
        "type": "ride_completed",
        "ride_id": ride_id,
        "final_fare": final_fare
    }, ride["client_id"])
    
    return {"message": "Course terminée", "final_fare": final_fare}

@api_router.put("/rides/{ride_id}/cancel")
async def cancel_ride(ride_id: str, reason: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    if ride["client_id"] != current_user["id"] and ride.get("driver_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Accès non autorisé")
    
    if ride["status"] in ["completed", "cancelled"]:
        raise HTTPException(status_code=400, detail="Impossible d'annuler cette course")
    
    await db.rides.update_one(
        {"id": ride_id},
        {"$set": {
            "status": "cancelled",
            "cancelled_at": datetime.utcnow(),
            "cancellation_reason": reason
        }}
    )
    
    # Set driver as available again if ride was assigned
    if ride.get("driver_id"):
        await db.driver_profiles.update_one(
            {"user_id": ride["driver_id"]},
            {"$set": {"is_available": True}}
        )
        
        # Notify the other party
        other_party = ride["client_id"] if current_user["id"] == ride.get("driver_id") else ride.get("driver_id")
        if other_party:
            await manager.send_personal_message({
                "type": "ride_cancelled",
                "ride_id": ride_id,
                "reason": reason
            }, other_party)
    
    return {"message": "Course annulée"}

@api_router.put("/rides/{ride_id}/rate")
async def rate_ride(ride_id: str, rating: int, current_user: dict = Depends(get_current_user)):
    if rating < 1 or rating > 5:
        raise HTTPException(status_code=400, detail="La note doit être entre 1 et 5")
    
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    if ride["status"] != "completed":
        raise HTTPException(status_code=400, detail="Impossible de noter une course non terminée")
    
    # Determine who is rating whom
    if current_user["id"] == ride["client_id"]:
        # Client rating driver
        await db.rides.update_one({"id": ride_id}, {"$set": {"driver_rating": rating}})
        # Update driver's average rating
        driver_rides = await db.rides.find({"driver_id": ride["driver_id"], "driver_rating": {"$ne": None}}).to_list(1000)
        avg_rating = sum(r["driver_rating"] for r in driver_rides) / len(driver_rides) if driver_rides else 5.0
        await db.users.update_one({"id": ride["driver_id"]}, {"$set": {"rating": round(avg_rating, 1)}})
    else:
        # Driver rating client
        await db.rides.update_one({"id": ride_id}, {"$set": {"client_rating": rating}})
        client_rides = await db.rides.find({"client_id": ride["client_id"], "client_rating": {"$ne": None}}).to_list(1000)
        avg_rating = sum(r["client_rating"] for r in client_rides) / len(client_rides) if client_rides else 5.0
        await db.users.update_one({"id": ride["client_id"]}, {"$set": {"rating": round(avg_rating, 1)}})
    
    return {"message": "Merci pour votre évaluation"}

@api_router.get("/rides/history/client")
async def get_client_rides(current_user: dict = Depends(get_current_user)):
    rides = await db.rides.find({"client_id": current_user["id"]}).sort("created_at", -1).to_list(100)
    for ride in rides:
        ride.pop("_id", None)
        if ride.get("driver_id"):
            driver = await db.users.find_one({"id": ride["driver_id"]})
            if driver:
                ride["driver_name"] = driver.get("full_name")
    return rides

# ==================== CHAT ROUTES ====================
@api_router.post("/chat/{ride_id}")
async def send_message(ride_id: str, message: str, current_user: dict = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Course non trouvée")
    
    chat_msg = ChatMessage(ride_id=ride_id, sender_id=current_user["id"], message=message)
    await db.chat_messages.insert_one(chat_msg.model_dump())
    
    # Send to other party
    recipient = ride["client_id"] if current_user["id"] == ride.get("driver_id") else ride.get("driver_id")
    if recipient:
        await manager.send_personal_message({
            "type": "chat_message",
            "ride_id": ride_id,
            "sender_id": current_user["id"],
            "message": message,
            "timestamp": chat_msg.created_at.isoformat()
        }, recipient)
    
    return {"message": "Message envoyé"}

@api_router.get("/chat/{ride_id}")
async def get_messages(ride_id: str, current_user: dict = Depends(get_current_user)):
    messages = await db.chat_messages.find({"ride_id": ride_id}).sort("created_at", 1).to_list(100)
    for msg in messages:
        msg.pop("_id", None)
    return messages

# ==================== NEARBY DRIVERS ====================
@api_router.get("/drivers/nearby")
async def get_nearby_drivers(lat: float, lng: float, vehicle_type: Optional[str] = None):
    """Get nearby available drivers (simulated for MVP)"""
    query = {"is_available": True, "is_verified": True}
    if vehicle_type:
        query["vehicle_type"] = vehicle_type
    
    drivers = await db.driver_profiles.find(query).to_list(20)
    
    result = []
    for driver in drivers:
        driver.pop("_id", None)
        user = await db.users.find_one({"id": driver["user_id"]})
        if user:
            result.append({
                "id": driver["id"],
                "user_id": driver["user_id"],
                "name": user.get("full_name"),
                "rating": user.get("rating", 5.0),
                "vehicle_type": driver["vehicle_type"],
                "vehicle_brand": driver["vehicle_brand"],
                "vehicle_model": driver["vehicle_model"],
                "location": driver.get("current_location")
            })
    
    return result

# ==================== WEBSOCKET ====================
@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    await manager.connect(websocket, user_id)
    try:
        while True:
            data = await websocket.receive_json()
            # Handle different message types
            if data.get("type") == "location_update":
                await db.driver_profiles.update_one(
                    {"user_id": user_id},
                    {"$set": {"current_location": data.get("location")}}
                )
    except WebSocketDisconnect:
        manager.disconnect(user_id)

# ==================== HEALTH CHECK ====================
@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "service": "Taxi242 API"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
