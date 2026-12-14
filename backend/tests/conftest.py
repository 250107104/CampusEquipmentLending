"""Tests run against TEST_DATABASE_URL, a separate PostgreSQL database that they wipe."""

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config

from app.config import settings

# Switch to the test database before app.db creates its engine.
if not settings.test_database_url:
    raise RuntimeError("Set TEST_DATABASE_URL in backend/.env (see .env.example)")
if settings.test_database_url == settings.database_url:
    raise RuntimeError("TEST_DATABASE_URL must differ from DATABASE_URL: the tests wipe it")
settings.database_url = settings.test_database_url

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.db import engine, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.security import create_access_token, hash_password  # noqa: E402

PASSWORD = "password123"


@pytest.fixture(scope="session", autouse=True)
def migrated_database():
    """Rebuild the schema from the migrations, which also checks downgrade and upgrade both work."""
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    command.downgrade(config, "base")
    command.upgrade(config, "head")


@pytest.fixture
def db():
    """Each test runs inside a transaction that is rolled back, so tests never see each other's rows."""
    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        app.dependency_overrides[get_db] = lambda: session
        yield session
        app.dependency_overrides.clear()
        session.close()
        transaction.rollback()


@pytest.fixture
def client(db):
    return TestClient(app)


@pytest.fixture
def make_user(db):
    """make_user("alice", role="coordinator") inserts a user and returns auth headers for it."""
    password_hash = hash_password(PASSWORD)

    def make(username: str, role: str = "student") -> dict[str, str]:
        user = User(full_name=username, email=f"{username}@example.com", password_hash=password_hash, role=role)
        db.add(user)
        db.flush()
        return {"Authorization": f"Bearer {create_access_token(user.id)}"}

    return make
