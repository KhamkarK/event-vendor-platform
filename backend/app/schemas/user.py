from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.user import UserRole

MAX_PROFILE_URLS = 3
MAX_DESCRIPTION_WORDS = 200


class VendorProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_name: str
    category: str
    description: str | None = None
    location: str | None = None
    # Other towns this vendor also serves besides `location` (their primary
    # base) — see app/services/vendor_service.py's search-matching.
    service_locations: list[str] | None = None
    # Instagram/website link, shown to customers on the vendor search card
    # below the contact number (see app/services/vendor_service.py).
    profile_url: str | None = None
    # Up to 3 Instagram/website links, shown to customers on the vendor search
    # card and the vendor detail page.
    profile_urls: list[str] | None = None
    # Google Maps (or similar) link to the vendor's location.
    location_map_url: str | None = None
    documents: list[str] | None = None
    commission_rate: float
    rating_avg: float
    rating_count: int
    is_approved: bool
    is_blocked: bool
    is_featured: bool
    # The date this vendor's Premium grant ends; None means no grant is active
    # (or, for vendors from before this feature existed, none was ever set).
    featured_until: date | None = None
    featured_requested: bool
    created_at: datetime

    @model_validator(mode="after")
    def _expire_featured(self) -> "VendorProfileOut":
        """Auto-reverts a lapsed Premium grant to Standard for every consumer
        of this schema (search results, vendor detail, admin board) the
        moment it's read — no background job needed to flip the DB column."""
        if self.is_featured and self.featured_until is not None and self.featured_until < date.today():
            self.is_featured = False
        return self


class VendorProfileAdminOut(VendorProfileOut):
    """Admin-only view: adds who actually registered as this vendor.

    The public VendorProfileOut deliberately stops at business-facing fields;
    this extends it with the linked account's name/contact so admin screens
    (Vendor Management, Commissions) can show the registrant, not just the
    business name.
    """

    owner_full_name: str
    owner_username: str
    owner_email: str | None = None
    owner_mobile: str | None = None
    owner_unique_number: int | None = None


class VendorProfileUpdate(BaseModel):
    business_name: str | None = None
    category: str | None = None
    description: str | None = None
    location: str | None = None
    service_locations: list[str] | None = None
    profile_url: str | None = None
    profile_urls: list[str] | None = None
    location_map_url: str | None = None
    documents: list[str] | None = None

    @field_validator("location_map_url")
    @classmethod
    def validate_location_map_url(cls, url: str | None) -> str | None:
        if url is None:
            return None
        cleaned = url.strip()
        if not cleaned:
            return None
        if len(cleaned) > 500:
            raise ValueError("Location map link must be at most 500 characters")
        # http(s) only — same rule as profile_urls, rendered as a clickable anchor.
        if not cleaned.lower().startswith(("http://", "https://")):
            raise ValueError("Location map link must start with http:// or https://")
        return cleaned

    @field_validator("profile_urls")
    @classmethod
    def validate_profile_urls(cls, urls: list[str] | None) -> list[str] | None:
        if urls is None:
            return None
        # Trim, drop blanks and duplicates (order kept).
        cleaned = list(dict.fromkeys(url.strip() for url in urls if url.strip()))
        if len(cleaned) > MAX_PROFILE_URLS:
            raise ValueError(f"At most {MAX_PROFILE_URLS} profile links are allowed")
        for url in cleaned:
            if len(url) > 500:
                raise ValueError("Each profile link must be at most 500 characters")
            # http(s) only — the links are rendered as clickable anchors for customers.
            if not url.lower().startswith(("http://", "https://")):
                raise ValueError("Each profile link must start with http:// or https://")
        return cleaned

    @field_validator("service_locations")
    @classmethod
    def validate_service_locations(cls, locations: list[str] | None) -> list[str] | None:
        if locations is None:
            return None
        # Trim, drop blanks and duplicates (order kept) — same shape as profile_urls above.
        return list(dict.fromkeys(loc.strip() for loc in locations if loc.strip()))

    @field_validator("description")
    @classmethod
    def validate_description(cls, description: str | None) -> str | None:
        if description is None:
            return None
        # Trim, and treat an all-whitespace value as "cleared" (None) rather
        # than storing an empty string — same intent as profile_urls/
        # service_locations dropping blanks above.
        cleaned = description.strip()
        if not cleaned:
            return None
        word_count = len(cleaned.split())
        if word_count > MAX_DESCRIPTION_WORDS:
            raise ValueError(f"Description must be at most {MAX_DESCRIPTION_WORDS} words (currently {word_count})")
        return cleaned


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str
    email: str | None = None
    mobile: str | None = None
    role: UserRole
    is_active: bool
    is_prime: bool
    prime_requested: bool
    created_at: datetime
    vendor_profile: VendorProfileOut | None = None
    # Permanent account number (1000+ for customers, 2000+ for service
    # providers); see User.unique_number. None for admin accounts.
    unique_number: int | None = None


class UserUpdate(BaseModel):
    full_name: str | None = None
    email: str | None = None
    mobile: str | None = None


class AdminPasswordReset(BaseModel):
    """Admin-set password for a vendor or customer account — no email/token
    flow involved; the admin sets the new password directly (see AdminService
    .reset_customer_password / .reset_vendor_password)."""

    new_password: str = Field(min_length=8, max_length=128)
