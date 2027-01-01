"""add vendor location map url

Revision ID: a9c2e5f7b318
Revises: fe8284fc3279
Create Date: 2027-01-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a9c2e5f7b318'
down_revision: Union[str, None] = 'fe8284fc3279'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Single Google Maps (or similar) link to the vendor's location, shown to
    # customers alongside the existing profile_urls links.
    op.add_column('vendor_profiles', sa.Column('location_map_url', sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column('vendor_profiles', 'location_map_url')
