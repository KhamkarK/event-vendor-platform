"""User and vendor-profile models.

A single `users` table backs all three account types (customer, vendor, admin),
distinguished by the `role` column. Vendor-specific fields live in `VendorProfile`,
a 1:1 extension table, so the base user model stays lean for all roles.
"""
import enum
from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class UserRole(str, enum.Enum):
    CUSTOMER = "customer"
    VENDOR = "vendor"
    ADMIN = "admin"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, nullable=True)
    mobile: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, nullable=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="user_role"), default=UserRole.CUSTOMER, nullable=False)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Permanent account number: assigned once at signup from a role-scoped
    # Postgres sequence (see UserRepository.next_customer_number /
    # .next_service_provider_number) — customers start at 1000, vendors
    # ("service providers") start at 2000. Admin accounts are never assigned
    # one, so this stays NULL for them.
    unique_number: Mapped[int | None] = mapped_column(Integer, unique=True, index=True, nullable=True)
    # OTP verification is a planned future phase; columns exist now so the
    # schema doesn't need another migration when it ships.
    is_email_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_mobile_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Admin-managed "Prime Member" tag for customers (set via the admin Customers
    # tab drag board); currently admin-side only, no customer-facing effect yet.
    is_prime: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Set by the customer via "Join Prime Membership" (POST /users/me/prime-request);
    # cleared once admin promotes them to Prime via AdminService.set_customer_prime.
    prime_requested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    vendor_profile: Mapped["VendorProfile | None"] = relationship(
        "VendorProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    events: Mapped[list["Event"]] = relationship("Event", back_populates="user", cascade="all, delete-orphan")
    wishlist_items: Mapped[list["Wishlist"]] = relationship("Wishlist", back_populates="user", cascade="all, delete-orphan")
    reviews: Mapped[list["VendorReview"]] = relationship("VendorReview", back_populates="user")


class VendorProfile(Base):
    __tablename__ = "vendor_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)

    business_name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. Catering, Venue, Photography
    # KYC identifiers collected at signup (see SignupRequest / AuthService.signup).
    # PAN is mandatory for vendors; GST is optional (not every service provider
    # is GST-registered). Registration-only: not exposed via VendorProfileOut,
    # so they never reach customer-facing search/detail responses.
    pan_number: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gst_number: Mapped[str | None] = mapped_column(String(15), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Other towns (besides `location`, their primary/home base) this vendor is
    # also willing to travel to and serve — lets them show up in a customer's
    # Find Vendors search for those towns too (see VendorService.search).
    service_locations: Mapped[list | None] = mapped_column(JSON, nullable=True, default=list)
    # Instagram/website link the vendor sets themselves; shown to customers on
    # the search-results card (see app/services/vendor_service.py) below the
    # contact number. Freeform, not validated beyond length.
    profile_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Up to 3 http(s) links (Instagram/website) shown to customers on the search
    # card and the vendor detail page; supersedes the single `profile_url` above.
    # The UI treats the 3 slots as fixed positions — [0]=Instagram, [1]=Facebook,
    # [2]=Website (see AccountDetailsModal.tsx) — though this column itself is
    # still just a plain ordered list, same as before.
    profile_urls: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # A single Google Maps (or similar) link to the vendor's location, shown to
    # customers alongside the profile links above. Same http(s)/length rule.
    location_map_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    documents: Mapped[list | None] = mapped_column(  # list of uploaded document URLs for KYC
        __import__("sqlalchemy").JSON, nullable=True, default=list
    )

    commission_rate: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)  # percentage, 5-15
    rating_avg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    rating_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    is_approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_blocked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Set by the vendor via "Premium Membership" (POST /users/me/premium-request);
    # cleared once admin promotes them to Premium via AdminService.set_featured.
    featured_requested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # The date this vendor's Premium grant ends. Required whenever admin sets
    # is_featured=True (see AdminService.set_featured); once this date has
    # passed, VendorProfileOut auto-expires is_featured back to False for
    # every consumer (search, vendor detail, admin board) with no background
    # job needed — see its _expire_featured validator.
    featured_until: Mapped[date | None] = mapped_column(Date, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user: Mapped["User"] = relationship("User", back_populates="vendor_profile")
    packages: Mapped[list["VendorPackage"]] = relationship("VendorPackage", back_populates="vendor", cascade="all, delete-orphan")
    reviews: Mapped[list["VendorReview"]] = relationship("VendorReview", back_populates="vendor", cascade="all, delete-orphan")
    bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="vendor")
    ledger_entries: Mapped[list["LedgerEntry"]] = relationship("LedgerEntry", back_populates="vendor", cascade="all, delete-orphan")
    invoices: Mapped[list["Invoice"]] = relationship("Invoice", back_populates="vendor", cascade="all, delete-orphan")
    blocked_dates: Mapped[list["VendorBlockedDate"]] = relationship(
        "VendorBlockedDate", back_populates="vendor", cascade="all, delete-orphan"
    )

    # Read-only proxies onto the linked account, so admin-facing schemas can
    # surface who actually registered as this vendor without duplicating
    # columns that already live on `User`.
    @property
    def owner_full_name(self) -> str:
        return self.user.full_name

    @property
    def owner_username(self) -> str:
        return self.user.username

    @property
    def owner_email(self) -> str | None:
        return self.user.email

    @property
    def owner_mobile(self) -> str | None:
        return self.user.mobile

    @property
    def owner_unique_number(self) -> int | None:
        return self.user.unique_number
