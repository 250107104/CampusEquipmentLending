"""Equipment catalogue. Write operations are coordinator-only; that check lives in the router dependency."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Equipment, Loan
from app.schemas.equipment import EquipmentCreate, EquipmentUpdate


def list_equipment(db: Session, category: str | None, q: str | None, available: bool | None) -> list[Equipment]:
    query = select(Equipment).where(Equipment.is_active).order_by(Equipment.name, Equipment.id)
    if category:
        query = query.where(Equipment.category == category)
    if q:
        query = query.where(Equipment.name.icontains(q, autoescape=True))
    if available is not None:
        query = query.where(Equipment.available == available)
    return list(db.scalars(query))


def get_equipment(db: Session, equipment_id: int) -> Equipment:
    equipment = db.get(Equipment, equipment_id)
    if equipment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment not found")
    return equipment


def _commit(db: Session, conflict_message: str) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, conflict_message)


def create_equipment(db: Session, data: EquipmentCreate) -> Equipment:
    equipment = Equipment(**data.model_dump())
    db.add(equipment)
    _commit(db, "Inventory code already exists")
    db.refresh(equipment)
    return equipment


def update_equipment(db: Session, equipment_id: int, data: EquipmentUpdate) -> Equipment:
    # Locked so that a unit cannot be retired while it is being issued (see loans.issue_loan).
    equipment = db.get(Equipment, equipment_id, with_for_update=True)
    if equipment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment not found")
    if data.is_active is False and db.scalar(
        select(Loan.id).where(Loan.equipment_id == equipment_id, Loan.status == "issued")
    ):
        raise HTTPException(status.HTTP_409_CONFLICT, "This unit is on loan; record the return first")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(equipment, field, value)
    _commit(db, "Inventory code already exists")
    db.refresh(equipment)
    return equipment


def delete_equipment(db: Session, equipment_id: int) -> None:
    db.delete(get_equipment(db, equipment_id))
    _commit(db, "Equipment with loan history cannot be deleted")
