import re

from pydantic import BaseModel, Field, field_validator

from app.models.user import UserRole
from app.schemas.user import UserOut

# Standard Indian PAN (10 chars, e.g. ABCDE1234F) and GSTIN (15 chars) formats.
PAN_PATTERN = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")
GST_PATTERN = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[A-Z0-9]{1}$")


class SignupRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    full_name: str = Field(min_length=2, max_length=150)
    email: str | None = None
    mobile: str | None = None
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.CUSTOMER

    # Required only when role == vendor; validated in the service layer.
    business_name: str | None = None
    category: str | None = None
    location: str | None = None
    # Optional: other towns besides `location` this vendor also serves.
    service_locations: list[str] | None = None
    # Required only when role == vendor (checked in the service layer, same as
    # business_name etc. above). Format is always validated when provided.
    pan_number: str | None = None
    # Optional even for vendors — not every service provider is GST-registered.
    gst_number: str | None = None

    @field_validator("pan_number")
    @classmethod
    def validate_pan_number(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned:
            return None
        if not PAN_PATTERN.match(cleaned):
            raise ValueError("PAN number must be in the standard format, e.g. ABCDE1234F")
        return cleaned

    @field_validator("gst_number")
    @classmethod
    def validate_gst_number(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned:
            return None
        if not GST_PATTERN.match(cleaned):
            raise ValueError("GST number must be in the standard 15-character GSTIN format")
        return cleaned


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class RefreshRequest(BaseModel):
    refresh_token: str
