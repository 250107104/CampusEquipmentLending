"""Import every model here so Alembic autogenerate sees all tables on Base.metadata."""

from app.models.user import User

__all__ = ["User"]
