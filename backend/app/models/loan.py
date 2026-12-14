from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, exists, func, select, text
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from app.db import Base
from app.models.equipment import Equipment
from app.models.user import User

LOAN_STATUSES = ("requested", "issued", "returned", "rejected", "cancelled")


class Loan(Base):
    __tablename__ = "loans"
    __table_args__ = (
        CheckConstraint(f"status IN {LOAN_STATUSES}", name="status"),
        # The database guarantees the business rules even under concurrent requests:
        # a unit has at most one issued loan...
        Index("uq_loans_one_issued_per_equipment", "equipment_id", unique=True,
              postgresql_where=text("status = 'issued'")),
        # ...and a student has at most one pending request per unit.
        Index("uq_loans_one_request_per_borrower", "equipment_id", "borrower_id", unique=True,
              postgresql_where=text("status = 'requested'")),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # RESTRICT: equipment with loan history cannot be deleted, so history is never lost.
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipment.id", ondelete="RESTRICT"), index=True)
    borrower_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    processed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(20), default="requested", server_default="requested")
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    issued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    equipment: Mapped[Equipment] = relationship()
    borrower: Mapped[User] = relationship(foreign_keys=[borrower_id])


# Equipment.available is computed by PostgreSQL on every SELECT: true when the unit has no issued loan.
Equipment.available = column_property(
    ~exists(select(Loan.id).where(Loan.equipment_id == Equipment.id, Loan.status == "issued"))
)
