from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.equipment import EquipmentSummary

LoanStatus = Literal["requested", "issued", "returned", "rejected"]


class LoanCreate(BaseModel):
    equipment_id: int


class BorrowerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str


class LoanPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: LoanStatus
    requested_at: datetime
    decided_at: datetime | None
    returned_at: datetime | None
    equipment: EquipmentSummary
    borrower: BorrowerSummary
