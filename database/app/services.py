"""Операции с базой. Бэкенд вызывает только эти функции.

Функции НЕ делают commit: транзакцией управляет вызывающий код
(with SessionLocal.begin() as session: ...).

actor_id / coordinator_id / user_id бэкенд обязан брать из сессии входа,
а не из тела запроса.
"""
from dataclasses import dataclass

from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Equipment, Loan, LoanStatus, User, UserRole


class LendingError(Exception):
    """Базовая ошибка."""


class NotFound(LendingError):
    """HTTP 404"""


class Forbidden(LendingError):
    """HTTP 403"""


class Conflict(LendingError):
    """HTTP 409"""


EQUIPMENT_FIELDS = {"inventory_code", "name", "category", "description", "image_url", "is_active"}


# ---------- внутренние помощники ----------

def _require_coordinator(session: Session, user_id: int) -> User:
    user = session.get(User, user_id)
    if user is None or user.role != UserRole.COORDINATOR:
        raise Forbidden("Действие доступно только координатору")
    return user


def _lock_equipment(session: Session, equipment_id: int) -> Equipment:
    """SELECT ... FOR UPDATE: параллельные операции с вещью идут по очереди."""
    item = session.get(
        Equipment, equipment_id, with_for_update=True, populate_existing=True
    )
    if item is None:
        raise NotFound("Оборудование не найдено")
    return item


def _lock_loan(session: Session, loan_id: int) -> Loan:
    loan = session.get(Loan, loan_id, with_for_update=True, populate_existing=True)
    if loan is None:
        raise NotFound("Заявка не найдена")
    return loan


def _is_issued(session: Session, equipment_id: int) -> bool:
    return session.scalar(
        select(
            exists().where(
                Loan.equipment_id == equipment_id, Loan.status == LoanStatus.ISSUED
            )
        )
    )


def _flush(session: Session, message: str) -> None:
    """Превращает нарушение ограничения в базе в понятную ошибку."""
    try:
        session.flush()
    except IntegrityError as error:
        session.rollback()
        raise Conflict(message) from error


# ---------- каталог ----------

@dataclass(frozen=True)
class CatalogueItem:
    equipment: Equipment
    available: bool


def list_catalogue(
    session: Session,
    *,
    search: str | None = None,
    category: str | None = None,
    only_available: bool = False,
    include_inactive: bool = False,
) -> list[CatalogueItem]:
    issued = exists().where(
        Loan.equipment_id == Equipment.id, Loan.status == LoanStatus.ISSUED
    )
    available = (Equipment.is_active & ~issued).label("available")
    query = select(Equipment, available).order_by(Equipment.name, Equipment.id)

    if not include_inactive:
        query = query.where(Equipment.is_active)
    if search:
        query = query.where(Equipment.name.icontains(search, autoescape=True))
    if category:
        query = query.where(Equipment.category == category)
    if only_available:
        query = query.where(Equipment.is_active, ~issued)

    return [CatalogueItem(item, free) for item, free in session.execute(query)]


def create_equipment(
    session: Session,
    coordinator_id: int,
    *,
    inventory_code: str,
    name: str,
    category: str,
    description: str | None = None,
    image_url: str | None = None,
) -> Equipment:
    _require_coordinator(session, coordinator_id)
    item = Equipment(
        inventory_code=inventory_code.strip(),
        name=name.strip(),
        category=category.strip(),
        description=description,
        image_url=image_url,
    )
    session.add(item)
    _flush(session, "Такой инвентарный номер уже есть")
    return item


def update_equipment(
    session: Session, coordinator_id: int, equipment_id: int, **changes
) -> Equipment:
    _require_coordinator(session, coordinator_id)
    unknown = set(changes) - EQUIPMENT_FIELDS
    if unknown:
        raise ValueError(f"Нельзя изменить поля: {', '.join(sorted(unknown))}")
    item = _lock_equipment(session, equipment_id)
    if changes.get("is_active") is False and _is_issued(session, equipment_id):
        raise Conflict("Вещь сейчас выдана, сначала примите возврат")
    for field, value in changes.items():
        setattr(item, field, value)
    _flush(session, "Некорректные данные или занятый инвентарный номер")
    return item


def delete_equipment(session: Session, coordinator_id: int, equipment_id: int) -> None:
    """Без истории удаляется совсем, с историей только скрывается из каталога."""
    _require_coordinator(session, coordinator_id)
    item = _lock_equipment(session, equipment_id)
    if _is_issued(session, equipment_id):
        raise Conflict("Вещь сейчас выдана, удалить нельзя")

    has_history = session.scalar(
        select(exists().where(Loan.equipment_id == equipment_id))
    )
    if has_history:
        item.is_active = False
        pending = session.scalars(
            select(Loan)
            .where(
                Loan.equipment_id == equipment_id,
                Loan.status == LoanStatus.REQUESTED,
            )
            .with_for_update()
        )
        for loan in pending:
            _decide(loan, LoanStatus.REJECTED, coordinator_id)
    else:
        session.delete(item)
    session.flush()


# ---------- займы ----------

def _decide(loan: Loan, status: LoanStatus, coordinator_id: int) -> None:
    loan.status = status
    loan.decided_at = func.clock_timestamp()
    loan.decided_by_id = coordinator_id


def request_loan(session: Session, user_id: int, equipment_id: int) -> Loan:
    if session.get(User, user_id) is None:
        raise NotFound("Пользователь не найден")
    item = _lock_equipment(session, equipment_id)
    if not item.is_active:
        raise Conflict("Эта вещь убрана из каталога")
    if _is_issued(session, equipment_id):
        raise Conflict("Вещь уже выдана")
    loan = Loan(user_id=user_id, equipment_id=equipment_id)
    session.add(loan)
    _flush(session, "Вы уже подали заявку на эту вещь")
    session.refresh(loan)
    return loan


def approve_issue(session: Session, loan_id: int, coordinator_id: int) -> Loan:
    _require_coordinator(session, coordinator_id)
    # Порядок блокировок всегда один: сначала вещь, потом заявка (без deadlock)
    equipment_id = session.scalar(select(Loan.equipment_id).where(Loan.id == loan_id))
    if equipment_id is None:
        raise NotFound("Заявка не найдена")
    item = _lock_equipment(session, equipment_id)
    loan = _lock_loan(session, loan_id)

    if loan.status != LoanStatus.REQUESTED:
        raise Conflict("Заявка уже обработана")
    if not item.is_active:
        raise Conflict("Эта вещь убрана из каталога")
    if _is_issued(session, equipment_id):
        raise Conflict("Вещь уже выдана другому")

    _decide(loan, LoanStatus.ISSUED, coordinator_id)
    _flush(session, "Вещь уже выдана другому")
    session.refresh(loan)
    return loan


def reject_request(session: Session, loan_id: int, coordinator_id: int) -> Loan:
    _require_coordinator(session, coordinator_id)
    loan = _lock_loan(session, loan_id)
    if loan.status != LoanStatus.REQUESTED:
        raise Conflict("Заявка уже обработана")
    _decide(loan, LoanStatus.REJECTED, coordinator_id)
    session.flush()
    session.refresh(loan)
    return loan


def approve_return(session: Session, loan_id: int, coordinator_id: int) -> Loan:
    _require_coordinator(session, coordinator_id)
    loan = _lock_loan(session, loan_id)
    if loan.status != LoanStatus.ISSUED:
        raise Conflict("Эту вещь сейчас нельзя вернуть: она не выдана по этой заявке")
    loan.status = LoanStatus.RETURNED
    loan.returned_at = func.clock_timestamp()
    loan.returned_by_id = coordinator_id
    session.flush()
    session.refresh(loan)
    return loan


def loan_history(session: Session, actor_id: int, user_id: int) -> list[Loan]:
    """Студент видит только своё, координатор любого."""
    if actor_id != user_id:
        _require_coordinator(session, actor_id)
    query = (
        select(Loan)
        .where(Loan.user_id == user_id)
        .options(joinedload(Loan.equipment))
        .order_by(Loan.requested_at.desc(), Loan.id.desc())
    )
    return list(session.scalars(query))


def loans_by_status(
    session: Session, coordinator_id: int, status: LoanStatus
) -> list[Loan]:
    """Для панели координатора: новые заявки (REQUESTED) и выданные (ISSUED)."""
    _require_coordinator(session, coordinator_id)
    query = (
        select(Loan)
        .where(Loan.status == status)
        .options(joinedload(Loan.equipment), joinedload(Loan.user))
        .order_by(Loan.requested_at, Loan.id)
    )
    return list(session.scalars(query))
