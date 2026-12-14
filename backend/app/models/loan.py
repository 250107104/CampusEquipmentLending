from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKey, Index, exists, func, select, text
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from app.db import Base
from app.models.equipment import Equipment
from app.models.user import User

LOAN_STATUSES = ("requested", "issued", "returned", "rejected")


class Loan(Base):
    __tablename__ = "loans"
    __table_args__ = (
        # The database guarantees the business rules even under concurrent requests:
        # a unit has at most one issued loan...
        Index("uq_loans_one_active_per_equipment", "equipment_id", unique=True,
              postgresql_where=text("status = 'issued'")),
        # ...and a student has at most one pending request per unit.
        Index("uq_loans_one_request_per_user", "user_id", "equipment_id", unique=True,
              postgresql_where=text("status = 'requested'")),
        Index("ix_loans_user_history", "user_id", "requested_at"),
        Index("ix_loans_equipment_id", "equipment_id"),
        Index("ix_loans_status", "status"),
        CheckConstraint("(status = 'requested') = (decided_at IS NULL)", name="decided_at_matches"),
        CheckConstraint("(decided_at IS NULL) = (decided_by_id IS NULL)", name="decided_by_pair"),
        CheckConstraint("(status = 'returned') = (returned_at IS NOT NULL)", name="returned_at_matches"),
        CheckConstraint("(returned_at IS NULL) = (returned_by_id IS NULL)", name="returned_by_pair"),
        CheckConstraint("returned_at IS NULL OR returned_at >= decided_at", name="return_after_issue"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # RESTRICT everywhere: loan history is never lost.
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipment.id", ondelete="RESTRICT"))
    status: Mapped[str] = mapped_column(
        Enum(*LOAN_STATUSES, name="loan_status"), default="requested", server_default="requested"
    )
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # issued or rejected
    decided_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    returned_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))

    equipment: Mapped[Equipment] = relationship()
    borrower: Mapped[User] = relationship(foreign_keys=[user_id])


# Equipment.available is computed by PostgreSQL on every SELECT: in the catalogue and not issued to anyone.
Equipment.available = column_property(
    Equipment.__table__.c.is_active
    & ~exists(select(Loan.id).where(Loan.equipment_id == Equipment.id, Loan.status == "issued"))
)
