"""Тесты идут в отдельной базе TEST_DATABASE_URL. Она очищается!"""
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import get_database_url
from app.models import Equipment, User, UserRole

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def engine():
    url = get_database_url("TEST_DATABASE_URL")
    if url.rsplit("/", 1)[-1].split("?")[0].endswith("_test") is False:
        raise RuntimeError("Имя тестовой базы должно заканчиваться на _test")
    config = Config(str(ROOT / "alembic.ini"))
    config.attributes["url"] = url
    # Заодно проверяем миграции в обе стороны
    command.upgrade(config, "head")
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    engine = create_engine(url)
    yield engine
    engine.dispose()


@pytest.fixture
def Session(engine):
    with engine.begin() as connection:
        connection.execute(
            text("TRUNCATE loans, equipment, users RESTART IDENTITY CASCADE")
        )
    return sessionmaker(engine, expire_on_commit=False)


@pytest.fixture
def data(Session):
    """id тестовых записей."""
    with Session.begin() as session:
        coordinator = User(full_name="C", email="c@t.kz", password_hash="!",
                           role=UserRole.COORDINATOR)
        first = User(full_name="S1", email="s1@t.kz", password_hash="!")
        second = User(full_name="S2", email="s2@t.kz", password_hash="!")
        camera = Equipment(inventory_code="CAM-1", name="Canon", category="Камеры")
        session.add_all([coordinator, first, second, camera])
        session.flush()
        return {
            "coordinator": coordinator.id,
            "s1": first.id,
            "s2": second.id,
            "camera": camera.id,
        }
