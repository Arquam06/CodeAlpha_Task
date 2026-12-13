import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.models import (
    Address,
    Cart,
    CustomerProfile,
    DeliveryPartner,
    PasswordResetToken,
    Restaurant,
    User,
)
from app.schemas.schemas import (
    AddressCreate,
    AddressOut,
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserOut,
    UserProfileUpdate,
)
from app.services.notifications import create_notification, log_activity

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_user(user: User) -> UserOut:
    profile = user.customer_profile
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        avatar_url=user.avatar_url,
        default_location=profile.default_location if profile else "Downtown",
        dietary_preference=profile.dietary_preference if profile else "all",
        loyalty_points=profile.loyalty_points if profile else 0,
        created_at=user.created_at,
    )


def _slugify(value: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() else "-" for ch in value.strip())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-") or f"restaurant-{secrets.token_hex(3)}"


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email_norm).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == "customer":
        db.add(CustomerProfile(user_id=user.id))
        db.add(Cart(user_id=user.id))
    elif payload.role == "owner":
        rest_name = (payload.restaurant_name or f"{user.full_name}'s Kitchen").strip()
        base_slug = _slugify(rest_name)
        slug = base_slug
        counter = 1
        while db.query(Restaurant).filter(Restaurant.slug == slug).first():
            slug = f"{base_slug}-{counter}"
            counter += 1
        restaurant = Restaurant(
            owner_id=user.id,
            name=rest_name,
            slug=slug,
            description=f"Freshly prepared {payload.cuisine_type or 'artisan'} dishes.",
            cuisine_type=(payload.cuisine_type or "Contemporary").strip(),
            address=(payload.restaurant_address or "120 Market Street").strip(),
            city="Downtown",
            phone=user.phone or "+1 555-0100",
            status="pending",
            is_open=True,
        )
        db.add(restaurant)
    elif payload.role == "delivery":
        db.add(
            DeliveryPartner(
                user_id=user.id,
                vehicle_type=payload.vehicle_type or "Scooter",
                vehicle_number=payload.vehicle_number or f"DF-{user.id:03d}",
                zone="Downtown",
                is_available=True,
            )
        )

    create_notification(
        db,
        user_id=user.id,
        title="Welcome to DineFlow",
        message="Your account is ready. Good Food. Smooth Experience.",
        notif_type="account",
    )
    log_activity(db, user.id, "user.registered", "user", str(user.id), f"Role: {user.role}")
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_serialize_user(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Please contact an administrator.",
        )

    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_serialize_user(user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    return {"message": "Signed out successfully."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    response = {
        "message": "If an account exists for that email, a password reset token has been generated."
    }
    if user:
        raw_token = secrets.token_urlsafe(24)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
                used=False,
            )
        )
        db.commit()
        if settings.ENVIRONMENT == "development":
            response["dev_reset_token"] = raw_token
    return response


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(payload.token.strip().encode("utf-8")).hexdigest()
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash, PasswordResetToken.used.is_(False))
        .order_by(PasswordResetToken.id.desc())
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or already used reset token.")
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    record.used = True
    create_notification(
        db,
        user_id=user.id,
        title="Password Updated",
        message="Your DineFlow password was reset successfully.",
        notif_type="account",
    )
    db.commit()
    return {"message": "Password has been reset successfully. You can now sign in."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return _serialize_user(current_user)


@router.put("/me", response_model=UserOut)
def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()

    if payload.default_location is not None or payload.dietary_preference is not None:
        profile = current_user.customer_profile
        if not profile:
            profile = CustomerProfile(user_id=current_user.id)
            db.add(profile)
            db.flush()
        if payload.default_location is not None:
            profile.default_location = payload.default_location.strip()
        if payload.dietary_preference is not None:
            profile.dietary_preference = payload.dietary_preference

    db.commit()
    db.refresh(current_user)
    return _serialize_user(current_user)


@router.get("/addresses", response_model=List[AddressOut])
def list_addresses(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(Address)
        .filter(Address.user_id == current_user.id)
        .order_by(Address.is_default.desc(), Address.id.desc())
        .all()
    )


@router.post("/addresses", response_model=AddressOut, status_code=status.HTTP_201_CREATED)
def create_address(
    payload: AddressCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.is_default:
        db.query(Address).filter(Address.user_id == current_user.id).update({"is_default": False})
    has_existing = db.query(Address).filter(Address.user_id == current_user.id).count() > 0
    addr = Address(
        user_id=current_user.id,
        label=payload.label.strip(),
        street=payload.street.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        postal_code=payload.postal_code.strip(),
        landmark=payload.landmark.strip() if payload.landmark else None,
        is_default=payload.is_default or not has_existing,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr


@router.delete("/addresses/{address_id}")
def delete_address(
    address_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = db.query(Address).filter(Address.id == address_id, Address.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found.")
    db.delete(addr)
    db.commit()
    return {"message": "Address removed."}
