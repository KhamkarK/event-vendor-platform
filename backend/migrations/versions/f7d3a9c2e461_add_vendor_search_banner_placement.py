"""add vendor_search_banner placement

Revision ID: f7d3a9c2e461
Revises: a4c8f2e9d517
Create Date: 2026-12-09 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op

revision: str = 'f7d3a9c2e461'
down_revision: Union[str, None] = 'a4c8f2e9d517'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Postgres can't run ALTER TYPE ... ADD VALUE inside the ambient
    # transaction Alembic wraps each migration in, so this runs it in its own
    # autocommit block — same reason the admin advertisements upload can't
    # use this new value until this migration has actually committed it.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE advertisement_placement ADD VALUE IF NOT EXISTS 'vendor_search_banner'")


def downgrade() -> None:
    # Postgres has no ALTER TYPE ... DROP VALUE — removing an enum value
    # requires rebuilding the type, which isn't worth doing for a rollback
    # here. Any 'vendor_search_banner' rows would need to be reassigned or
    # deleted by hand first if this is ever reversed.
    pass
