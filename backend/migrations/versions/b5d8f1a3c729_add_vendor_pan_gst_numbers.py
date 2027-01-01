"""add vendor pan and gst numbers

Revision ID: b5d8f1a3c729
Revises: a9c2e5f7b318
Create Date: 2027-01-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'b5d8f1a3c729'
down_revision: Union[str, None] = 'a9c2e5f7b318'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # KYC identifiers collected at signup (see SignupRequest / AuthService.signup).
    # PAN is mandatory for new vendor signups going forward; GST is optional.
    # Nullable here since existing vendor rows predate this field.
    op.add_column('vendor_profiles', sa.Column('pan_number', sa.String(length=10), nullable=True))
    op.add_column('vendor_profiles', sa.Column('gst_number', sa.String(length=15), nullable=True))


def downgrade() -> None:
    op.drop_column('vendor_profiles', 'gst_number')
    op.drop_column('vendor_profiles', 'pan_number')
