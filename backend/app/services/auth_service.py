from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token, decode_token, hash_password, verify_password
from app.models.user import User, UserRole, VendorProfile
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, SignupRequest, TokenResponse
from app.schemas.user import UserOut


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)

    def signup(self, payload: SignupRequest) -> TokenResponse:
        if self.users.get_by_username(payload.username):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")
        if payload.email and self.users.get_by_email(payload.email):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
        if payload.mobile and self.users.get_by_mobile(payload.mobile):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Mobile number already registered")

        if payload.role == UserRole.VENDOR and not (
            payload.business_name and payload.category and payload.location and payload.service_locations
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="business_name, category, location and at least one taluka are required for service provider signup",
            )
        if payload.role == UserRole.VENDOR and not payload.pan_number:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="PAN number is required for service provider signup",
            )

        unique_number = None
        if payload.role == UserRole.CUSTOMER:
            unique_number = self.users.next_customer_number()
        elif payload.role == UserRole.VENDOR:
            unique_number = self.users.next_service_provider_number()

        user = User(
            username=payload.username,
            full_name=payload.full_name,
            email=payload.email,
            mobile=payload.mobile,
            hashed_password=hash_password(payload.password),
            role=payload.role,
            # Prime is now free/default for every customer account; vendor and
            # admin signups are unaffected (is_prime has no effect for them).
            is_prime=(payload.role == UserRole.CUSTOMER),
            unique_number=unique_number,
        )
        user = self.users.create(user)

        if payload.role == UserRole.VENDOR:
            # Trim/dedupe/drop blanks, same as VendorProfileUpdate.service_locations.
            service_locations = (
                list(dict.fromkeys(loc.strip() for loc in payload.service_locations if loc.strip()))
                if payload.service_locations
                else None
            )
            profile = VendorProfile(
                user_id=user.id,
                business_name=payload.business_name,
                category=payload.category,
                location=payload.location,
                service_locations=service_locations,
                pan_number=payload.pan_number,
                gst_number=payload.gst_number,
                # Temporary: AUTO_APPROVE_VENDORS lets new vendors skip the
                # admin-review queue and log in right away (see config.py).
                is_approved=settings.AUTO_APPROVE_VENDORS,
            )
            self.users.create_vendor_profile(profile)
            self.db.refresh(user)

        self._ensure_vendor_can_login(user)
        return self._issue_tokens(user)

    def login(self, payload: LoginRequest) -> TokenResponse:
        user = self.users.get_by_username(payload.username)
        if not user or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")
        self._ensure_vendor_can_login(user)
        return self._issue_tokens(user)

    def refresh(self, refresh_token: str) -> TokenResponse:
        try:
            payload = decode_token(refresh_token)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token") from exc
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
        user = self.users.get_by_id(int(payload["sub"]))
        if not user or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
        self._ensure_vendor_can_login(user)
        return self._issue_tokens(user)

    def _ensure_vendor_can_login(self, user: User) -> None:
        """Vendors must be admin-approved (and not blocked) before they can hold
        a session — checked on signup, login, and token refresh alike, so the
        gate can't be bypassed by refreshing a token issued before approval."""
        if user.role != UserRole.VENDOR:
            return
        profile = user.vendor_profile
        if profile and profile.is_blocked:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Your service provider account has been blocked. Please contact support."
            )
        if not profile or not profile.is_approved:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your service provider account is pending admin approval. You can log in once it has been approved.",
            )

    def _issue_tokens(self, user: User) -> TokenResponse:
        access_token = create_access_token(subject=str(user.id), role=user.role.value)
        refresh_token = create_refresh_token(subject=str(user.id))
        return TokenResponse(access_token=access_token, refresh_token=refresh_token, user=UserOut.model_validate(user))
