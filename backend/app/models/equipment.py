from datetime import datetime

from sqlalchemy import DateTime, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Equipment(Base):
    """One row = one physical unit. Availability is derived from loans (see models/loan.py)."""

    __tablename__ = "equipment"

    id: Mapped[int] = mapped_column(primary_key=True)
    inventory_code: Mapped[str] = mapped_column(String(50), unique=True)
    name: Mapped[str] = mapped_column(String(150))
    category: Mapped[str] = mapped_column(String(80), index=True)
    description: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(500))  # path served by the frontend
    is_active: Mapped[bool] = mapped_column(default=True, server_default=text("true"))  # False = retired
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
