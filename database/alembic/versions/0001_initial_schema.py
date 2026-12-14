"""initial schema

Revision ID: 0001
Revises: 
Create Date: 2026-12-14 11:12:55.094185
"""
from alembic import op
import sqlalchemy as sa


revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('equipment',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('inventory_code', sa.String(length=50), nullable=False),
    sa.Column('name', sa.String(length=150), nullable=False),
    sa.Column('category', sa.String(length=80), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_equipment')),
    sa.UniqueConstraint('inventory_code', name=op.f('uq_equipment_inventory_code'))
    )
    op.create_index(op.f('ix_equipment_category'), 'equipment', ['category'], unique=False)
    op.create_table('users',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('full_name', sa.String(length=120), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('password_hash', sa.String(length=255), nullable=False),
    sa.Column('role', sa.Enum('student', 'coordinator', name='user_role'), server_default='student', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_users'))
    )
    op.create_index('uq_users_email_lower', 'users', [sa.literal_column('lower(email)')], unique=True)
    op.create_table('loans',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('equipment_id', sa.Integer(), nullable=False),
    sa.Column('status', sa.Enum('requested', 'issued', 'returned', 'rejected', name='loan_status'), server_default='requested', nullable=False),
    sa.Column('requested_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('decided_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('decided_by_id', sa.Integer(), nullable=True),
    sa.Column('returned_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('returned_by_id', sa.Integer(), nullable=True),
    sa.CheckConstraint("(status = 'requested') = (decided_at IS NULL)", name=op.f('ck_loans_decided_at_matches')),
    sa.CheckConstraint("(status = 'returned') = (returned_at IS NOT NULL)", name=op.f('ck_loans_returned_at_matches')),
    sa.CheckConstraint('(decided_at IS NULL) = (decided_by_id IS NULL)', name=op.f('ck_loans_decided_by_pair')),
    sa.CheckConstraint('(returned_at IS NULL) = (returned_by_id IS NULL)', name=op.f('ck_loans_returned_by_pair')),
    sa.CheckConstraint('returned_at IS NULL OR returned_at >= decided_at', name=op.f('ck_loans_return_after_issue')),
    sa.ForeignKeyConstraint(['decided_by_id'], ['users.id'], name=op.f('fk_loans_decided_by_id_users'), ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['equipment_id'], ['equipment.id'], name=op.f('fk_loans_equipment_id_equipment'), ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['returned_by_id'], ['users.id'], name=op.f('fk_loans_returned_by_id_users'), ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_loans_user_id_users'), ondelete='RESTRICT'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_loans'))
    )
    op.create_index('ix_loans_equipment_id', 'loans', ['equipment_id'], unique=False)
    op.create_index('ix_loans_status', 'loans', ['status'], unique=False)
    op.create_index('ix_loans_user_history', 'loans', ['user_id', 'requested_at'], unique=False)
    op.create_index('uq_loans_one_active_per_equipment', 'loans', ['equipment_id'], unique=True, postgresql_where=sa.text("status = 'issued'"))
    op.create_index('uq_loans_one_request_per_user', 'loans', ['user_id', 'equipment_id'], unique=True, postgresql_where=sa.text("status = 'requested'"))


def downgrade() -> None:
    op.drop_index('uq_loans_one_request_per_user', table_name='loans', postgresql_where=sa.text("status = 'requested'"))
    op.drop_index('uq_loans_one_active_per_equipment', table_name='loans', postgresql_where=sa.text("status = 'issued'"))
    op.drop_index('ix_loans_user_history', table_name='loans')
    op.drop_index('ix_loans_status', table_name='loans')
    op.drop_index('ix_loans_equipment_id', table_name='loans')
    op.drop_table('loans')
    op.drop_index('uq_users_email_lower', table_name='users')
    op.drop_table('users')
    op.drop_index(op.f('ix_equipment_category'), table_name='equipment')
    op.drop_table('equipment')
    # Типы ENUM сами не удаляются вместе с таблицами
    sa.Enum(name="loan_status").drop(op.get_bind())
    sa.Enum(name="user_role").drop(op.get_bind())
