from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models.user import User, UserRole, VendorProfile


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def next_customer_number(self) -> int:
        """Next value from customer_number_seq (starts at 1000 — see the
        add_user_unique_number migration). A real Postgres sequence, not a
        MAX()+1 query, so concurrent signups can't collide."""
        return self.db.execute(text("SELECT nextval('customer_number_seq')")).scalar_one()

    def next_service_provider_number(self) -> int:
        """Next value from service_provider_number_seq (starts at 2000)."""
        return self.db.execute(text("SELECT nextval('service_provider_number_seq')")).scalar_one()

    def get_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def get_by_username(self, username: str) -> User | None:
        return self.db.scalar(select(User).where(User.username == username))

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email))

    def get_by_mobile(self, mobile: str) -> User | None:
        return self.db.scalar(select(User).where(User.mobile == mobile))

    def create(self, user: User) -> User:
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def create_vendor_profile(self, profile: VendorProfile) -> VendorProfile:
        self.db.add(profile)
        self.db.commit()
        self.db.refresh(profile)
        return profile

    def update(self, user: User) -> User:
        self.db.commit()
        self.db.refresh(user)
        return user

    def delete(self, user: User) -> None:
        self.db.delete(user)
        self.db.commit()

    def list_vendor_profiles(
        self,
        *,
        category: str | None = None,
        categories: list[str] | None = None,
        min_rating: float | None = None,
        max_budget: float | None = None,
        only_approved: bool = True,
    ) -> list[VendorProfile]:
        # Note: location is deliberately NOT filtered here — a vendor can also
        # serve locations beyond their primary one (service_locations), so
        # VendorService.search does that matching itself, after this query.
        stmt = select(VendorProfile)
        if only_approved:
            stmt = stmt.where(VendorProfile.is_approved.is_(True), VendorProfile.is_blocked.is_(False))
        if categories:
            # Exact-match multi-select (e.g. from the Event Types picklist flow) takes
            # precedence over the free-text single category search below.
            stmt = stmt.where(VendorProfile.category.in_(categories))
        elif category:
            stmt = stmt.where(VendorProfile.category.ilike(f"%{category}%"))
        if min_rating is not None:
            stmt = stmt.where(VendorProfile.rating_avg >= min_rating)
        # Highest-rated vendors first; more reviews breaks a tie on average rating.
        stmt = stmt.order_by(VendorProfile.rating_avg.desc(), VendorProfile.rating_count.desc())
        return list(self.db.scalars(stmt))

    def get_vendor_profile(self, vendor_id: int) -> VendorProfile | None:
        return self.db.get(VendorProfile, vendor_id)

    def list_pending_vendor_approvals(self) -> list[VendorProfile]:
        return list(self.db.scalars(select(VendorProfile).where(VendorProfile.is_approved.is_(False))))

    def list_customers(self) -> list[User]:
        return list(self.db.scalars(select(User).where(User.role == UserRole.CUSTOMER).order_by(User.created_at.desc())))
