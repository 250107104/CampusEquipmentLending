from fastapi import APIRouter, status

from app.db import SessionDep
from app.dependencies import Coordinator, CurrentUser
from app.schemas.equipment import EquipmentCreate, EquipmentPublic, EquipmentUpdate
from app.services import equipment as service

router = APIRouter(prefix="/equipment", tags=["equipment"])


@router.get("", response_model=list[EquipmentPublic])
def list_equipment(
    db: SessionDep, _: CurrentUser, category: str | None = None, q: str | None = None, available: bool | None = None
):
    return service.list_equipment(db, category, q, available)


@router.get("/{equipment_id}", response_model=EquipmentPublic)
def get_equipment(equipment_id: int, db: SessionDep, _: CurrentUser):
    return service.get_equipment(db, equipment_id)


@router.post("", response_model=EquipmentPublic, status_code=status.HTTP_201_CREATED)
def create_equipment(data: EquipmentCreate, db: SessionDep, _: Coordinator):
    return service.create_equipment(db, data)


@router.patch("/{equipment_id}", response_model=EquipmentPublic)
def update_equipment(equipment_id: int, data: EquipmentUpdate, db: SessionDep, _: Coordinator):
    return service.update_equipment(db, equipment_id, data)


@router.delete("/{equipment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_equipment(equipment_id: int, db: SessionDep, _: Coordinator):
    service.delete_equipment(db, equipment_id)
