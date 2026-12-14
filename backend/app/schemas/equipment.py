from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

# str_strip_whitespace: "   " becomes "" and then fails min_length, so blank names are rejected.
STRIP = ConfigDict(str_strip_whitespace=True)


class EquipmentCreate(BaseModel):
    model_config = STRIP

    name: str = Field(min_length=1, max_length=150)
    category: str = Field(min_length=1, max_length=80)
    inventory_code: str = Field(min_length=1, max_length=50)
    description: str = Field("", max_length=1000)
    image_url: str | None = Field(None, max_length=500)


class EquipmentUpdate(BaseModel):
    """PATCH: only fields that are sent change. Typed `str` (not `str | None`) so an explicit null is a 422."""

    model_config = STRIP

    name: str = Field(None, min_length=1, max_length=150)
    category: str = Field(None, min_length=1, max_length=80)
    inventory_code: str = Field(None, min_length=1, max_length=50)
    description: str = Field(None, max_length=1000)
    image_url: str | None = Field(None, max_length=500)  # explicit null removes the picture
    is_active: bool = None  # false retires the unit


class EquipmentSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    inventory_code: str


class EquipmentPublic(EquipmentSummary):
    category: str
    description: str | None
    image_url: str | None
    is_active: bool
    available: bool
    created_at: datetime
