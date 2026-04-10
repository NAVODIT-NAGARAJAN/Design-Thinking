from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import Farmer, AuthToken
from schemas import (
    FarmerRegister, FarmerLogin, TokenResponse, RefreshTokenRequest,
    FarmerProfile, FarmerProfileUpdate, ChangePasswordRequest
)
from auth import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_token,
    get_current_farmer, REFRESH_TOKEN_EXPIRE_DAYS
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


# ─── Register ─────────────────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: FarmerRegister, db: Session = Depends(get_db)):
    """Register a new farmer account using email OR phone number."""
    # Ensure at least one contact method provided
    if not payload.email and not payload.phone_number:
        raise HTTPException(status_code=400, detail="Provide at least one of email or phone_number")

    # Duplicate check
    if payload.email and db.query(Farmer).filter(Farmer.email == payload.email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    if payload.phone_number and db.query(Farmer).filter(Farmer.phone_number == payload.phone_number).first():
        raise HTTPException(status_code=409, detail="Phone number already registered")

    # Validate password strength
    if len(payload.password) < 6:
        raise HTTPException(status_code=422, detail="Password must be at least 6 characters")

    farmer = Farmer(
        full_name=payload.full_name,
        email=payload.email,
        phone_number=payload.phone_number,
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        region=payload.region,
    )
    db.add(farmer)
    db.commit()
    db.refresh(farmer)

    # Issue tokens
    access_token = create_access_token({"sub": str(farmer.id)})
    refresh_token = create_refresh_token({"sub": str(farmer.id)})

    # Persist refresh token
    db.add(AuthToken(
        farmer_id=farmer.id,
        refresh_token=refresh_token,
        expires_at=datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    ))
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        farmer_id=str(farmer.id),
        full_name=farmer.full_name,
        preferred_language=farmer.preferred_language.value,
    )


# ─── Login ────────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
def login(payload: FarmerLogin, db: Session = Depends(get_db)):
    """Login with email OR phone number + password. Returns JWT access & refresh tokens."""
    identifier = payload.identifier.strip()

    # Look up by email or phone
    farmer = (
        db.query(Farmer).filter(Farmer.email == identifier).first()
        or db.query(Farmer).filter(Farmer.phone_number == identifier).first()
    )

    if not farmer or not verify_password(payload.password, farmer.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if not farmer.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    access_token = create_access_token({"sub": str(farmer.id)})
    refresh_token = create_refresh_token({"sub": str(farmer.id)})

    db.add(AuthToken(
        farmer_id=farmer.id,
        refresh_token=refresh_token,
        expires_at=datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    ))
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        farmer_id=str(farmer.id),
        full_name=farmer.full_name,
        preferred_language=farmer.preferred_language.value,
    )


# ─── Refresh Token ────────────────────────────────────────────────────────────

@router.post("/refresh", response_model=TokenResponse)
def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    """Exchange a valid refresh token for a new access token."""
    data = decode_token(payload.refresh_token)

    if data.get("type") != "refresh":
        raise HTTPException(status_code=400, detail="Invalid token type")

    farmer_id = data.get("sub")
    token_record = (
        db.query(AuthToken)
        .filter(
            AuthToken.farmer_id == farmer_id,
            AuthToken.refresh_token == payload.refresh_token,
            AuthToken.revoked == False,
            AuthToken.expires_at > datetime.utcnow(),
        )
        .first()
    )
    if not token_record:
        raise HTTPException(status_code=401, detail="Refresh token invalid or revoked")

    farmer = db.query(Farmer).filter(Farmer.id == farmer_id, Farmer.is_active == True).first()
    if not farmer:
        raise HTTPException(status_code=401, detail="Farmer not found")

    new_access = create_access_token({"sub": str(farmer.id)})
    return TokenResponse(
        access_token=new_access,
        refresh_token=payload.refresh_token,
        farmer_id=str(farmer.id),
        full_name=farmer.full_name,
        preferred_language=farmer.preferred_language.value,
    )


# ─── Logout ───────────────────────────────────────────────────────────────────

@router.post("/logout", status_code=200)
def logout(
    payload: RefreshTokenRequest,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Revoke the refresh token to invalidate the session."""
    token_record = db.query(AuthToken).filter(
        AuthToken.farmer_id == current_farmer.id,
        AuthToken.refresh_token == payload.refresh_token,
    ).first()
    if token_record:
        token_record.revoked = True
        db.commit()
    return {"message": "Logged out successfully"}


# ─── Get Profile ──────────────────────────────────────────────────────────────

@router.get("/me", response_model=FarmerProfile)
def get_me(current_farmer: Farmer = Depends(get_current_farmer)):
    """Get the authenticated farmer's profile."""
    return current_farmer


# ─── Update Profile ───────────────────────────────────────────────────────────

@router.put("/me", response_model=FarmerProfile)
def update_me(
    updates: FarmerProfileUpdate,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Update profile fields: name, region, language, photo."""
    data = updates.dict(exclude_none=True)
    for key, value in data.items():
        setattr(current_farmer, key, value)
    current_farmer.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(current_farmer)
    return current_farmer


# ─── Change Password ──────────────────────────────────────────────────────────

@router.put("/me/password", status_code=200)
def change_password(
    payload: ChangePasswordRequest,
    current_farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Change the authenticated farmer's password."""
    if not verify_password(payload.current_password, current_farmer.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if len(payload.new_password) < 6:
        raise HTTPException(status_code=422, detail="New password must be at least 6 characters")

    current_farmer.password_hash = hash_password(payload.new_password)
    current_farmer.updated_at = datetime.utcnow()
    db.commit()
    return {"message": "Password updated successfully"}
