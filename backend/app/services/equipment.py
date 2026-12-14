"""Equipment catalogue. Write operations are coordinator-only; that check lives in the router dependency."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Equipment
from app.schemas.equipment import EquipmentCreate, EquipmentUpdate


def list_equipment(db: Session, category: str | None, q: str | None, available: bool | None) -> list[Equipment]:
    query = select(Equipment).order_by(Equipment.name, Equipment.id)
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
    _commit(db, "Serial number already exists")
    db.refresh(equipment)
    return equipment


def update_equipment(db: Session, equipment_id: int, data: EquipmentUpdate) -> Equipment:
    equipment = get_equipment(db, equipment_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(equipment, field, value)
    _commit(db, "Serial number already exists")
    db.refresh(equipment)
    return equipment


def delete_equipment(db: Session, equipment_id: int) -> None:
    db.delete(get_equipment(db, equipment_id))
    _commit(db, "Equipment with loan history cannot be deleted")
