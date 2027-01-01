"""add unique customer/service-provider numbers

Revision ID: fe8284fc3279
Revises: a4c8f2e9d517
Create Date: 2027-01-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'fe8284fc3279'
down_revision: Union[str, None] = 'a4c8f2e9d517'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('unique_number', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_users_unique_number'), 'users', ['unique_number'], unique=True)

    # Two independent, gap-tolerant counters: customer numbers start at 1000,
    # service provider (vendor) numbers start at 2000. Real Postgres
    # sequences (not a MAX()+1 query) so concurrent signups can't collide —
    # see UserRepository.next_customer_number / .next_service_provider_number.
    op.execute("CREATE SEQUENCE customer_number_seq START WITH 1000 INCREMENT BY 1")
    op.execute("CREATE SEQUENCE service_provider_number_seq START WITH 2000 INCREMENT BY 1")

    # Backfill any accounts that already exist (oldest first), so nobody
    # already registered is left without a number. Role is stored as the
    # enum member's NAME ('CUSTOMER'/'VENDOR'), same as the other migrations
    # in this chain (see 7c2f9b4a1d3e_seed_admin_user.py).
    op.execute(
        """
        WITH ordered AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) - 1 AS rn
            FROM users WHERE role = 'CUSTOMER'
        )
        UPDATE users SET unique_number = 1000 + ordered.rn
        FROM ordered WHERE users.id = ordered.id
        """
    )
    op.execute(
        """
        WITH ordered AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) - 1 AS rn
            FROM users WHERE role = 'VENDOR'
        )
        UPDATE users SET unique_number = 2000 + ordered.rn
        FROM ordered WHERE users.id = ordered.id
        """
    )

    # Move each sequence past whatever the backfill just used, so the next
    # nextval() continues the series instead of colliding with it.
    op.execute(
        "SELECT setval('customer_number_seq', "
        "GREATEST((SELECT COALESCE(MAX(unique_number), 999) FROM users WHERE role = 'CUSTOMER'), 999))"
    )
    op.execute(
        "SELECT setval('service_provider_number_seq', "
        "GREATEST((SELECT COALESCE(MAX(unique_number), 1999) FROM users WHERE role = 'VENDOR'), 1999))"
    )


def downgrade() -> None:
    op.execute("DROP SEQUENCE IF EXISTS customer_number_seq")
    op.execute("DROP SEQUENCE IF EXISTS service_provider_number_seq")
    op.drop_index(op.f('ix_users_unique_number'), table_name='users')
    op.drop_column('users', 'unique_number')
