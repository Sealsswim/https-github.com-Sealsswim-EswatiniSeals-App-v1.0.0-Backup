from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, File, UploadFile, Form
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import io
import csv
import aiofiles
import shutil
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.units import inch
import base64

# Upload directory
UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ['JWT_SECRET_KEY']  # Required - no fallback for security
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI(
    title="Eswatini Seals Swim Academy API",
    version="1.0.0",
    description="Swim Academy Management System - v1.0 LOCKED for Production"
)
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

# Role definitions with hierarchy
ROLES = {
    "admin": {"level": 100, "description": "Full access - Owner/Admin"},
    "manager": {"level": 80, "description": "Manage students, coaches, programs"},
    "coach": {"level": 50, "description": "View assigned students, mark lessons"},
    "viewer": {"level": 30, "description": "Read-only analytics, no personal data"},
    "parent": {"level": 20, "description": "View child progress only"},
    "student": {"level": 10, "description": "View own progress only"},
}

class UserBase(BaseModel):
    email: str
    name: str
    role: str = "student"  # admin, manager, coach, viewer, parent, student
    phone: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserRegister(BaseModel):
    """Self-registration model"""
    email: str
    name: str
    password: str
    phone: Optional[str] = None
    role: str = "parent"  # Default to parent for self-registration
    student_name: Optional[str] = None  # If registering as parent
    student_age: Optional[int] = None

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str
    phone: Optional[str] = None
    status: str = "active"
    school_id: Optional[str] = None
    assigned_students: List[str] = []
    assigned_coach_id: Optional[str] = None
    created_at: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None
    school_id: Optional[str] = None
    assigned_students: Optional[List[str]] = None
    assigned_coach_id: Optional[str] = None

class PasswordReset(BaseModel):
    new_password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# School Models
class SchoolBase(BaseModel):
    name: str
    address: Optional[str] = None
    principal_name: Optional[str] = None
    principal_contact: Optional[str] = None

class SchoolCreate(SchoolBase):
    pass

class SchoolUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    principal_name: Optional[str] = None
    principal_contact: Optional[str] = None

class SchoolResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    address: Optional[str] = None
    principal_name: Optional[str] = None
    principal_contact: Optional[str] = None
    student_count: int = 0
    teacher_count: int = 0
    created_at: str

# Teacher Models
class TeacherBase(BaseModel):
    name: str
    contact: Optional[str] = None
    classes: List[str] = []
    school_id: str

class TeacherCreate(TeacherBase):
    pass

class TeacherUpdate(BaseModel):
    name: Optional[str] = None
    contact: Optional[str] = None
    classes: Optional[List[str]] = None
    school_id: Optional[str] = None

class TeacherResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    contact: Optional[str] = None
    classes: List[str] = []
    school_id: str
    school_name: Optional[str] = None
    created_at: str

# Student Models - Comprehensive Final Lock
class StudentBase(BaseModel):
    # Personal Info
    first_name: str
    last_name: str
    sex: Optional[str] = None  # male, female
    date_of_birth: Optional[str] = None  # YYYY-MM-DD format, age auto-calculated
    grade: Optional[str] = None  # Grade/Class
    photo_url: Optional[str] = None
    status: str = "active"  # active, inactive, graduated, withdrawn
    
    # Parent/Guardian Info
    guardian_name: Optional[str] = None
    guardian_relationship: Optional[str] = None  # Mother, Father, Guardian, etc.
    guardian_primary_phone: Optional[str] = None
    guardian_secondary_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    linked_parent_account_id: Optional[str] = None  # Link to parent user account
    
    # Program Info
    program_id: str
    location_id: str
    school_id: Optional[str] = None
    assigned_coach_id: Optional[str] = None
    lesson_package: Optional[int] = None  # Total lessons in package
    enrollment_date: Optional[str] = None
    
    # Progress (coach-only editable)
    skill_level: Optional[str] = None  # Beginner, Intermediate, Advanced
    progress_notes: Optional[str] = None  # Coach-only notes

class StudentCreate(StudentBase):
    pass

class StudentUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    sex: Optional[str] = None
    date_of_birth: Optional[str] = None
    grade: Optional[str] = None
    photo_url: Optional[str] = None
    status: Optional[str] = None
    guardian_name: Optional[str] = None
    guardian_relationship: Optional[str] = None
    guardian_primary_phone: Optional[str] = None
    guardian_secondary_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    linked_parent_account_id: Optional[str] = None
    program_id: Optional[str] = None
    location_id: Optional[str] = None
    school_id: Optional[str] = None
    assigned_coach_id: Optional[str] = None
    lesson_package: Optional[int] = None
    skill_level: Optional[str] = None
    progress_notes: Optional[str] = None

class StudentResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    first_name: str
    last_name: str
    name: str  # Computed: first_name + last_name
    age: int  # Computed from date_of_birth
    sex: Optional[str] = None
    date_of_birth: Optional[str] = None
    grade: Optional[str] = None
    photo_url: Optional[str] = None
    status: str
    guardian_name: Optional[str] = None
    guardian_relationship: Optional[str] = None
    guardian_primary_phone: Optional[str] = None
    guardian_secondary_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    linked_parent_account_id: Optional[str] = None
    program_id: str
    location_id: str
    school_id: Optional[str] = None
    assigned_coach_id: Optional[str] = None
    lesson_package: Optional[int] = None
    enrollment_date: str
    skill_level: Optional[str] = None
    progress_notes: Optional[str] = None
    created_at: str
    # Computed fields
    lessons_completed: int = 0
    lessons_remaining: int = 0
    lessons_total: int = 0
    progress_percent: float = 0.0
    program_name: Optional[str] = None
    location_name: Optional[str] = None
    school_name: Optional[str] = None
    coach_name: Optional[str] = None
    # Certificate info
    certificate_eligible: bool = False
    certificate_status: Optional[str] = None  # pending, approved, issued
    certificate_id: Optional[str] = None
    certificate_issue_date: Optional[str] = None
    certificate_approved_by: Optional[str] = None

class CoachBase(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    specialization: Optional[str] = None
    photo_url: Optional[str] = None
    bio: Optional[str] = None
    status: str = "active"

class CoachCreate(CoachBase):
    pass

class CoachUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    specialization: Optional[str] = None
    photo_url: Optional[str] = None
    bio: Optional[str] = None
    status: Optional[str] = None

class CoachResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    specialization: Optional[str] = None
    photo_url: Optional[str] = None
    bio: Optional[str] = None
    status: str
    created_at: str

class ProgramBase(BaseModel):
    name: str
    description: Optional[str] = None
    total_lessons: int = 10
    duration_weeks: int = 10
    level: str = "beginner"  # beginner, intermediate, advanced
    coach_ids: List[str] = []
    certificate_enabled: bool = True

class ProgramCreate(ProgramBase):
    pass

class ProgramUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    total_lessons: Optional[int] = None
    duration_weeks: Optional[int] = None
    level: Optional[str] = None
    coach_ids: Optional[List[str]] = None
    certificate_enabled: Optional[bool] = None

class ProgramResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    description: Optional[str] = None
    total_lessons: int
    duration_weeks: int
    level: str
    coach_ids: List[str]
    certificate_enabled: bool
    created_at: str
    student_count: int = 0

class LocationBase(BaseModel):
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    capacity: int = 20
    coach_ids: List[str] = []
    status: str = "active"

class LocationCreate(LocationBase):
    pass

class LocationUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    capacity: Optional[int] = None
    coach_ids: Optional[List[str]] = None
    status: Optional[str] = None

class LocationResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    capacity: int
    coach_ids: List[str]
    status: str
    created_at: str
    student_count: int = 0

class LessonBase(BaseModel):
    student_id: str
    program_id: str
    coach_id: str
    location_id: str
    scheduled_date: str
    status: str = "scheduled"  # scheduled, completed, cancelled
    notes: Optional[str] = None
    lesson_number: int = 1

class LessonCreate(LessonBase):
    pass

class LessonUpdate(BaseModel):
    coach_id: Optional[str] = None
    location_id: Optional[str] = None
    scheduled_date: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class LessonResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    student_id: str
    program_id: str
    coach_id: str
    location_id: str
    scheduled_date: str
    status: str
    notes: Optional[str] = None
    lesson_number: int
    created_at: str
    completed_at: Optional[str] = None
    student_name: Optional[str] = None
    coach_name: Optional[str] = None
    program_name: Optional[str] = None
    location_name: Optional[str] = None

class ActivityLogBase(BaseModel):
    action: str
    entity_type: str
    entity_id: str
    details: Optional[str] = None
    user_id: str
    user_name: str

class ActivityLogResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    action: str
    entity_type: str
    entity_id: str
    details: Optional[str] = None
    user_id: str
    user_name: str
    created_at: str

class SettingsBase(BaseModel):
    logo_url: Optional[str] = None
    signature_url: Optional[str] = None
    academy_name: str = "Eswatini Seals Swim Academy"
    about_text: Optional[str] = None
    gallery_images: List[str] = []
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None

class SettingsUpdate(BaseModel):
    logo_url: Optional[str] = None
    signature_url: Optional[str] = None
    academy_name: Optional[str] = None
    about_text: Optional[str] = None
    gallery_images: Optional[List[str]] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None

class SettingsResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    logo_url: Optional[str] = None
    signature_url: Optional[str] = None
    academy_name: str
    about_text: Optional[str] = None
    gallery_images: List[str]
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    updated_at: str

# Certificate Models
class CertificateBase(BaseModel):
    student_id: str
    student_name: str
    program_id: str
    program_name: str
    coach_name: str
    location_name: str
    completion_date: str
    approved: bool = False
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None

class CertificateResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    student_id: str
    student_name: str
    program_id: str
    program_name: str
    coach_name: str
    location_name: str
    completion_date: str
    approved: bool
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None
    created_at: str

class NotificationBase(BaseModel):
    title: str
    message: str
    type: str = "info"  # info, warning, success, error
    read: bool = False
    user_id: Optional[str] = None  # None = broadcast to all

class NotificationResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    message: str
    type: str
    read: bool
    user_id: Optional[str] = None
    created_at: str

class DashboardStats(BaseModel):
    total_students: int
    active_students: int
    total_coaches: int
    total_programs: int
    total_locations: int
    lessons_today: int
    completed_programs: int
    upcoming_lessons: int

# ==================== NEW MODELS FOR ENHANCED FEATURES ====================

class BulkLessonCreate(BaseModel):
    student_id: str
    program_id: str
    coach_id: str
    location_id: str
    start_date: str
    lesson_count: int = 10
    interval_days: int = 7  # Default weekly

class EmailNotificationCreate(BaseModel):
    recipient_email: str
    recipient_name: str
    subject: str
    message: str
    notification_type: str = "reminder"  # reminder, progress, completion

class EmailNotificationResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    recipient_email: str
    recipient_name: str
    subject: str
    message: str
    notification_type: str
    sent: bool
    sent_at: Optional[str] = None
    created_at: str

class CalendarEvent(BaseModel):
    id: str
    title: str
    start: str
    end: str
    student_id: str
    student_name: str
    coach_id: str
    coach_name: str
    location_id: str
    location_name: str
    program_name: str
    lesson_number: int
    status: str
    color: str
    lessons_today: int
    completed_programs: int
    upcoming_lessons: int

# ==================== AUTH HELPERS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def get_role_level(role: str) -> int:
    """Get the permission level for a role"""
    return ROLES.get(role, {}).get("level", 0)

def has_permission(user_role: str, required_role: str) -> bool:
    """Check if user role has sufficient permissions"""
    return get_role_level(user_role) >= get_role_level(required_role)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        # Check if user is active
        if user.get("status") == "pending":
            raise HTTPException(status_code=403, detail="Account pending approval")
        if user.get("status") == "inactive":
            raise HTTPException(status_code=403, detail="Account is inactive")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user_optional(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[dict]:
    """Get current user but don't fail if not authenticated"""
    try:
        return await get_current_user(credentials)
    except:
        return None

async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

async def require_manager(current_user: dict = Depends(get_current_user)) -> dict:
    if not has_permission(current_user["role"], "manager"):
        raise HTTPException(status_code=403, detail="Manager access required")
    return current_user

async def require_coach(current_user: dict = Depends(get_current_user)) -> dict:
    if not has_permission(current_user["role"], "coach"):
        raise HTTPException(status_code=403, detail="Coach access required")
    return current_user

async def require_admin_or_coach(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] not in ["admin", "manager", "coach"]:
        raise HTTPException(status_code=403, detail="Admin, Manager or Coach access required")
    return current_user

async def log_activity(action: str, entity_type: str, entity_id: str, user: dict, details: str = None):
    log = {
        "id": str(uuid.uuid4()),
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "details": details,
        "user_id": user["id"],
        "user_name": user["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.activity_logs.insert_one(log)

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    """Admin-only registration for creating users"""
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "phone": user_data.phone,
        "role": user_data.role,
        "status": "active",  # Admin-created users are active
        "school_id": None,
        "assigned_students": [],
        "assigned_coach_id": None,
        "password_hash": get_password_hash(user_data.password),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    
    token = create_access_token({"sub": user_id, "role": user_data.role})
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            email=user_data.email,
            name=user_data.name,
            role=user_data.role,
            phone=user_data.phone,
            status="active",
            created_at=user["created_at"]
        )
    )

@api_router.post("/auth/self-register")
async def self_register(user_data: UserRegister):
    """Self-registration for parents/students - requires admin approval"""
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Only allow parent/student self-registration
    if user_data.role not in ["parent", "student"]:
        raise HTTPException(status_code=400, detail="Self-registration only available for parents/students")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "phone": user_data.phone,
        "role": user_data.role,
        "status": "pending",  # Requires admin approval
        "school_id": None,
        "assigned_students": [],
        "assigned_coach_id": None,
        "student_name": user_data.student_name,
        "student_age": user_data.student_age,
        "password_hash": get_password_hash(user_data.password),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    
    # Create notification for admin
    notification = {
        "id": str(uuid.uuid4()),
        "title": "New Registration Request",
        "message": f"{user_data.name} ({user_data.role}) has requested access. Please review and approve.",
        "type": "info",
        "read": False,
        "user_id": None,  # Broadcast to admins
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)
    
    return {"message": "Registration submitted. Awaiting admin approval.", "user_id": user_id}

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check user status
    if user.get("status") == "pending":
        raise HTTPException(status_code=403, detail="Account pending approval. Please wait for admin to approve your registration.")
    if user.get("status") == "inactive":
        raise HTTPException(status_code=403, detail="Account is inactive. Please contact administrator.")
    
    token = create_access_token({"sub": user["id"], "role": user["role"]})
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            email=user["email"],
            name=user["name"],
            role=user["role"],
            phone=user.get("phone"),
            status=user.get("status", "active"),
            school_id=user.get("school_id"),
            assigned_students=user.get("assigned_students", []),
            assigned_coach_id=user.get("assigned_coach_id"),
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user["name"],
        role=current_user["role"],
        phone=current_user.get("phone"),
        status=current_user.get("status", "active"),
        school_id=current_user.get("school_id"),
        assigned_students=current_user.get("assigned_students", []),
        assigned_coach_id=current_user.get("assigned_coach_id"),
        created_at=current_user["created_at"]
    )

# ==================== USER MANAGEMENT ENDPOINTS ====================

@api_router.get("/users")
async def get_users(
    status: Optional[str] = None,
    role: Optional[str] = None,
    current_user: dict = Depends(require_manager)
):
    """Get all users (manager+ access)"""
    query = {}
    if status:
        query["status"] = status
    if role:
        query["role"] = role
    
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(1000)
    return users

@api_router.get("/users/pending")
async def get_pending_users(current_user: dict = Depends(require_admin)):
    """Get users pending approval (admin only)"""
    users = await db.users.find({"status": "pending"}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(100)
    return users

@api_router.post("/users/{user_id}/approve")
async def approve_user(
    user_id: str,
    school_id: Optional[str] = None,
    assigned_coach_id: Optional[str] = None,
    current_user: dict = Depends(require_admin)
):
    """Approve a pending user registration"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = {"status": "active"}
    if school_id:
        update_data["school_id"] = school_id
    if assigned_coach_id:
        update_data["assigned_coach_id"] = assigned_coach_id
    
    await db.users.update_one({"id": user_id}, {"$set": update_data})
    
    # Notify user
    notification = {
        "id": str(uuid.uuid4()),
        "title": "Account Approved! 🎉",
        "message": "Your account has been approved. You can now log in to the system.",
        "type": "success",
        "read": False,
        "user_id": user_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)
    
    await log_activity("approved", "user", user_id, current_user, f"Approved user {user['name']}")
    
    return {"message": "User approved successfully"}

@api_router.post("/users/{user_id}/reject")
async def reject_user(user_id: str, current_user: dict = Depends(require_admin)):
    """Reject a pending user registration"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"id": user_id}, {"$set": {"status": "rejected"}})
    
    await log_activity("rejected", "user", user_id, current_user, f"Rejected user {user['name']}")
    
    return {"message": "User rejected"}

@api_router.put("/users/{user_id}")
async def update_user(
    user_id: str,
    user_update: UserUpdate,
    current_user: dict = Depends(require_admin)
):
    """Update user details (admin only)"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = {k: v for k, v in user_update.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"id": user_id}, {"$set": update_data})
    
    await log_activity("updated", "user", user_id, current_user, f"Updated user {user['name']}")
    
    return {"message": "User updated successfully"}

@api_router.post("/users/{user_id}/reset-password")
async def reset_user_password(
    user_id: str,
    password_data: PasswordReset,
    current_user: dict = Depends(require_admin)
):
    """Reset a user's password (admin only)"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_hash = get_password_hash(password_data.new_password)
    await db.users.update_one({"id": user_id}, {"$set": {"password_hash": new_hash}})
    
    await log_activity("reset_password", "user", user_id, current_user, f"Reset password for {user['name']}")
    
    return {"message": "Password reset successfully"}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(require_admin)):
    """Delete a user (admin only)"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user["id"] == current_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    await db.users.delete_one({"id": user_id})
    
    await log_activity("deleted", "user", user_id, current_user, f"Deleted user {user['name']}")
    
    return {"message": "User deleted successfully"}

# ==================== STUDENTS ENDPOINTS ====================

# Helper function to calculate age from date of birth
def calculate_age(date_of_birth: str) -> int:
    if not date_of_birth:
        return 0
    try:
        dob = datetime.strptime(date_of_birth, "%Y-%m-%d")
        today = datetime.now()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        return max(0, age)
    except:
        return 0

# Helper to build student response with all computed fields
async def build_student_response(student: dict) -> dict:
    program = await db.programs.find_one({"id": student["program_id"]}, {"_id": 0})
    location = await db.locations.find_one({"id": student["location_id"]}, {"_id": 0})
    school = await db.schools.find_one({"id": student.get("school_id")}, {"_id": 0}) if student.get("school_id") else None
    coach = await db.coaches.find_one({"id": student.get("assigned_coach_id")}, {"_id": 0}) if student.get("assigned_coach_id") else None
    
    lessons_completed = await db.lessons.count_documents({"student_id": student["id"], "status": "completed"})
    total_lessons = student.get("lesson_package") or (program["total_lessons"] if program else 10)
    lessons_remaining = max(0, total_lessons - lessons_completed)
    progress = (lessons_completed / total_lessons * 100) if total_lessons > 0 else 0
    
    # Certificate status
    certificate = await db.certificates.find_one({"student_id": student["id"]}, {"_id": 0})
    certificate_eligible = progress >= 100
    
    # Compute name from first_name + last_name
    first_name = student.get("first_name", "")
    last_name = student.get("last_name", "")
    name = f"{first_name} {last_name}".strip() or student.get("name", "Unknown")
    
    # Calculate age from date_of_birth
    age = calculate_age(student.get("date_of_birth")) if student.get("date_of_birth") else student.get("age", 0)
    
    return {
        **student,
        "name": name,
        "first_name": first_name or name.split()[0] if name else "",
        "last_name": last_name or " ".join(name.split()[1:]) if name and len(name.split()) > 1 else "",
        "age": age,
        "lessons_completed": lessons_completed,
        "lessons_remaining": lessons_remaining,
        "lessons_total": total_lessons,
        "progress_percent": round(progress, 1),
        "program_name": program["name"] if program else None,
        "location_name": location["name"] if location else None,
        "school_name": school["name"] if school else None,
        "coach_name": coach["name"] if coach else None,
        "certificate_eligible": certificate_eligible,
        "certificate_status": certificate.get("approved") and "approved" or "pending" if certificate else None,
        "certificate_id": certificate.get("id") if certificate else None,
        "certificate_issue_date": certificate.get("approved_at") if certificate and certificate.get("approved") else None,
        "certificate_approved_by": certificate.get("approved_by") if certificate else None,
    }

@api_router.get("/students")
async def get_students(
    status: Optional[str] = None,
    program_id: Optional[str] = None,
    location_id: Optional[str] = None,
    school_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get students with role-based filtering"""
    query = {}
    if status:
        query["status"] = status
    if program_id:
        query["program_id"] = program_id
    if location_id:
        query["location_id"] = location_id
    if school_id:
        query["school_id"] = school_id
    
    user_role = current_user.get("role", "viewer")
    
    # Role-based filtering
    if user_role == "parent":
        # Parents only see their linked students
        query["linked_parent_account_id"] = current_user["id"]
    elif user_role == "student":
        # Students only see themselves (if they have a student record)
        query["linked_parent_account_id"] = current_user["id"]
    elif user_role == "coach":
        # Coaches see only assigned students
        query["assigned_coach_id"] = current_user.get("id")
    elif user_role == "viewer":
        # Viewers get limited data (no personal info) - handle at response level
        pass
    # Admin and Manager get full access - no additional filtering
    
    students = await db.students.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for s in students:
        student_data = await build_student_response(s)
        
        # Remove sensitive data for viewers
        if user_role == "viewer":
            student_data.pop("guardian_name", None)
            student_data.pop("guardian_primary_phone", None)
            student_data.pop("guardian_secondary_phone", None)
            student_data.pop("guardian_email", None)
            student_data.pop("progress_notes", None)
        
        result.append(student_data)
    
    return result

@api_router.get("/students/{student_id}")
async def get_student(student_id: str, current_user: dict = Depends(get_current_user)):
    """Get single student with role-based access control"""
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    user_role = current_user.get("role", "viewer")
    
    # Access control
    if user_role == "parent":
        if student.get("linked_parent_account_id") != current_user["id"]:
            raise HTTPException(status_code=403, detail="Access denied - not your child")
    elif user_role == "student":
        if student.get("linked_parent_account_id") != current_user["id"]:
            raise HTTPException(status_code=403, detail="Access denied")
    elif user_role == "coach":
        if student.get("assigned_coach_id") != current_user.get("id"):
            raise HTTPException(status_code=403, detail="Access denied - not assigned to you")
    elif user_role == "viewer":
        # Viewers can view but with limited data
        pass
    # Admin and Manager have full access
    
    student_data = await build_student_response(student)
    
    # Remove sensitive data for viewers
    if user_role == "viewer":
        student_data.pop("guardian_name", None)
        student_data.pop("guardian_primary_phone", None)
        student_data.pop("guardian_secondary_phone", None)
        student_data.pop("guardian_email", None)
        student_data.pop("progress_notes", None)
    
    return student_data

@api_router.post("/students")
async def create_student(student_data: StudentCreate, current_user: dict = Depends(require_manager)):
    """Create a new student (Manager+ access)"""
    student_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    # Compute name for backward compatibility
    name = f"{student_data.first_name} {student_data.last_name}".strip()
    
    student = {
        "id": student_id,
        **student_data.model_dump(),
        "name": name,  # Store combined name for compatibility
        "enrollment_date": student_data.enrollment_date or now.split("T")[0],
        "created_at": now
    }
    await db.students.insert_one(student)
    
    # Create initial lessons for the student
    program = await db.programs.find_one({"id": student_data.program_id}, {"_id": 0})
    total_lessons = student_data.lesson_package or (program["total_lessons"] if program else 10)
    coach_id = student_data.assigned_coach_id or (program["coach_ids"][0] if program and program.get("coach_ids") else None)
    
    if coach_id:
        for i in range(total_lessons):
            lesson_date = datetime.now(timezone.utc) + timedelta(weeks=i)
            lesson = {
                "id": str(uuid.uuid4()),
                "student_id": student_id,
                "program_id": student_data.program_id,
                "coach_id": coach_id,
                "location_id": student_data.location_id,
                "scheduled_date": lesson_date.strftime("%Y-%m-%d"),
                "status": "scheduled",
                "lesson_number": i + 1,
                "created_at": now
            }
            await db.lessons.insert_one(lesson)
    
    await log_activity("created", "student", student_id, current_user, f"Created student: {name}")
    
    return await build_student_response(student)

@api_router.put("/students/{student_id}", response_model=StudentResponse)
async def update_student(student_id: str, student_data: StudentUpdate, current_user: dict = Depends(require_admin_or_coach)):
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    update_data = {k: v for k, v in student_data.model_dump().items() if v is not None}
    if update_data:
        await db.students.update_one({"id": student_id}, {"$set": update_data})
    
    await log_activity("updated", "student", student_id, current_user, f"Updated student: {student['name']}")
    
    updated = await db.students.find_one({"id": student_id}, {"_id": 0})
    program = await db.programs.find_one({"id": updated["program_id"]}, {"_id": 0})
    location = await db.locations.find_one({"id": updated["location_id"]}, {"_id": 0})
    
    lessons_completed = await db.lessons.count_documents({"student_id": student_id, "status": "completed"})
    total_lessons = program["total_lessons"] if program else 10
    progress = (lessons_completed / total_lessons * 100) if total_lessons > 0 else 0
    
    return StudentResponse(
        **updated,
        lessons_completed=lessons_completed,
        lessons_total=total_lessons,
        progress_percent=round(progress, 1),
        program_name=program["name"] if program else None,
        location_name=location["name"] if location else None
    )

@api_router.delete("/students/{student_id}")
async def delete_student(student_id: str, current_user: dict = Depends(require_admin)):
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    await db.students.delete_one({"id": student_id})
    await db.lessons.delete_many({"student_id": student_id})
    
    await log_activity("deleted", "student", student_id, current_user, f"Deleted student: {student['name']}")
    
    return {"message": "Student deleted successfully"}

# ==================== COACHES ENDPOINTS ====================

@api_router.get("/coaches", response_model=List[CoachResponse])
async def get_coaches(status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if status:
        query["status"] = status
    coaches = await db.coaches.find(query, {"_id": 0}).to_list(100)
    return [CoachResponse(**c) for c in coaches]

@api_router.get("/coaches/{coach_id}", response_model=CoachResponse)
async def get_coach(coach_id: str, current_user: dict = Depends(get_current_user)):
    coach = await db.coaches.find_one({"id": coach_id}, {"_id": 0})
    if not coach:
        raise HTTPException(status_code=404, detail="Coach not found")
    return CoachResponse(**coach)

@api_router.post("/coaches", response_model=CoachResponse)
async def create_coach(coach_data: CoachCreate, current_user: dict = Depends(require_admin)):
    coach_id = str(uuid.uuid4())
    coach = {
        "id": coach_id,
        **coach_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.coaches.insert_one(coach)
    await log_activity("created", "coach", coach_id, current_user, f"Created coach: {coach_data.name}")
    return CoachResponse(**coach)

@api_router.put("/coaches/{coach_id}", response_model=CoachResponse)
async def update_coach(coach_id: str, coach_data: CoachUpdate, current_user: dict = Depends(require_admin)):
    coach = await db.coaches.find_one({"id": coach_id}, {"_id": 0})
    if not coach:
        raise HTTPException(status_code=404, detail="Coach not found")
    
    update_data = {k: v for k, v in coach_data.model_dump().items() if v is not None}
    if update_data:
        await db.coaches.update_one({"id": coach_id}, {"$set": update_data})
    
    await log_activity("updated", "coach", coach_id, current_user, f"Updated coach: {coach['name']}")
    updated = await db.coaches.find_one({"id": coach_id}, {"_id": 0})
    return CoachResponse(**updated)

@api_router.delete("/coaches/{coach_id}")
async def delete_coach(coach_id: str, current_user: dict = Depends(require_admin)):
    coach = await db.coaches.find_one({"id": coach_id}, {"_id": 0})
    if not coach:
        raise HTTPException(status_code=404, detail="Coach not found")
    
    await db.coaches.delete_one({"id": coach_id})
    await log_activity("deleted", "coach", coach_id, current_user, f"Deleted coach: {coach['name']}")
    return {"message": "Coach deleted successfully"}

# ==================== PROGRAMS ENDPOINTS ====================

@api_router.get("/programs", response_model=List[ProgramResponse])
async def get_programs(current_user: dict = Depends(get_current_user)):
    programs = await db.programs.find({}, {"_id": 0}).to_list(100)
    result = []
    for p in programs:
        student_count = await db.students.count_documents({"program_id": p["id"]})
        result.append(ProgramResponse(**p, student_count=student_count))
    return result

@api_router.get("/programs/{program_id}", response_model=ProgramResponse)
async def get_program(program_id: str, current_user: dict = Depends(get_current_user)):
    program = await db.programs.find_one({"id": program_id}, {"_id": 0})
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    student_count = await db.students.count_documents({"program_id": program_id})
    return ProgramResponse(**program, student_count=student_count)

@api_router.post("/programs", response_model=ProgramResponse)
async def create_program(program_data: ProgramCreate, current_user: dict = Depends(require_admin)):
    program_id = str(uuid.uuid4())
    program = {
        "id": program_id,
        **program_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.programs.insert_one(program)
    await log_activity("created", "program", program_id, current_user, f"Created program: {program_data.name}")
    return ProgramResponse(**program, student_count=0)

@api_router.put("/programs/{program_id}", response_model=ProgramResponse)
async def update_program(program_id: str, program_data: ProgramUpdate, current_user: dict = Depends(require_admin)):
    program = await db.programs.find_one({"id": program_id}, {"_id": 0})
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    
    update_data = {k: v for k, v in program_data.model_dump().items() if v is not None}
    if update_data:
        await db.programs.update_one({"id": program_id}, {"$set": update_data})
    
    await log_activity("updated", "program", program_id, current_user, f"Updated program: {program['name']}")
    updated = await db.programs.find_one({"id": program_id}, {"_id": 0})
    student_count = await db.students.count_documents({"program_id": program_id})
    return ProgramResponse(**updated, student_count=student_count)

@api_router.delete("/programs/{program_id}")
async def delete_program(program_id: str, current_user: dict = Depends(require_admin)):
    program = await db.programs.find_one({"id": program_id}, {"_id": 0})
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    
    await db.programs.delete_one({"id": program_id})
    await log_activity("deleted", "program", program_id, current_user, f"Deleted program: {program['name']}")
    return {"message": "Program deleted successfully"}

# ==================== LOCATIONS ENDPOINTS ====================

@api_router.get("/locations", response_model=List[LocationResponse])
async def get_locations(status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if status:
        query["status"] = status
    locations = await db.locations.find(query, {"_id": 0}).to_list(100)
    result = []
    for l in locations:
        student_count = await db.students.count_documents({"location_id": l["id"]})
        result.append(LocationResponse(**l, student_count=student_count))
    return result

@api_router.get("/locations/{location_id}", response_model=LocationResponse)
async def get_location(location_id: str, current_user: dict = Depends(get_current_user)):
    location = await db.locations.find_one({"id": location_id}, {"_id": 0})
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    student_count = await db.students.count_documents({"location_id": location_id})
    return LocationResponse(**location, student_count=student_count)

@api_router.post("/locations", response_model=LocationResponse)
async def create_location(location_data: LocationCreate, current_user: dict = Depends(require_admin)):
    location_id = str(uuid.uuid4())
    location = {
        "id": location_id,
        **location_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.locations.insert_one(location)
    await log_activity("created", "location", location_id, current_user, f"Created location: {location_data.name}")
    return LocationResponse(**location, student_count=0)

@api_router.put("/locations/{location_id}", response_model=LocationResponse)
async def update_location(location_id: str, location_data: LocationUpdate, current_user: dict = Depends(require_admin)):
    location = await db.locations.find_one({"id": location_id}, {"_id": 0})
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    
    update_data = {k: v for k, v in location_data.model_dump().items() if v is not None}
    if update_data:
        await db.locations.update_one({"id": location_id}, {"$set": update_data})
    
    await log_activity("updated", "location", location_id, current_user, f"Updated location: {location['name']}")
    updated = await db.locations.find_one({"id": location_id}, {"_id": 0})
    student_count = await db.students.count_documents({"location_id": location_id})
    return LocationResponse(**updated, student_count=student_count)

@api_router.delete("/locations/{location_id}")
async def delete_location(location_id: str, current_user: dict = Depends(require_admin)):
    location = await db.locations.find_one({"id": location_id}, {"_id": 0})
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    
    await db.locations.delete_one({"id": location_id})
    await log_activity("deleted", "location", location_id, current_user, f"Deleted location: {location['name']}")
    return {"message": "Location deleted successfully"}

# ==================== LESSONS ENDPOINTS ====================

@api_router.get("/lessons", response_model=List[LessonResponse])
async def get_lessons(
    student_id: Optional[str] = None,
    coach_id: Optional[str] = None,
    status: Optional[str] = None,
    date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if student_id:
        query["student_id"] = student_id
    if coach_id:
        query["coach_id"] = coach_id
    if status:
        query["status"] = status
    if date:
        query["scheduled_date"] = date
    
    lessons = await db.lessons.find(query, {"_id": 0}).sort("scheduled_date", 1).to_list(1000)
    
    # Enrich with names
    students = {s["id"]: s["name"] for s in await db.students.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    coaches = {c["id"]: c["name"] for c in await db.coaches.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    programs = {p["id"]: p["name"] for p in await db.programs.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    locations = {l["id"]: l["name"] for l in await db.locations.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    
    result = []
    for l in lessons:
        result.append(LessonResponse(
            **l,
            student_name=students.get(l["student_id"]),
            coach_name=coaches.get(l["coach_id"]),
            program_name=programs.get(l["program_id"]),
            location_name=locations.get(l["location_id"])
        ))
    
    return result

@api_router.get("/lessons/{lesson_id}", response_model=LessonResponse)
async def get_lesson(lesson_id: str, current_user: dict = Depends(get_current_user)):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    student = await db.students.find_one({"id": lesson["student_id"]}, {"_id": 0})
    coach = await db.coaches.find_one({"id": lesson["coach_id"]}, {"_id": 0})
    program = await db.programs.find_one({"id": lesson["program_id"]}, {"_id": 0})
    location = await db.locations.find_one({"id": lesson["location_id"]}, {"_id": 0})
    
    return LessonResponse(
        **lesson,
        student_name=student["name"] if student else None,
        coach_name=coach["name"] if coach else None,
        program_name=program["name"] if program else None,
        location_name=location["name"] if location else None
    )

@api_router.post("/lessons", response_model=LessonResponse)
async def create_lesson(lesson_data: LessonCreate, current_user: dict = Depends(require_admin_or_coach)):
    lesson_id = str(uuid.uuid4())
    lesson = {
        "id": lesson_id,
        **lesson_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.lessons.insert_one(lesson)
    await log_activity("created", "lesson", lesson_id, current_user, f"Created lesson #{lesson_data.lesson_number}")
    
    student = await db.students.find_one({"id": lesson_data.student_id}, {"_id": 0})
    coach = await db.coaches.find_one({"id": lesson_data.coach_id}, {"_id": 0})
    
    return LessonResponse(
        **lesson,
        student_name=student["name"] if student else None,
        coach_name=coach["name"] if coach else None
    )

@api_router.put("/lessons/{lesson_id}", response_model=LessonResponse)
async def update_lesson(lesson_id: str, lesson_data: LessonUpdate, current_user: dict = Depends(require_admin_or_coach)):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    update_data = {k: v for k, v in lesson_data.model_dump().items() if v is not None}
    if update_data:
        await db.lessons.update_one({"id": lesson_id}, {"$set": update_data})
    
    await log_activity("updated", "lesson", lesson_id, current_user, f"Updated lesson #{lesson['lesson_number']}")
    updated = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    
    student = await db.students.find_one({"id": updated["student_id"]}, {"_id": 0})
    coach = await db.coaches.find_one({"id": updated["coach_id"]}, {"_id": 0})
    program = await db.programs.find_one({"id": updated["program_id"]}, {"_id": 0})
    location = await db.locations.find_one({"id": updated["location_id"]}, {"_id": 0})
    
    return LessonResponse(
        **updated,
        student_name=student["name"] if student else None,
        coach_name=coach["name"] if coach else None,
        program_name=program["name"] if program else None,
        location_name=location["name"] if location else None
    )

@api_router.post("/lessons/{lesson_id}/complete", response_model=LessonResponse)
async def complete_lesson(lesson_id: str, notes: Optional[str] = None, current_user: dict = Depends(require_admin_or_coach)):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    update_data = {
        "status": "completed",
        "completed_at": datetime.now(timezone.utc).isoformat()
    }
    if notes:
        update_data["notes"] = notes
    
    await db.lessons.update_one({"id": lesson_id}, {"$set": update_data})
    await log_activity("completed", "lesson", lesson_id, current_user, f"Completed lesson #{lesson['lesson_number']}")
    
    # Create notification
    student = await db.students.find_one({"id": lesson["student_id"]}, {"_id": 0})
    if student:
        notification = {
            "id": str(uuid.uuid4()),
            "title": "Lesson Completed",
            "message": f"Lesson #{lesson['lesson_number']} completed for {student['name']}",
            "type": "success",
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.notifications.insert_one(notification)
    
    updated = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    coach = await db.coaches.find_one({"id": updated["coach_id"]}, {"_id": 0})
    
    return LessonResponse(
        **updated,
        student_name=student["name"] if student else None,
        coach_name=coach["name"] if coach else None
    )

@api_router.delete("/lessons/{lesson_id}")
async def delete_lesson(lesson_id: str, current_user: dict = Depends(require_admin)):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    await db.lessons.delete_one({"id": lesson_id})
    await log_activity("deleted", "lesson", lesson_id, current_user, f"Deleted lesson #{lesson['lesson_number']}")
    return {"message": "Lesson deleted successfully"}

# ==================== DASHBOARD ENDPOINTS ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Get dashboard stats - role-based data"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    user_role = current_user.get("role", "viewer")
    
    # Base stats for all roles
    total_students = await db.students.count_documents({})
    active_students = await db.students.count_documents({"status": "active"})
    total_coaches = await db.coaches.count_documents({})
    total_programs = await db.programs.count_documents({})
    total_locations = await db.locations.count_documents({})
    lessons_today = await db.lessons.count_documents({"scheduled_date": today})
    
    # Count completed programs (students with 100% progress)
    completed_programs = 0
    students = await db.students.find({}, {"_id": 0, "id": 1, "program_id": 1, "assigned_coach_id": 1}).to_list(1000)
    programs = {p["id"]: p["total_lessons"] for p in await db.programs.find({}, {"_id": 0, "id": 1, "total_lessons": 1}).to_list(100)}
    
    for s in students:
        completed = await db.lessons.count_documents({"student_id": s["id"], "status": "completed"})
        total = programs.get(s["program_id"], 10)
        if completed >= total:
            completed_programs += 1
    
    upcoming_lessons = await db.lessons.count_documents({
        "scheduled_date": {"$gte": today},
        "status": "scheduled"
    })
    
    base_stats = {
        "total_students": total_students,
        "active_students": active_students,
        "total_coaches": total_coaches,
        "total_programs": total_programs,
        "total_locations": total_locations,
        "lessons_today": lessons_today,
        "completed_programs": completed_programs,
        "upcoming_lessons": upcoming_lessons,
        "role": user_role
    }
    
    # Coach-specific dashboard data
    if user_role == "coach":
        # Find coach record by email
        coach = await db.coaches.find_one({"email": current_user["email"]}, {"_id": 0})
        coach_id = coach["id"] if coach else None
        
        if coach_id:
            # Assigned students
            assigned_students = await db.students.find(
                {"assigned_coach_id": coach_id}, 
                {"_id": 0}
            ).to_list(100)
            
            base_stats["assigned_students_count"] = len(assigned_students)
            base_stats["assigned_students"] = []
            
            for s in assigned_students:
                student_data = await build_student_response(s)
                # Remove sensitive parent data for coach view
                student_data.pop("guardian_email", None)
                student_data.pop("guardian_secondary_phone", None)
                base_stats["assigned_students"].append(student_data)
            
            # Today's lessons for this coach
            coach_lessons_today = await db.lessons.find(
                {"coach_id": coach_id, "scheduled_date": today},
                {"_id": 0}
            ).to_list(50)
            base_stats["my_lessons_today"] = coach_lessons_today
            
            # Certificates pending for assigned students
            student_ids = [s["id"] for s in assigned_students]
            pending_certs = await db.certificates.count_documents({
                "student_id": {"$in": student_ids},
                "approved": False
            })
            base_stats["pending_certificates"] = pending_certs
    
    # Parent-specific dashboard data
    elif user_role == "parent":
        # Get linked students
        my_students = await db.students.find(
            {"linked_parent_account_id": current_user["id"]},
            {"_id": 0}
        ).to_list(10)
        
        base_stats["my_children"] = []
        for s in my_students:
            student_data = await build_student_response(s)
            base_stats["my_children"].append(student_data)
        
        base_stats["total_students"] = len(my_students)
    
    # Viewer dashboard - aggregate only, no personal data
    elif user_role == "viewer":
        # Only counts, no detailed data
        base_stats = {
            "total_students": total_students,
            "active_students": active_students,
            "total_coaches": total_coaches,
            "total_programs": total_programs,
            "total_locations": total_locations,
            "completed_programs": completed_programs,
            "role": user_role
        }
    
    return base_stats

# ==================== ACTIVITY LOGS ENDPOINTS ====================

@api_router.get("/activity-logs", response_model=List[ActivityLogResponse])
async def get_activity_logs(
    entity_type: Optional[str] = None,
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if entity_type:
        query["entity_type"] = entity_type
    
    logs = await db.activity_logs.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return [ActivityLogResponse(**log) for log in logs]

# ==================== NOTIFICATIONS ENDPOINTS ====================

@api_router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(unread_only: bool = False, current_user: dict = Depends(get_current_user)):
    query = {"$or": [{"user_id": None}, {"user_id": current_user["id"]}]}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return [NotificationResponse(**n) for n in notifications]

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, current_user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": notification_id}, {"$set": {"read": True}})
    return {"message": "Notification marked as read"}

@api_router.put("/notifications/read-all")
async def mark_all_notifications_read(current_user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"$or": [{"user_id": None}, {"user_id": current_user["id"]}]},
        {"$set": {"read": True}}
    )
    return {"message": "All notifications marked as read"}

# ==================== SETTINGS ENDPOINTS ====================

@api_router.get("/settings", response_model=SettingsResponse)
async def get_settings(current_user: dict = Depends(get_current_user)):
    settings = await db.settings.find_one({}, {"_id": 0})
    if not settings:
        # Create default settings
        settings = {
            "id": str(uuid.uuid4()),
            "logo_url": None,
            "academy_name": "Eswatini Seals Swim Academy",
            "about_text": "Welcome to Eswatini Seals Swim Academy, where we develop confident swimmers through professional instruction and a passion for aquatic excellence.",
            "gallery_images": [],
            "contact_email": "info@eswatiniseals.com",
            "contact_phone": "+268 7600 0000",
            "address": "Mbabane, Eswatini",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.settings.insert_one(settings)
    return SettingsResponse(**settings)

@api_router.put("/settings", response_model=SettingsResponse)
async def update_settings(settings_data: SettingsUpdate, current_user: dict = Depends(require_admin)):
    settings = await db.settings.find_one({}, {"_id": 0})
    if not settings:
        settings_id = str(uuid.uuid4())
        settings = {
            "id": settings_id,
            "logo_url": None,
            "academy_name": "Eswatini Seals Swim Academy",
            "about_text": "",
            "gallery_images": [],
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.settings.insert_one(settings)
    
    update_data = {k: v for k, v in settings_data.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.settings.update_one({}, {"$set": update_data})
    await log_activity("updated", "settings", settings["id"], current_user, "Updated academy settings")
    
    updated = await db.settings.find_one({}, {"_id": 0})
    return SettingsResponse(**updated)

# ==================== REPORTS ENDPOINTS ====================

@api_router.get("/reports/students/csv")
async def export_students_csv(current_user: dict = Depends(require_admin_or_coach)):
    students = await db.students.find({}, {"_id": 0}).to_list(1000)
    programs = {p["id"]: p["name"] for p in await db.programs.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    locations = {l["id"]: l["name"] for l in await db.locations.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Name", "Age", "Email", "Phone", "Guardian", "Program", "Location", "Status", "Enrollment Date"])
    
    for s in students:
        writer.writerow([
            s["name"], s["age"], s.get("email", ""), s.get("phone", ""),
            s.get("guardian_name", ""), programs.get(s["program_id"], ""),
            locations.get(s["location_id"], ""), s["status"], s["enrollment_date"]
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=students_report.csv"}
    )

@api_router.get("/reports/lessons/csv")
async def export_lessons_csv(current_user: dict = Depends(require_admin_or_coach)):
    lessons = await db.lessons.find({}, {"_id": 0}).to_list(10000)
    students = {s["id"]: s["name"] for s in await db.students.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    coaches = {c["id"]: c["name"] for c in await db.coaches.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    programs = {p["id"]: p["name"] for p in await db.programs.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Student", "Program", "Coach", "Lesson #", "Date", "Status", "Notes"])
    
    for l in lessons:
        writer.writerow([
            students.get(l["student_id"], ""), programs.get(l["program_id"], ""),
            coaches.get(l["coach_id"], ""), l["lesson_number"],
            l["scheduled_date"], l["status"], l.get("notes", "")
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=lessons_report.csv"}
    )

@api_router.get("/reports/students/pdf")
async def export_students_pdf(current_user: dict = Depends(require_admin_or_coach)):
    students = await db.students.find({}, {"_id": 0}).to_list(1000)
    programs = {p["id"]: p["name"] for p in await db.programs.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    locations = {l["id"]: l["name"] for l in await db.locations.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4))
    styles = getSampleStyleSheet()
    elements = []
    
    # Title
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=18, alignment=1)
    elements.append(Paragraph("Eswatini Seals Swim Academy - Students Report", title_style))
    elements.append(Spacer(1, 0.5*inch))
    
    # Table data
    data = [["Name", "Age", "Program", "Location", "Status", "Enrollment"]]
    for s in students:
        data.append([
            s["name"], str(s["age"]), programs.get(s["program_id"], ""),
            locations.get(s["location_id"], ""), s["status"], s["enrollment_date"]
        ])
    
    table = Table(data)
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.Color(0, 0.41, 0.58)),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 12),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.white),
        ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -1), 10),
        ('GRID', (0, 0), (-1, -1), 1, colors.Color(0.8, 0.8, 0.8)),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.Color(0.95, 0.95, 0.95)]),
    ]))
    elements.append(table)
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=students_report.pdf"}
    )

# ==================== CERTIFICATE ENDPOINTS ====================

@api_router.get("/certificates")
async def get_all_certificates(
    approved: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get all certificates, optionally filtered by approval status"""
    query = {}
    if approved is not None:
        query["approved"] = approved
    
    certificates = await db.certificates.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return certificates

@api_router.get("/students/{student_id}/certificate-status")
async def get_certificate_status(student_id: str, current_user: dict = Depends(get_current_user)):
    """Check if a student has a certificate and its approval status"""
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    program = await db.programs.find_one({"id": student["program_id"]}, {"_id": 0})
    if not program or not program.get("certificate_enabled", True):
        return {"eligible": False, "reason": "Certificate not available for this program"}
    
    # Check if student completed the program
    completed = await db.lessons.count_documents({"student_id": student_id, "status": "completed"})
    if completed < program["total_lessons"]:
        return {"eligible": False, "reason": "Student has not completed the program yet", "completed": completed, "total": program["total_lessons"]}
    
    # Check if certificate exists
    certificate = await db.certificates.find_one({"student_id": student_id}, {"_id": 0})
    if certificate:
        return {"eligible": True, "certificate": certificate}
    
    # Create certificate record (not approved yet)
    # Get coach name from most recent completed lesson
    last_lesson = await db.lessons.find_one(
        {"student_id": student_id, "status": "completed"},
        {"_id": 0},
        sort=[("scheduled_date", -1)]
    )
    coach_name = last_lesson.get("coach_name", "Academy Coach") if last_lesson else "Academy Coach"
    
    location = await db.locations.find_one({"id": student["location_id"]}, {"_id": 0})
    location_name = location["name"] if location else "Academy Location"
    
    certificate_data = {
        "id": str(uuid.uuid4()),
        "student_id": student_id,
        "student_name": student["name"],
        "program_id": student["program_id"],
        "program_name": program["name"],
        "coach_name": coach_name,
        "location_name": location_name,
        "completion_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "approved": False,
        "approved_by": None,
        "approved_at": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.certificates.insert_one(certificate_data)
    
    return {"eligible": True, "certificate": certificate_data}

@api_router.post("/certificates/{certificate_id}/approve")
async def approve_certificate(certificate_id: str, current_user: dict = Depends(get_current_user)):
    """Approve a certificate (admin only)"""
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only admins can approve certificates")
    
    certificate = await db.certificates.find_one({"id": certificate_id})
    if not certificate:
        raise HTTPException(status_code=404, detail="Certificate not found")
    
    await db.certificates.update_one(
        {"id": certificate_id},
        {"$set": {
            "approved": True,
            "approved_by": current_user["name"],
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Create notification for student
    student = await db.students.find_one({"id": certificate["student_id"]}, {"_id": 0})
    if student:
        notification = {
            "id": str(uuid.uuid4()),
            "title": "Certificate Approved! 🎉",
            "message": f"Your certificate for {certificate['program_name']} has been approved. You can now download it.",
            "type": "success",
            "read": False,
            "user_id": None,  # Broadcast
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.notifications.insert_one(notification)
    
    await log_activity("approved", "certificate", certificate_id, current_user, f"Approved certificate for {certificate['student_name']}")
    
    return {"message": "Certificate approved successfully"}

@api_router.post("/certificates/{certificate_id}/revoke")
async def revoke_certificate(certificate_id: str, current_user: dict = Depends(get_current_user)):
    """Revoke certificate approval (admin only)"""
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only admins can revoke certificates")
    
    certificate = await db.certificates.find_one({"id": certificate_id})
    if not certificate:
        raise HTTPException(status_code=404, detail="Certificate not found")
    
    await db.certificates.update_one(
        {"id": certificate_id},
        {"$set": {
            "approved": False,
            "approved_by": None,
            "approved_at": None
        }}
    )
    
    await log_activity("revoked", "certificate", certificate_id, current_user, f"Revoked certificate for {certificate['student_name']}")
    
    return {"message": "Certificate approval revoked"}

@api_router.get("/students/{student_id}/certificate")
async def generate_certificate(student_id: str, current_user: dict = Depends(get_current_user)):
    """Generate and download certificate PDF (only if approved)"""
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    program = await db.programs.find_one({"id": student["program_id"]}, {"_id": 0})
    if not program or not program.get("certificate_enabled", True):
        raise HTTPException(status_code=400, detail="Certificate not available for this program")
    
    # Check if student completed the program
    completed = await db.lessons.count_documents({"student_id": student_id, "status": "completed"})
    if completed < program["total_lessons"]:
        raise HTTPException(status_code=400, detail="Student has not completed the program yet")
    
    # Check certificate approval status
    certificate = await db.certificates.find_one({"student_id": student_id}, {"_id": 0})
    if not certificate:
        raise HTTPException(status_code=400, detail="Certificate record not found")
    
    if not certificate.get("approved", False):
        raise HTTPException(status_code=403, detail="Certificate not yet approved by admin")
    
    # Get settings for logo and signature
    settings = await db.settings.find_one({}, {"_id": 0})
    
    # Get location
    location = await db.locations.find_one({"id": student["location_id"]}, {"_id": 0})
    location_name = location["name"] if location else certificate.get("location_name", "Academy Location")
    
    # Get enrollment date and completion date
    enrollment_date = student.get("enrollment_date", "N/A")
    completion_date = certificate.get("completion_date", datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), topMargin=0.5*inch, bottomMargin=0.5*inch)
    styles = getSampleStyleSheet()
    elements = []
    
    # Custom styles
    title_style = ParagraphStyle(
        'CertTitle', 
        parent=styles['Title'], 
        fontSize=32, 
        alignment=1, 
        spaceAfter=10, 
        textColor=colors.Color(0, 0.41, 0.58),
        fontName='Helvetica-Bold'
    )
    subtitle_style = ParagraphStyle(
        'CertSubtitle', 
        parent=styles['Normal'], 
        fontSize=16, 
        alignment=1, 
        spaceAfter=15,
        textColor=colors.Color(0.3, 0.3, 0.3)
    )
    name_style = ParagraphStyle(
        'CertName', 
        parent=styles['Normal'], 
        fontSize=28, 
        alignment=1, 
        spaceAfter=15, 
        textColor=colors.Color(0, 0.26, 0.36),
        fontName='Helvetica-Bold'
    )
    program_style = ParagraphStyle(
        'CertProgram', 
        parent=styles['Normal'], 
        fontSize=20, 
        alignment=1, 
        spaceAfter=10,
        fontName='Helvetica-Bold',
        textColor=colors.Color(0, 0.41, 0.58)
    )
    body_style = ParagraphStyle(
        'CertBody', 
        parent=styles['Normal'], 
        fontSize=14, 
        alignment=1, 
        spaceAfter=8,
        textColor=colors.Color(0.2, 0.2, 0.2)
    )
    emphasis_style = ParagraphStyle(
        'CertEmphasis', 
        parent=styles['Normal'], 
        fontSize=12, 
        alignment=1, 
        spaceAfter=15,
        fontName='Helvetica-Oblique',
        textColor=colors.Color(0.4, 0.4, 0.4)
    )
    footer_style = ParagraphStyle(
        'CertFooter', 
        parent=styles['Normal'], 
        fontSize=10, 
        alignment=1, 
        spaceAfter=5,
        textColor=colors.Color(0.5, 0.5, 0.5)
    )
    
    # Add logo if available
    if settings and settings.get("logo_url"):
        logo_path = settings["logo_url"]
        if logo_path.startswith("/uploads/"):
            logo_path = str(UPLOAD_DIR / logo_path.replace("/uploads/", ""))
        if os.path.exists(logo_path):
            try:
                logo_img = Image(logo_path, width=1.2*inch, height=1.2*inch)
                elements.append(logo_img)
                elements.append(Spacer(1, 0.2*inch))
            except:
                pass
    
    elements.append(Spacer(1, 0.3*inch))
    elements.append(Paragraph("CERTIFICATE OF COMPLETION", title_style))
    elements.append(Spacer(1, 0.15*inch))
    elements.append(Paragraph("This certifies that", body_style))
    elements.append(Spacer(1, 0.1*inch))
    elements.append(Paragraph(student["name"], name_style))
    elements.append(Spacer(1, 0.1*inch))
    elements.append(Paragraph("has successfully completed the", body_style))
    elements.append(Paragraph(program['name'], program_style))
    elements.append(Spacer(1, 0.1*inch))
    elements.append(Paragraph("conducted by Eswatini Seals Swim Academy", body_style))
    elements.append(Paragraph("with emphasis on <b>Drowning Prevention &amp; Water Safety</b>", emphasis_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Details table
    details_data = [
        [f"Instructor: {certificate.get('coach_name', 'Academy Coach')}", f"Location: {location_name}"],
        [f"Program Dates: {enrollment_date} to {completion_date}", f"Total Lessons: {program['total_lessons']}"],
    ]
    details_table = Table(details_data, colWidths=[4*inch, 4*inch])
    details_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTSIZE', (0, 0), (-1, -1), 11),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.Color(0.3, 0.3, 0.3)),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    elements.append(details_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Signature section
    signature_data = [["", ""]]
    if settings and settings.get("signature_url"):
        sig_path = settings["signature_url"]
        if sig_path.startswith("/uploads/"):
            sig_path = str(UPLOAD_DIR / sig_path.replace("/uploads/", ""))
        if os.path.exists(sig_path):
            try:
                sig_img = Image(sig_path, width=1.5*inch, height=0.75*inch)
                signature_data = [[sig_img, ""]]
            except:
                pass
    
    signature_table = Table([
        signature_data[0],
        ["_________________________", f"Issue Date: {datetime.now(timezone.utc).strftime('%B %d, %Y')}"],
        ["Authorized Signature", ""]
    ], colWidths=[4*inch, 4*inch])
    signature_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.Color(0.4, 0.4, 0.4)),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(signature_table)
    
    elements.append(Spacer(1, 0.2*inch))
    elements.append(Paragraph(f"Certificate ID: {certificate['id'][:8].upper()}", footer_style))
    
    doc.build(elements)
    buffer.seek(0)
    
    await log_activity("downloaded", "certificate", student_id, current_user, f"Downloaded certificate for {student['name']}")
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=certificate_{student['name'].replace(' ', '_')}.pdf"}
    )

# ==================== SCHOOLS ENDPOINTS ====================

@api_router.get("/schools")
async def get_schools(current_user: dict = Depends(get_current_user)):
    """Get all schools"""
    schools = await db.schools.find({}, {"_id": 0}).sort("name", 1).to_list(100)
    
    # Add counts
    for school in schools:
        school["student_count"] = await db.students.count_documents({"school_id": school["id"]})
        school["teacher_count"] = await db.teachers.count_documents({"school_id": school["id"]})
    
    return schools

@api_router.get("/schools/{school_id}")
async def get_school(school_id: str, current_user: dict = Depends(get_current_user)):
    """Get a specific school with details"""
    school = await db.schools.find_one({"id": school_id}, {"_id": 0})
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    # Get students
    students = await db.students.find({"school_id": school_id}, {"_id": 0}).to_list(500)
    for student in students:
        program = await db.programs.find_one({"id": student["program_id"]}, {"_id": 0, "name": 1})
        student["program_name"] = program["name"] if program else None
        
        coach = await db.coaches.find_one({"id": student.get("assigned_coach_id")}, {"_id": 0, "name": 1})
        student["coach_name"] = coach["name"] if coach else None
        
        lessons_completed = await db.lessons.count_documents({"student_id": student["id"], "status": "completed"})
        student["lessons_attended"] = lessons_completed
    
    # Get teachers
    teachers = await db.teachers.find({"school_id": school_id}, {"_id": 0}).to_list(100)
    
    school["students"] = students
    school["teachers"] = teachers
    school["student_count"] = len(students)
    school["teacher_count"] = len(teachers)
    
    return school

@api_router.post("/schools")
async def create_school(school_data: SchoolCreate, current_user: dict = Depends(require_admin)):
    """Create a new school"""
    school_id = str(uuid.uuid4())
    school = {
        "id": school_id,
        **school_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.schools.insert_one(school)
    
    await log_activity("created", "school", school_id, current_user, f"Created school {school_data.name}")
    
    return {"id": school_id, "message": "School created successfully"}

@api_router.put("/schools/{school_id}")
async def update_school(
    school_id: str, 
    school_update: SchoolUpdate, 
    current_user: dict = Depends(require_admin)
):
    """Update a school"""
    school = await db.schools.find_one({"id": school_id})
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    update_data = {k: v for k, v in school_update.model_dump().items() if v is not None}
    if update_data:
        await db.schools.update_one({"id": school_id}, {"$set": update_data})
    
    await log_activity("updated", "school", school_id, current_user, f"Updated school {school['name']}")
    
    return {"message": "School updated successfully"}

@api_router.delete("/schools/{school_id}")
async def delete_school(school_id: str, current_user: dict = Depends(require_admin)):
    """Delete a school"""
    school = await db.schools.find_one({"id": school_id})
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    # Check if school has students
    student_count = await db.students.count_documents({"school_id": school_id})
    if student_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete school with {student_count} students")
    
    await db.schools.delete_one({"id": school_id})
    await db.teachers.delete_many({"school_id": school_id})
    
    await log_activity("deleted", "school", school_id, current_user, f"Deleted school {school['name']}")
    
    return {"message": "School deleted successfully"}

# ==================== TEACHERS ENDPOINTS ====================

@api_router.get("/teachers")
async def get_teachers(
    school_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get all teachers"""
    query = {}
    if school_id:
        query["school_id"] = school_id
    
    teachers = await db.teachers.find(query, {"_id": 0}).sort("name", 1).to_list(500)
    
    # Add school names
    for teacher in teachers:
        school = await db.schools.find_one({"id": teacher["school_id"]}, {"_id": 0, "name": 1})
        teacher["school_name"] = school["name"] if school else None
    
    return teachers

@api_router.post("/teachers")
async def create_teacher(teacher_data: TeacherCreate, current_user: dict = Depends(require_manager)):
    """Create a new teacher"""
    # Verify school exists
    school = await db.schools.find_one({"id": teacher_data.school_id})
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    teacher_id = str(uuid.uuid4())
    teacher = {
        "id": teacher_id,
        **teacher_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.teachers.insert_one(teacher)
    
    await log_activity("created", "teacher", teacher_id, current_user, f"Created teacher {teacher_data.name}")
    
    return {"id": teacher_id, "message": "Teacher created successfully"}

@api_router.put("/teachers/{teacher_id}")
async def update_teacher(
    teacher_id: str,
    teacher_update: TeacherUpdate,
    current_user: dict = Depends(require_manager)
):
    """Update a teacher"""
    teacher = await db.teachers.find_one({"id": teacher_id})
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")
    
    update_data = {k: v for k, v in teacher_update.model_dump().items() if v is not None}
    if update_data:
        await db.teachers.update_one({"id": teacher_id}, {"$set": update_data})
    
    await log_activity("updated", "teacher", teacher_id, current_user, f"Updated teacher {teacher['name']}")
    
    return {"message": "Teacher updated successfully"}

@api_router.delete("/teachers/{teacher_id}")
async def delete_teacher(teacher_id: str, current_user: dict = Depends(require_manager)):
    """Delete a teacher"""
    teacher = await db.teachers.find_one({"id": teacher_id})
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")
    
    await db.teachers.delete_one({"id": teacher_id})
    
    await log_activity("deleted", "teacher", teacher_id, current_user, f"Deleted teacher {teacher['name']}")
    
    return {"message": "Teacher deleted successfully"}

# ==================== SEED DATA ENDPOINT ====================

@api_router.post("/seed-data")
async def seed_database():
    """Seed the database with sample data"""
    
    # Check if data already exists
    existing_students = await db.students.count_documents({})
    if existing_students > 0:
        return {"message": "Database already seeded", "students": existing_students}
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Create admin user
    admin_id = str(uuid.uuid4())
    admin = {
        "id": admin_id,
        "email": "admin@eswatiniseals.com",
        "name": "Admin User",
        "role": "admin",
        "status": "active",
        "phone": "+268 7681 7515",
        "school_id": None,
        "assigned_students": [],
        "assigned_coach_id": None,
        "password_hash": get_password_hash("admin123"),
        "created_at": now
    }
    await db.users.insert_one(admin)
    
    # Pre-populate 15 Schools (names only, no teachers/principals)
    schools_data = [
        "Annadale Preschool",
        "Annadale Primary",
        "Khazakali Primary",
        "Lechwelight Primary",
        "Apex Primary",
        "Premier Primary",
        "Bayandza Primary",
        "Kobe Primary",
        "Little School Primary",
        "SDA Primary",
        "Brilliant Stars Preschool",
        "Lingiwe Preschool",
        "Barney & Friends Preschool",
        "Siyatfutfuka Academy",
        "Nhlangano"
    ]
    
    school_ids = []
    for school_name in schools_data:
        school_id = str(uuid.uuid4())
        school_ids.append(school_id)
        await db.schools.insert_one({
            "id": school_id,
            "name": school_name,
            "address": None,
            "principal_name": None,
            "principal_contact": None,
            "created_at": now
        })
    
    # Create coaches
    coach_ids = []
    coaches_data = [
        {"name": "Sarah Dlamini", "email": "sarah@eswatiniseals.com", "phone": "+268 7611 1111", "specialization": "Competitive Swimming", "bio": "Former national swimmer with 10 years of coaching experience."},
        {"name": "Michael Nkambule", "email": "michael@eswatiniseals.com", "phone": "+268 7622 2222", "specialization": "Children's Swimming", "bio": "Specialized in teaching children ages 4-12."},
        {"name": "Grace Simelane", "email": "grace@eswatiniseals.com", "phone": "+268 7633 3333", "specialization": "Water Safety", "bio": "Certified lifeguard and water safety instructor."}
    ]
    
    for c in coaches_data:
        coach_id = str(uuid.uuid4())
        coach_ids.append(coach_id)
        await db.coaches.insert_one({
            "id": coach_id,
            **c,
            "photo_url": "https://images.pexels.com/photos/8436426/pexels-photo-8436426.jpeg",
            "status": "active",
            "created_at": now
        })
    
    # Create locations
    location_ids = []
    locations_data = [
        {"name": "Mbabane Main Pool", "address": "123 Main Street, Mbabane", "phone": "+268 2404 1111", "capacity": 25},
        {"name": "Manzini Community Pool", "address": "456 Central Ave, Manzini", "phone": "+268 2505 2222", "capacity": 20},
        {"name": "Royal Swazi Sun Pool", "address": "Royal Swazi Resort, Ezulwini", "phone": "+268 2416 3333", "capacity": 30}
    ]
    
    for i, l in enumerate(locations_data):
        location_id = str(uuid.uuid4())
        location_ids.append(location_id)
        await db.locations.insert_one({
            "id": location_id,
            **l,
            "coach_ids": [coach_ids[i % len(coach_ids)]],
            "status": "active",
            "created_at": now
        })
    
    # Create programs
    program_ids = []
    programs_data = [
        {"name": "Learn to Swim - Beginners", "description": "Introduction to water safety and basic swimming skills.", "total_lessons": 10, "duration_weeks": 10, "level": "beginner"},
        {"name": "Stroke Development", "description": "Master all four competitive strokes.", "total_lessons": 12, "duration_weeks": 12, "level": "intermediate"},
        {"name": "Competitive Training", "description": "Advanced training for competitive swimmers.", "total_lessons": 16, "duration_weeks": 16, "level": "advanced"},
        {"name": "Water Safety & Survival", "description": "Essential water safety skills for all ages.", "total_lessons": 8, "duration_weeks": 8, "level": "beginner"},
        {"name": "Adult Learn to Swim", "description": "Swimming lessons designed for adult beginners.", "total_lessons": 10, "duration_weeks": 10, "level": "beginner"}
    ]
    
    for i, p in enumerate(programs_data):
        program_id = str(uuid.uuid4())
        program_ids.append(program_id)
        await db.programs.insert_one({
            "id": program_id,
            **p,
            "coach_ids": [coach_ids[i % len(coach_ids)]],
            "certificate_enabled": True,
            "created_at": now
        })
    
    # Create students with new comprehensive model
    students_data = [
        {"first_name": "Thabo", "last_name": "Maseko", "sex": "male", "date_of_birth": "2017-03-15", "grade": "Grade 2", "guardian_name": "John Maseko", "guardian_relationship": "Father", "guardian_primary_phone": "+268 7644 4444"},
        {"first_name": "Nomcebo", "last_name": "Dube", "sex": "female", "date_of_birth": "2015-07-22", "grade": "Grade 4", "guardian_name": "Mary Dube", "guardian_relationship": "Mother", "guardian_primary_phone": "+268 7655 5555"},
        {"first_name": "Sipho", "last_name": "Zwane", "sex": "male", "date_of_birth": "2013-11-10", "grade": "Grade 6", "guardian_name": "Peter Zwane", "guardian_relationship": "Father", "guardian_primary_phone": "+268 7666 6666"},
        {"first_name": "Lindiwe", "last_name": "Mamba", "sex": "female", "date_of_birth": "2018-02-28", "grade": "Grade 1", "guardian_name": "Jane Mamba", "guardian_relationship": "Mother", "guardian_primary_phone": "+268 7677 7777"},
        {"first_name": "Bongani", "last_name": "Vilakazi", "sex": "male", "date_of_birth": "2011-09-05", "grade": "Grade 8", "guardian_name": "David Vilakazi", "guardian_relationship": "Father", "guardian_primary_phone": "+268 7688 8888"},
        {"first_name": "Thembi", "last_name": "Nxumalo", "sex": "female", "date_of_birth": "2016-05-18", "grade": "Grade 3", "guardian_name": "Susan Nxumalo", "guardian_relationship": "Mother", "guardian_primary_phone": "+268 7699 9999"},
        {"first_name": "Mandla", "last_name": "Shabalala", "sex": "male", "date_of_birth": "2014-08-12", "grade": "Grade 5", "guardian_name": "Robert Shabalala", "guardian_relationship": "Father", "guardian_primary_phone": "+268 7600 0001"},
        {"first_name": "Zanele", "last_name": "Khumalo", "sex": "female", "date_of_birth": "2019-01-08", "grade": "Preschool", "guardian_name": "Patricia Khumalo", "guardian_relationship": "Mother", "guardian_primary_phone": "+268 7600 0002"}
    ]
    
    for i, s in enumerate(students_data):
        student_id = str(uuid.uuid4())
        program_id = program_ids[i % len(program_ids)]
        location_id = location_ids[i % len(location_ids)]
        coach_id = coach_ids[i % len(coach_ids)]
        school_id = school_ids[i % len(school_ids)]
        
        enrollment_date = (datetime.now(timezone.utc) - timedelta(days=30 + i * 7)).strftime("%Y-%m-%d")
        name = f"{s['first_name']} {s['last_name']}"
        
        # Calculate age from date_of_birth
        dob = datetime.strptime(s["date_of_birth"], "%Y-%m-%d")
        age = datetime.now().year - dob.year - ((datetime.now().month, datetime.now().day) < (dob.month, dob.day))
        
        await db.students.insert_one({
            "id": student_id,
            **s,
            "name": name,  # Combined name for backward compatibility
            "age": age,
            "photo_url": "https://images.unsplash.com/photo-1560090963-4fde545b73de?w=200",
            "program_id": program_id,
            "location_id": location_id,
            "school_id": school_id,
            "assigned_coach_id": coach_id,
            "skill_level": "Beginner",
            "lesson_package": None,
            "status": "active",
            "enrollment_date": enrollment_date,
            "created_at": now
        })
        
        # Create lessons for each student (10 lessons)
        program = await db.programs.find_one({"id": program_id}, {"_id": 0})
        total_lessons = program["total_lessons"] if program else 10
        
        for j in range(total_lessons):
            lesson_date = datetime.now(timezone.utc) - timedelta(weeks=total_lessons-j-1)
            status = "completed" if j < (i + 3) else "scheduled"  # Some completed, some scheduled
            
            lesson = {
                "id": str(uuid.uuid4()),
                "student_id": student_id,
                "program_id": program_id,
                "coach_id": coach_id,
                "location_id": location_id,
                "scheduled_date": lesson_date.strftime("%Y-%m-%d"),
                "status": status,
                "lesson_number": j + 1,
                "notes": f"Lesson {j + 1} notes" if status == "completed" else None,
                "created_at": now,
                "completed_at": lesson_date.isoformat() if status == "completed" else None
            }
            await db.lessons.insert_one(lesson)
    
    # Create initial settings
    await db.settings.insert_one({
        "id": str(uuid.uuid4()),
        "logo_url": None,
        "academy_name": "Eswatini Seals Swim Academy",
        "about_text": "Welcome to Eswatini Seals Swim Academy! We are dedicated to developing confident, skilled swimmers through professional instruction and a passion for aquatic excellence. Our experienced coaches provide personalized attention to students of all ages and skill levels, from beginners taking their first strokes to competitive swimmers aiming for excellence.",
        "gallery_images": [
            "https://images.unsplash.com/photo-1730244548329-4ae2f4fcaa7c?w=800",
            "https://images.unsplash.com/photo-1560090963-4fde545b73de?w=800"
        ],
        "contact_email": "info@eswatiniseals.com",
        "contact_phone": "+268 7600 0000",
        "address": "Mbabane, Eswatini",
        "updated_at": now
    })
    
    # Create welcome notification
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "title": "Welcome to Eswatini Seals!",
        "message": "Your swim academy management system is ready. Start by exploring the dashboard.",
        "type": "info",
        "read": False,
        "created_at": now
    })
    
    return {
        "message": "Database seeded successfully",
        "data": {
            "users": 1,
            "coaches": len(coaches_data),
            "locations": len(locations_data),
            "programs": len(programs_data),
            "students": len(students_data),
            "schools": len(schools_data)
        }
    }

# ==================== FILE UPLOAD ENDPOINTS ====================

@api_router.post("/upload/photo")
async def upload_photo(
    file: UploadFile = File(...),
    entity_type: str = Form(...),
    entity_id: str = Form(...),
    current_user: dict = Depends(require_admin_or_coach)
):
    """Upload a photo for a student or coach"""
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: JPEG, PNG, WebP, GIF")
    
    # Generate unique filename
    ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    filename = f"{entity_type}_{entity_id}_{uuid.uuid4().hex[:8]}.{ext}"
    file_path = UPLOAD_DIR / filename
    
    # Save file
    try:
        async with aiofiles.open(file_path, 'wb') as out_file:
            content = await file.read()
            await out_file.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    
    # Update entity with photo URL
    photo_url = f"/api/uploads/{filename}"
    
    if entity_type == "student":
        await db.students.update_one({"id": entity_id}, {"$set": {"photo_url": photo_url}})
    elif entity_type == "coach":
        await db.coaches.update_one({"id": entity_id}, {"$set": {"photo_url": photo_url}})
    elif entity_type == "logo":
        await db.settings.update_one({}, {"$set": {"logo_url": photo_url}})
    
    await log_activity("uploaded", "photo", entity_id, current_user, f"Uploaded photo for {entity_type}")
    
    return {"photo_url": photo_url, "filename": filename}

@api_router.post("/landing/upload")
async def upload_landing_image(
    file: UploadFile = File(...),
    image_type: str = Form(...),  # hero_banner, logo, program, feature, testimonial, location
    item_id: str = Form(default=""),  # For program/feature/testimonial/location
    current_user: dict = Depends(require_admin)
):
    """Upload an image for landing page sections"""
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: JPEG, PNG, WebP, GIF")
    
    # Generate unique filename
    ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    filename = f"landing_{image_type}_{item_id}_{timestamp}_{uuid.uuid4().hex[:6]}.{ext}"
    file_path = UPLOAD_DIR / filename
    
    # Save file
    try:
        async with aiofiles.open(file_path, 'wb') as out_file:
            content = await file.read()
            await out_file.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    
    image_url = f"/api/uploads/{filename}"
    
    # Update landing config based on image type
    config = await db.landing_config.find_one({})
    if config:
        if image_type == "hero_banner":
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"hero.banner_image": image_url, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        elif image_type == "logo":
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"logo_url": image_url, "hero.logo_url": image_url, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        elif image_type == "program" and item_id:
            programs = config.get("programs", [])
            for i, p in enumerate(programs):
                if p["id"] == item_id:
                    programs[i]["image_url"] = image_url
                    break
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"programs": programs, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        elif image_type == "feature" and item_id:
            features = config.get("features", [])
            for i, f in enumerate(features):
                if f["id"] == item_id:
                    features[i]["image_url"] = image_url
                    break
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"features": features, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        elif image_type == "testimonial" and item_id:
            testimonials = config.get("testimonials", [])
            for i, t in enumerate(testimonials):
                if t["id"] == item_id:
                    testimonials[i]["image_url"] = image_url
                    break
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"testimonials": testimonials, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        elif image_type == "location" and item_id:
            locations = config.get("locations", [])
            for i, loc in enumerate(locations):
                if loc["id"] == item_id:
                    locations[i]["image_url"] = image_url
                    break
            await db.landing_config.update_one(
                {"id": config["id"]},
                {"$set": {"locations": locations, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
    
    await log_activity("uploaded", "landing_image", image_type, current_user, f"Uploaded {image_type} image")
    
    return {"image_url": image_url, "filename": filename, "type": image_type}

@api_router.get("/uploads/{filename}")
async def get_uploaded_file(filename: str):
    """Serve uploaded files"""
    file_path = UPLOAD_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(file_path)

# ==================== BULK LESSON SCHEDULING ====================

@api_router.post("/lessons/bulk")
async def create_bulk_lessons(
    data: BulkLessonCreate,
    current_user: dict = Depends(require_admin_or_coach)
):
    """Create multiple lessons at once for a student"""
    student = await db.students.find_one({"id": data.student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    program = await db.programs.find_one({"id": data.program_id}, {"_id": 0})
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    
    # Get current max lesson number for this student
    existing_lessons = await db.lessons.find(
        {"student_id": data.student_id},
        {"_id": 0, "lesson_number": 1}
    ).sort("lesson_number", -1).to_list(1)
    
    start_lesson_number = (existing_lessons[0]["lesson_number"] + 1) if existing_lessons else 1
    
    now = datetime.now(timezone.utc).isoformat()
    start_date = datetime.strptime(data.start_date, "%Y-%m-%d")
    
    created_lessons = []
    for i in range(data.lesson_count):
        lesson_date = start_date + timedelta(days=i * data.interval_days)
        lesson = {
            "id": str(uuid.uuid4()),
            "student_id": data.student_id,
            "program_id": data.program_id,
            "coach_id": data.coach_id,
            "location_id": data.location_id,
            "scheduled_date": lesson_date.strftime("%Y-%m-%d"),
            "status": "scheduled",
            "lesson_number": start_lesson_number + i,
            "created_at": now
        }
        await db.lessons.insert_one(lesson)
        created_lessons.append(lesson)
    
    await log_activity(
        "bulk_created", "lesson", data.student_id, current_user,
        f"Created {data.lesson_count} lessons for {student['name']}"
    )
    
    # Create notification for admin
    notification = {
        "id": str(uuid.uuid4()),
        "title": "Bulk Lessons Scheduled",
        "message": f"{data.lesson_count} lessons scheduled for {student['name']} starting {data.start_date}",
        "type": "success",
        "read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    
    return {
        "message": f"Created {len(created_lessons)} lessons",
        "lessons_created": len(created_lessons),
        "start_date": data.start_date,
        "end_date": (start_date + timedelta(days=(data.lesson_count - 1) * data.interval_days)).strftime("%Y-%m-%d")
    }

# ==================== CALENDAR ENDPOINTS ====================

@api_router.get("/calendar/lessons")
async def get_calendar_lessons(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    coach_id: Optional[str] = None,
    location_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get lessons formatted for calendar view"""
    query = {}
    
    if start_date and end_date:
        query["scheduled_date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        query["scheduled_date"] = {"$gte": start_date}
    
    if coach_id:
        query["coach_id"] = coach_id
    if location_id:
        query["location_id"] = location_id
    
    lessons = await db.lessons.find(query, {"_id": 0}).to_list(1000)
    
    # Enrich with names
    students = {s["id"]: s for s in await db.students.find({}, {"_id": 0}).to_list(1000)}
    coaches = {c["id"]: c for c in await db.coaches.find({}, {"_id": 0}).to_list(100)}
    programs = {p["id"]: p for p in await db.programs.find({}, {"_id": 0}).to_list(100)}
    locations = {l["id"]: l for l in await db.locations.find({}, {"_id": 0}).to_list(100)}
    
    # Color mapping by status
    status_colors = {
        "scheduled": "#F59E0B",  # Amber
        "completed": "#10B981",  # Green
        "cancelled": "#EF4444"   # Red
    }
    
    calendar_events = []
    for lesson in lessons:
        student = students.get(lesson["student_id"], {})
        coach = coaches.get(lesson["coach_id"], {})
        program = programs.get(lesson["program_id"], {})
        location = locations.get(lesson["location_id"], {})
        
        calendar_events.append({
            "id": lesson["id"],
            "title": f"{student.get('name', 'Unknown')} - Lesson #{lesson['lesson_number']}",
            "start": f"{lesson['scheduled_date']}T09:00:00",
            "end": f"{lesson['scheduled_date']}T10:00:00",
            "student_id": lesson["student_id"],
            "student_name": student.get("name", "Unknown"),
            "student_photo": student.get("photo_url"),
            "coach_id": lesson["coach_id"],
            "coach_name": coach.get("name", "Unknown"),
            "coach_photo": coach.get("photo_url"),
            "location_id": lesson["location_id"],
            "location_name": location.get("name", "Unknown"),
            "program_name": program.get("name", "Unknown"),
            "lesson_number": lesson["lesson_number"],
            "status": lesson["status"],
            "notes": lesson.get("notes"),
            "color": status_colors.get(lesson["status"], "#6B7280")
        })
    
    return calendar_events

@api_router.put("/calendar/lessons/{lesson_id}/reschedule")
async def reschedule_lesson(
    lesson_id: str,
    new_date: str,
    new_coach_id: Optional[str] = None,
    new_location_id: Optional[str] = None,
    current_user: dict = Depends(require_admin_or_coach)
):
    """Reschedule a lesson to a new date"""
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    update_data = {"scheduled_date": new_date}
    if new_coach_id:
        update_data["coach_id"] = new_coach_id
    if new_location_id:
        update_data["location_id"] = new_location_id
    
    await db.lessons.update_one({"id": lesson_id}, {"$set": update_data})
    
    # Get student name for notification
    student = await db.students.find_one({"id": lesson["student_id"]}, {"_id": 0})
    
    await log_activity(
        "rescheduled", "lesson", lesson_id, current_user,
        f"Rescheduled lesson #{lesson['lesson_number']} to {new_date}"
    )
    
    # Create notification
    notification = {
        "id": str(uuid.uuid4()),
        "title": "Lesson Rescheduled",
        "message": f"Lesson #{lesson['lesson_number']} for {student['name'] if student else 'Unknown'} moved to {new_date}",
        "type": "info",
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)
    
    return {"message": "Lesson rescheduled successfully", "new_date": new_date}

# ==================== EMAIL NOTIFICATION ENDPOINTS ====================

@api_router.post("/notifications/email/send")
async def send_email_notification(
    data: EmailNotificationCreate,
    current_user: dict = Depends(require_admin_or_coach)
):
    """Send an email notification (mocked - logs to database)"""
    now = datetime.now(timezone.utc).isoformat()
    
    email_record = {
        "id": str(uuid.uuid4()),
        "recipient_email": data.recipient_email,
        "recipient_name": data.recipient_name,
        "subject": data.subject,
        "message": data.message,
        "notification_type": data.notification_type,
        "sent": True,  # In production, this would depend on actual email service
        "sent_at": now,
        "created_at": now,
        "sent_by": current_user["id"]
    }
    
    await db.email_notifications.insert_one(email_record)
    
    # Also create an in-app notification
    notification = {
        "id": str(uuid.uuid4()),
        "title": f"Email Sent: {data.subject}",
        "message": f"Email sent to {data.recipient_name} ({data.recipient_email})",
        "type": "success",
        "read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    
    await log_activity(
        "sent_email", "notification", email_record["id"], current_user,
        f"Sent {data.notification_type} email to {data.recipient_email}"
    )
    
    return {
        "message": "Email notification sent successfully",
        "id": email_record["id"],
        "note": "Email service is mocked - record saved to database"
    }

@api_router.post("/notifications/email/lesson-reminder/{lesson_id}")
async def send_lesson_reminder(
    lesson_id: str,
    current_user: dict = Depends(require_admin_or_coach)
):
    """Send a lesson reminder email to student/guardian"""
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    student = await db.students.find_one({"id": lesson["student_id"]}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    coach = await db.coaches.find_one({"id": lesson["coach_id"]}, {"_id": 0})
    location = await db.locations.find_one({"id": lesson["location_id"]}, {"_id": 0})
    
    # Get guardian email or student email
    recipient_email = student.get("email") or "guardian@example.com"
    recipient_name = student.get("guardian_name") or student["name"]
    
    now = datetime.now(timezone.utc).isoformat()
    
    email_record = {
        "id": str(uuid.uuid4()),
        "recipient_email": recipient_email,
        "recipient_name": recipient_name,
        "subject": f"Lesson Reminder: {student['name']} - {lesson['scheduled_date']}",
        "message": f"""
Dear {recipient_name},

This is a reminder for the upcoming swimming lesson:

Student: {student['name']}
Date: {lesson['scheduled_date']}
Lesson: #{lesson['lesson_number']}
Coach: {coach['name'] if coach else 'TBA'}
Location: {location['name'] if location else 'TBA'}

Please ensure the student arrives 10 minutes early.

Best regards,
Eswatini Seals Swim Academy
        """.strip(),
        "notification_type": "reminder",
        "sent": True,
        "sent_at": now,
        "created_at": now,
        "lesson_id": lesson_id,
        "student_id": student["id"]
    }
    
    await db.email_notifications.insert_one(email_record)
    
    await log_activity(
        "sent_reminder", "lesson", lesson_id, current_user,
        f"Sent lesson reminder for {student['name']}"
    )
    
    return {
        "message": "Lesson reminder sent successfully",
        "recipient": recipient_email,
        "note": "Email service is mocked - record saved to database"
    }

@api_router.get("/notifications/email", response_model=List[EmailNotificationResponse])
async def get_email_notifications(
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    """Get email notification history"""
    emails = await db.email_notifications.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return [EmailNotificationResponse(**e) for e in emails]

# ==================== ENHANCED LESSON COMPLETION WITH NOTIFICATIONS ====================

@api_router.post("/lessons/{lesson_id}/complete-with-notification")
async def complete_lesson_with_notification(
    lesson_id: str,
    notes: Optional[str] = None,
    send_notification: bool = True,
    current_user: dict = Depends(require_admin_or_coach)
):
    """Complete a lesson and optionally notify admin/guardian about progress"""
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    now = datetime.now(timezone.utc).isoformat()
    
    update_data = {
        "status": "completed",
        "completed_at": now
    }
    if notes:
        update_data["notes"] = notes
    
    await db.lessons.update_one({"id": lesson_id}, {"$set": update_data})
    
    # Get student and calculate progress
    student = await db.students.find_one({"id": lesson["student_id"]}, {"_id": 0})
    program = await db.programs.find_one({"id": lesson["program_id"]}, {"_id": 0})
    
    completed_count = await db.lessons.count_documents({
        "student_id": lesson["student_id"],
        "status": "completed"
    })
    
    total_lessons = program["total_lessons"] if program else 10
    progress = round((completed_count / total_lessons) * 100, 1)
    
    await log_activity(
        "completed", "lesson", lesson_id, current_user,
        f"Completed lesson #{lesson['lesson_number']} for {student['name'] if student else 'Unknown'}"
    )
    
    # Create admin notification
    notification = {
        "id": str(uuid.uuid4()),
        "title": "Lesson Completed",
        "message": f"Lesson #{lesson['lesson_number']} completed for {student['name'] if student else 'Unknown'}. Progress: {progress}%",
        "type": "success",
        "read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    
    # Check if program is complete
    program_complete = completed_count >= total_lessons
    if program_complete:
        completion_notification = {
            "id": str(uuid.uuid4()),
            "title": "Program Completed!",
            "message": f"{student['name'] if student else 'Student'} has completed the {program['name'] if program else 'program'}! Certificate is now available.",
            "type": "success",
            "read": False,
            "created_at": now
        }
        await db.notifications.insert_one(completion_notification)
    
    return {
        "message": "Lesson completed successfully",
        "student_name": student["name"] if student else None,
        "progress": progress,
        "program_complete": program_complete,
        "lessons_completed": completed_count,
        "lessons_total": total_lessons
    }

# ==================== PARENT PORTAL ENDPOINTS ====================

@api_router.post("/parent/register")
async def register_parent(
    name: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    student_id: str = Form(...)
):
    """Register a parent account linked to a student"""
    # Check if student exists
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Check if email already exists
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    user = {
        "id": user_id,
        "email": email,
        "name": name,
        "role": "parent",
        "password_hash": get_password_hash(password),
        "student_ids": [student_id],  # Parents can have multiple students
        "created_at": now
    }
    await db.users.insert_one(user)
    
    token = create_access_token({"sub": user_id, "role": "parent"})
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": email,
            "name": name,
            "role": "parent",
            "student_ids": [student_id]
        }
    }

@api_router.get("/parent/children")
async def get_parent_children(current_user: dict = Depends(get_current_user)):
    """Get children linked to parent account"""
    if current_user["role"] != "parent":
        raise HTTPException(status_code=403, detail="Parent access required")
    
    student_ids = current_user.get("student_ids", [])
    if not student_ids:
        return []
    
    students = await db.students.find(
        {"id": {"$in": student_ids}},
        {"_id": 0}
    ).to_list(100)
    
    # Enrich with progress
    programs = {p["id"]: p for p in await db.programs.find({}, {"_id": 0}).to_list(100)}
    
    result = []
    for student in students:
        program = programs.get(student["program_id"], {})
        completed = await db.lessons.count_documents({
            "student_id": student["id"],
            "status": "completed"
        })
        total = program.get("total_lessons", 10)
        
        result.append({
            **student,
            "lessons_completed": completed,
            "lessons_total": total,
            "progress_percent": round((completed / total) * 100, 1) if total > 0 else 0,
            "program_name": program.get("name")
        })
    
    return result

@api_router.get("/parent/child/{student_id}/lessons")
async def get_child_lessons(student_id: str, current_user: dict = Depends(get_current_user)):
    """Get lessons for a specific child (parent access)"""
    if current_user["role"] == "parent":
        student_ids = current_user.get("student_ids", [])
        if student_id not in student_ids:
            raise HTTPException(status_code=403, detail="Not authorized to view this student")
    
    lessons = await db.lessons.find(
        {"student_id": student_id},
        {"_id": 0}
    ).sort("scheduled_date", 1).to_list(100)
    
    # Enrich with names
    coaches = {c["id"]: c["name"] for c in await db.coaches.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    locations = {l["id"]: l["name"] for l in await db.locations.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)}
    
    return [{
        **lesson,
        "coach_name": coaches.get(lesson["coach_id"]),
        "location_name": locations.get(lesson["location_id"])
    } for lesson in lessons]

# ==================== LANDING PAGE CONFIG ENDPOINTS ====================

class LandingProgramUpdate(BaseModel):
    id: str
    name: str
    description: str
    duration: str
    schedule: str
    fee: str
    ages: Optional[str] = None
    locations: List[str] = []
    focus: List[str] = []
    image_url: Optional[str] = None
    video_url: Optional[str] = None
    flyer_url: Optional[str] = None

class LandingLocationUpdate(BaseModel):
    id: str
    name: str
    address: str
    phone: str
    schedule: str
    programs: List[str] = []
    map_url: Optional[str] = None

class LandingTestimonialUpdate(BaseModel):
    id: str
    name: str
    role: str
    text: str
    rating: int = 5
    image_url: Optional[str] = None

class LandingFeatureUpdate(BaseModel):
    id: str
    title: str
    description: str
    icon: str
    image_url: Optional[str] = None
    video_url: Optional[str] = None

class EnrollmentRequest(BaseModel):
    program_id: str
    location_id: str
    student_name: str
    student_dob: Optional[str] = None
    preferred_schedule: Optional[str] = None
    guardian_name: str
    guardian_phone: str
    guardian_email: Optional[str] = None
    notes: Optional[str] = None
    existing_student_id: Optional[str] = None

@api_router.get("/landing/config")
async def get_landing_config():
    """Get landing page configuration (public endpoint)"""
    config = await db.landing_config.find_one({}, {"_id": 0})
    
    if not config:
        # Return default config
        config = {
            "id": str(uuid.uuid4()),
            "programs": [
                {
                    "id": "holiday",
                    "name": "Holiday Program",
                    "description": "Intensive swimming lessons during school holidays. Perfect for beginners to build confidence and skills quickly.",
                    "duration": "4 weeks",
                    "schedule": "9:00am – 11:00am",
                    "fee": "E845",
                    "ages": "4-16 years",
                    "locations": ["Mbabane", "Ezulwini", "Manzini"],
                    "focus": ["Water Safety", "Stroke Development", "Confidence Building"],
                    "image_url": "https://images.pexels.com/photos/6011942/pexels-photo-6011942.jpeg",
                    "video_url": None,
                    "flyer_url": None
                },
                {
                    "id": "saturday",
                    "name": "Saturday Program",
                    "description": "Weekly lessons every Saturday for consistent skill development. Ideal for school-going children.",
                    "duration": "4 weeks",
                    "schedule": "9:00am – 10:00am",
                    "fee": "E580",
                    "ages": "4-18 years",
                    "locations": ["Mbabane", "Ezulwini", "Manzini", "Nhlangano"],
                    "focus": ["Progressive Learning", "Technique Refinement", "Competition Prep"],
                    "image_url": "https://images.pexels.com/photos/6011945/pexels-photo-6011945.jpeg",
                    "video_url": None,
                    "flyer_url": None
                },
                {
                    "id": "adult",
                    "name": "Adult Learn-to-Swim",
                    "description": "It's never too late to learn! Our adult program caters to beginners and those looking to improve their swimming. Flexible scheduling available.",
                    "duration": "10 sessions",
                    "schedule": "7:30am – 8:30am (Flexible)",
                    "fee": "E650",
                    "ages": "18+ years",
                    "locations": ["Mbabane", "Manzini", "Ezulwini"],
                    "focus": ["Water Confidence", "Basic Strokes", "Fitness Swimming"],
                    "image_url": "https://images.pexels.com/photos/9044082/pexels-photo-9044082.jpeg",
                    "video_url": None,
                    "flyer_url": None
                }
            ],
            "locations": [
                {
                    "id": "mbabane",
                    "name": "Mbabane Pool",
                    "address": "Sidwashini Private Pool",
                    "phone": "7681 7515",
                    "schedule": "By appointment",
                    "programs": ["Holiday", "Saturday", "Adult"],
                    "map_url": "https://maps.google.com/?q=-26.3054,31.1367"
                },
                {
                    "id": "manzini",
                    "name": "Manzini Pool",
                    "address": "Manzini Club",
                    "phone": "7681 7515",
                    "schedule": "Mon–Sat, 9am–5pm",
                    "programs": ["Holiday", "Saturday", "Adult"],
                    "map_url": "https://maps.google.com/?q=-26.4833,31.3667"
                },
                {
                    "id": "ezulwini",
                    "name": "Ezulwini Pool",
                    "address": "Cuddle Puddle Hotsprings",
                    "phone": "7681 7515",
                    "schedule": "Mon–Sun, 7am–5pm",
                    "programs": ["Holiday", "Saturday", "Adult"],
                    "map_url": "https://maps.google.com/?q=-26.4419,31.1833"
                },
                {
                    "id": "nhlangano",
                    "name": "Nhlangano Pool",
                    "address": "Shingili Plass",
                    "phone": "7681 7515",
                    "schedule": "Saturdays, 8am–2pm",
                    "programs": ["Saturday"],
                    "map_url": "https://maps.google.com/?q=-27.1167,31.2000"
                }
            ],
            "testimonials": [
                {
                    "id": str(uuid.uuid4()),
                    "name": "Sarah Dlamini",
                    "role": "Parent",
                    "text": "My daughter was terrified of water. After just 4 weeks with Eswatini Seals, she's now swimming confidently! The coaches are patient and professional.",
                    "rating": 5,
                    "image_url": "https://images.pexels.com/photos/3763188/pexels-photo-3763188.jpeg?w=150"
                },
                {
                    "id": str(uuid.uuid4()),
                    "name": "John Nkambule",
                    "role": "Parent of 3",
                    "text": "All three of my children learned to swim here. The progress tracking in the app is amazing - I can see exactly how they're improving each week.",
                    "rating": 5,
                    "image_url": "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?w=150"
                },
                {
                    "id": str(uuid.uuid4()),
                    "name": "Grace Simelane",
                    "role": "Adult Learner",
                    "text": "I never thought I could learn to swim at 45. The adult program is so well-designed, and the instructors make you feel comfortable from day one.",
                    "rating": 5,
                    "image_url": "https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg?w=150"
                },
                {
                    "id": str(uuid.uuid4()),
                    "name": "Michael Maseko",
                    "role": "Parent",
                    "text": "The certificate my son received after completing the program was such a proud moment. The drowning prevention skills he learned are invaluable.",
                    "rating": 5,
                    "image_url": "https://images.pexels.com/photos/2340978/pexels-photo-2340978.jpeg?w=150"
                }
            ],
            "features": [
                {
                    "id": str(uuid.uuid4()),
                    "title": "Drowning Prevention",
                    "description": "Our curriculum prioritizes water safety and survival skills. Every child learns essential drowning prevention techniques.",
                    "icon": "Shield",
                    "image_url": None,
                    "video_url": None
                },
                {
                    "id": str(uuid.uuid4()),
                    "title": "Certified Instructors",
                    "description": "All our coaches are professionally certified with years of experience teaching children and adults.",
                    "icon": "Award",
                    "image_url": None,
                    "video_url": None
                },
                {
                    "id": str(uuid.uuid4()),
                    "title": "Progress Tracking",
                    "description": "Real-time progress updates through our app. Parents can track lessons attended, skills learned, and certificates earned.",
                    "icon": "TrendingUp",
                    "image_url": None,
                    "video_url": None
                },
                {
                    "id": str(uuid.uuid4()),
                    "title": "Official Certificates",
                    "description": "Receive admin-approved certificates upon program completion. Verifiable and professionally designed.",
                    "icon": "FileText",
                    "image_url": None,
                    "video_url": None
                },
                {
                    "id": str(uuid.uuid4()),
                    "title": "Small Class Sizes",
                    "description": "Maximum 6 students per instructor ensures personalized attention and faster learning.",
                    "icon": "Users",
                    "image_url": None,
                    "video_url": None
                },
                {
                    "id": str(uuid.uuid4()),
                    "title": "Safety-First Approach",
                    "description": "Lifeguards on duty, safety equipment available, and strict protocols followed at all times.",
                    "icon": "Heart",
                    "image_url": None,
                    "video_url": None
                }
            ],
            "contact": {
                "whatsapp": "7681 7515",
                "phone": "+268 7681 7515",
                "email": "info@eswatiniseals.com",
                "facebook": "https://facebook.com/eswatiniseals",
                "instagram": "https://instagram.com/eswatiniseals",
                "tiktok": "https://tiktok.com/@eswatiniseals"
            },
            "hero": {
                "academy_name": "Eswatini Seals",
                "academy_subtitle": "Swim Academy",
                "badge_text": "Eswatini's Premier Swim Academy",
                "headline_line1": "Drowning Prevention &",
                "headline_line2": "Water Safety",
                "description": "Developing confident swimmers through professional instruction. Join thousands of families who trust Eswatini Seals for quality swimming education and drowning prevention.",
                "cta_primary_label": "Enroll Now",
                "cta_secondary_label": "Contact Us",
                "stats": {
                    "students": "500+",
                    "students_label": "Students Trained",
                    "schools": "15+",
                    "schools_label": "Partner Schools",
                    "locations": "4",
                    "locations_label": "Locations"
                }
            },
            "logo_url": None,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        # Save default config
        await db.landing_config.insert_one(config)
    
    return config

@api_router.put("/landing/config")
async def update_landing_config(
    updates: dict,
    current_user: dict = Depends(require_admin)
):
    """Update landing page configuration (admin only)"""
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    existing = await db.landing_config.find_one({})
    if existing:
        await db.landing_config.update_one({"id": existing["id"]}, {"$set": updates})
    else:
        updates["id"] = str(uuid.uuid4())
        await db.landing_config.insert_one(updates)
    
    await log_activity("updated", "landing_config", "landing", current_user, "Updated landing page configuration")
    
    return {"message": "Landing page configuration updated", "updated_at": updates["updated_at"]}

@api_router.put("/landing/programs/{program_id}")
async def update_landing_program(
    program_id: str,
    program: LandingProgramUpdate,
    current_user: dict = Depends(require_admin)
):
    """Update a specific program on landing page"""
    config = await db.landing_config.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Landing config not found")
    
    programs = config.get("programs", [])
    for i, p in enumerate(programs):
        if p["id"] == program_id:
            programs[i] = program.model_dump()
            break
    else:
        raise HTTPException(status_code=404, detail="Program not found")
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {"$set": {"programs": programs, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Program updated successfully"}

@api_router.put("/landing/locations/{location_id}")
async def update_landing_location(
    location_id: str,
    location: LandingLocationUpdate,
    current_user: dict = Depends(require_admin)
):
    """Update a specific location on landing page"""
    config = await db.landing_config.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Landing config not found")
    
    locations = config.get("locations", [])
    for i, loc in enumerate(locations):
        if loc["id"] == location_id:
            locations[i] = location.model_dump()
            break
    else:
        raise HTTPException(status_code=404, detail="Location not found")
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {"$set": {"locations": locations, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Location updated successfully"}

@api_router.post("/landing/testimonials")
async def add_landing_testimonial(
    testimonial: LandingTestimonialUpdate,
    current_user: dict = Depends(require_admin)
):
    """Add a new testimonial"""
    config = await db.landing_config.find_one({})
    if not config:
        # Initialize config first
        await get_landing_config()
        config = await db.landing_config.find_one({})
    
    testimonial_data = testimonial.model_dump()
    testimonial_data["id"] = str(uuid.uuid4())
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {
            "$push": {"testimonials": testimonial_data},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        }
    )
    
    return {"message": "Testimonial added", "id": testimonial_data["id"]}

@api_router.put("/landing/testimonials/{testimonial_id}")
async def update_landing_testimonial(
    testimonial_id: str,
    testimonial: LandingTestimonialUpdate,
    current_user: dict = Depends(require_admin)
):
    """Update a specific testimonial"""
    config = await db.landing_config.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Landing config not found")
    
    testimonials = config.get("testimonials", [])
    for i, t in enumerate(testimonials):
        if t["id"] == testimonial_id:
            testimonials[i] = testimonial.model_dump()
            testimonials[i]["id"] = testimonial_id
            break
    else:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {"$set": {"testimonials": testimonials, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Testimonial updated successfully"}

@api_router.delete("/landing/testimonials/{testimonial_id}")
async def delete_landing_testimonial(
    testimonial_id: str,
    current_user: dict = Depends(require_admin)
):
    """Delete a testimonial"""
    config = await db.landing_config.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Landing config not found")
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {
            "$pull": {"testimonials": {"id": testimonial_id}},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        }
    )
    
    return {"message": "Testimonial deleted"}

@api_router.put("/landing/features/{feature_id}")
async def update_landing_feature(
    feature_id: str,
    feature: LandingFeatureUpdate,
    current_user: dict = Depends(require_admin)
):
    """Update a specific feature"""
    config = await db.landing_config.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Landing config not found")
    
    features = config.get("features", [])
    for i, f in enumerate(features):
        if f["id"] == feature_id:
            features[i] = feature.model_dump()
            break
    else:
        raise HTTPException(status_code=404, detail="Feature not found")
    
    await db.landing_config.update_one(
        {"id": config["id"]},
        {"$set": {"features": features, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Feature updated successfully"}

# ==================== ENROLLMENT REQUESTS ====================

@api_router.post("/enrollments")
async def create_enrollment_request(
    enrollment: EnrollmentRequest,
    current_user: dict = Depends(get_current_user)
):
    """Create a new enrollment request (requires login)"""
    now = datetime.now(timezone.utc).isoformat()
    
    enrollment_data = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "user_name": current_user["name"],
        "user_email": current_user["email"],
        "program_id": enrollment.program_id,
        "location_id": enrollment.location_id,
        "student_name": enrollment.student_name,
        "student_dob": enrollment.student_dob,
        "preferred_schedule": enrollment.preferred_schedule,
        "guardian_name": enrollment.guardian_name,
        "guardian_phone": enrollment.guardian_phone,
        "guardian_email": enrollment.guardian_email,
        "notes": enrollment.notes,
        "existing_student_id": enrollment.existing_student_id,
        "status": "pending",  # pending, approved, rejected
        "created_at": now,
        "updated_at": now,
        "approved_by": None,
        "approved_at": None
    }
    
    await db.enrollment_requests.insert_one(enrollment_data)
    
    # Create notification for admins
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "title": "New Enrollment Request",
        "message": f"{enrollment.student_name} has requested enrollment in {enrollment.program_id} program at {enrollment.location_id}.",
        "type": "enrollment",
        "read": False,
        "created_at": now,
        "enrollment_id": enrollment_data["id"]
    })
    
    await log_activity("created", "enrollment_request", enrollment_data["id"], current_user, f"Enrollment request for {enrollment.student_name}")
    
    return {
        "message": "Enrollment request submitted successfully",
        "enrollment_id": enrollment_data["id"],
        "status": "pending"
    }

@api_router.get("/enrollments")
async def get_enrollment_requests(
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get enrollment requests"""
    query = {}
    
    # Non-admin users can only see their own enrollments
    if current_user["role"] not in ["admin", "manager"]:
        query["user_id"] = current_user["id"]
    
    if status:
        query["status"] = status
    
    enrollments = await db.enrollment_requests.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    # Enrich with program and location names
    config = await db.landing_config.find_one({})
    if config:
        programs = {p["id"]: p["name"] for p in config.get("programs", [])}
        locations = {l["id"]: l["name"] for l in config.get("locations", [])}
        
        for e in enrollments:
            e["program_name"] = programs.get(e["program_id"], e["program_id"])
            e["location_name"] = locations.get(e["location_id"], e["location_id"])
    
    return enrollments

@api_router.get("/enrollments/{enrollment_id}")
async def get_enrollment_request(
    enrollment_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific enrollment request"""
    enrollment = await db.enrollment_requests.find_one({"id": enrollment_id}, {"_id": 0})
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment request not found")
    
    # Check access
    if current_user["role"] not in ["admin", "manager"] and enrollment["user_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    return enrollment

@api_router.post("/enrollments/{enrollment_id}/approve")
async def approve_enrollment(
    enrollment_id: str,
    current_user: dict = Depends(require_admin)
):
    """Approve an enrollment request and create student record"""
    enrollment = await db.enrollment_requests.find_one({"id": enrollment_id})
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment request not found")
    
    if enrollment["status"] != "pending":
        raise HTTPException(status_code=400, detail="Enrollment is not pending")
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Map landing config program to actual program
    config = await db.landing_config.find_one({})
    landing_program = None
    if config:
        for p in config.get("programs", []):
            if p["id"] == enrollment["program_id"]:
                landing_program = p
                break
    
    # Find matching program in database
    program = await db.programs.find_one({"name": {"$regex": enrollment["program_id"], "$options": "i"}})
    program_id = program["id"] if program else None
    
    # Find matching location
    location = await db.locations.find_one({"name": {"$regex": enrollment["location_id"], "$options": "i"}})
    location_id = location["id"] if location else None
    
    student_id = enrollment.get("existing_student_id")
    
    if not student_id:
        # Create new student
        student_id = str(uuid.uuid4())
        student_data = {
            "id": student_id,
            "name": enrollment["student_name"],
            "first_name": enrollment["student_name"].split()[0] if enrollment["student_name"] else "",
            "last_name": " ".join(enrollment["student_name"].split()[1:]) if len(enrollment["student_name"].split()) > 1 else "",
            "date_of_birth": enrollment.get("student_dob"),
            "guardian_name": enrollment["guardian_name"],
            "guardian_phone": enrollment["guardian_phone"],
            "guardian_email": enrollment["guardian_email"],
            "program_id": program_id,
            "location_id": location_id,
            "school_id": None,
            "assigned_coach_id": None,
            "status": "active",
            "skill_level": "Beginner",
            "enrollment_date": now,
            "total_lessons": landing_program.get("total_lessons", 10) if landing_program else 10,
            "lessons_remaining": landing_program.get("total_lessons", 10) if landing_program else 10,
            "certificate_eligible": False,
            "certificate_status": "not_eligible",
            "progress_notes": [],
            "parent_user_id": enrollment["user_id"],
            "created_at": now
        }
        await db.students.insert_one(student_data)
        
        # Link student to parent user
        await db.users.update_one(
            {"id": enrollment["user_id"]},
            {"$addToSet": {"student_ids": student_id}}
        )
    
    # Update enrollment status
    await db.enrollment_requests.update_one(
        {"id": enrollment_id},
        {
            "$set": {
                "status": "approved",
                "approved_by": current_user["id"],
                "approved_at": now,
                "student_id": student_id,
                "updated_at": now
            }
        }
    )
    
    # Notify user
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "title": "Enrollment Approved!",
        "message": f"Your enrollment request for {enrollment['student_name']} has been approved. You can now view progress in the app.",
        "type": "success",
        "read": False,
        "created_at": now,
        "user_id": enrollment["user_id"]
    })
    
    await log_activity("approved", "enrollment_request", enrollment_id, current_user, f"Approved enrollment for {enrollment['student_name']}")
    
    return {"message": "Enrollment approved", "student_id": student_id}

@api_router.post("/enrollments/{enrollment_id}/reject")
async def reject_enrollment(
    enrollment_id: str,
    reason: Optional[str] = None,
    current_user: dict = Depends(require_admin)
):
    """Reject an enrollment request"""
    enrollment = await db.enrollment_requests.find_one({"id": enrollment_id})
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment request not found")
    
    now = datetime.now(timezone.utc).isoformat()
    
    await db.enrollment_requests.update_one(
        {"id": enrollment_id},
        {
            "$set": {
                "status": "rejected",
                "rejected_by": current_user["id"],
                "rejected_at": now,
                "rejection_reason": reason,
                "updated_at": now
            }
        }
    )
    
    # Notify user
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "title": "Enrollment Update",
        "message": f"Your enrollment request for {enrollment['student_name']} was not approved. {reason or 'Please contact us for more information.'}",
        "type": "warning",
        "read": False,
        "created_at": now,
        "user_id": enrollment["user_id"]
    })
    
    return {"message": "Enrollment rejected"}

# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "Eswatini Seals Swim Academy API", "version": "1.0.0", "status": "LOCKED", "release": "v1.0 - Production"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}

# Include router and add middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
