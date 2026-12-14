"""Модели: users, equipment, loans."""
import enum
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    MetaData,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

# Предсказуемые имена ограничений, чтобы миграции могли на них ссылаться
NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


class UserRole(str, enum.Enum):
    STUDENT = "student"
    COORDINATOR = "coordinator"


class LoanStatus(str, enum.Enum):
    REQUESTED = "requested"  # студент подал заявку
    ISSUED = "issued"        # вещь выдана (это и есть "активный заём")
    RETURNED = "returned"    # вещь вернули
    REJECTED = "rejected"    # координатор отказал


def _values(enum_cls: type[enum.Enum]) -> list[str]:
    return [item.value for item in enum_cls]


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", values_callable=_values),
        default=UserRole.STUDENT,
        server_default=UserRole.STUDENT.value,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    loans: Mapped[list["Loan"]] = relationship(
        back_populates="user", foreign_keys="Loan.user_id"
    )

    __table_args__ = (
        # email уникален без учёта регистра
        Index("uq_users_email_lower", func.lower(email), unique=True),
    )


class Equipment(Base):
    """Одна строка = одна физическая единица."""

    __tablename__ = "equipment"

    id: Mapped[int] = mapped_column(primary_key=True)
    inventory_code: Mapped[str] = mapped_column(String(50), unique=True)
    name: Mapped[str] = mapped_column(String(150))
    category: Mapped[str] = mapped_column(String(80), index=True)
    description: Mapped[str | None] = mapped_column(Text)
    # Путь или ссылка на фото, сам файл хранит фронтенд
    image_url: Mapped[str | None] = mapped_column(String(500))
    # False = списано/убрано из каталога (история займов сохраняется)
    is_active: Mapped[bool] = mapped_column(default=True, server_default=text("true"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    loans: Mapped[list["Loan"]] = relationship(back_populates="equipment")


class Loan(Base):
    __tablename__ = "loans"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    equipment_id: Mapped[int] = mapped_column(
        ForeignKey("equipment.id", ondelete="RESTRICT")
    )
    status: Mapped[LoanStatus] = mapped_column(
        Enum(LoanStatus, name="loan_status", values_callable=_values),
        default=LoanStatus.REQUESTED,
        server_default=LoanStatus.REQUESTED.value,
    )
    requested_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    # Решение по заявке (выдать или отказать)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    decided_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )
    # Приём возврата
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    returned_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )

    user: Mapped[User] = relationship(back_populates="loans", foreign_keys=[user_id])
    equipment: Mapped[Equipment] = relationship(back_populates="loans")
    decided_by: Mapped[User | None] = relationship(foreign_keys=[decided_by_id])
    returned_by: Mapped[User | None] = relationship(foreign_keys=[returned_by_id])

    __table_args__ = (
        # Главное правило: не больше одного активного займа на единицу
        Index(
            "uq_loans_one_active_per_equipment",
            "equipment_id",
            unique=True,
            postgresql_where=text("status = 'issued'"),
        ),
        # Один студент не может дважды запросить одну и ту же вещь
        Index(
            "uq_loans_one_request_per_user",
            "user_id",
            "equipment_id",
            unique=True,
            postgresql_where=text("status = 'requested'"),
        ),
        Index("ix_loans_user_history", "user_id", "requested_at"),
        Index("ix_loans_equipment_id", "equipment_id"),
        Index("ix_loans_status", "status"),
        # Поля всегда соответствуют статусу
        CheckConstraint(
            "(status = 'requested') = (decided_at IS NULL)", name="decided_at_matches"
        ),
        CheckConstraint(
            "(decided_at IS NULL) = (decided_by_id IS NULL)", name="decided_by_pair"
        ),
        CheckConstraint(
            "(status = 'returned') = (returned_at IS NOT NULL)",
            name="returned_at_matches",
        ),
        CheckConstraint(
            "(returned_at IS NULL) = (returned_by_id IS NULL)", name="returned_by_pair"
        ),
        CheckConstraint(
            "returned_at IS NULL OR returned_at >= decided_at", name="return_after_issue"
        ),
    )
