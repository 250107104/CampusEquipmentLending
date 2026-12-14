"""Import every model here so Alembic autogenerate sees all tables on Base.metadata."""

from app.models.equipment import Equipment
from app.models.loan import LOAN_STATUSES, Loan
from app.models.user import User

__all__ = ["Equipment", "LOAN_STATUSES", "Loan", "User"]
