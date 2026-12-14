import pytest
from pydantic import ValidationError

from app.config import Settings

SECRET = "x" * 32


def make(**values):
    return Settings(_env_file=None, **values)


def test_plain_postgres_urls_use_psycopg():
    neon = "postgresql://u:p@ep-x.neon.tech/db?sslmode=require"
    settings = make(database_url=neon, test_database_url="postgres://u:p@localhost/t", jwt_secret=SECRET)
    assert settings.database_url == "postgresql+psycopg://u:p@ep-x.neon.tech/db?sslmode=require"
    assert settings.test_database_url == "postgresql+psycopg://u:p@localhost/t"


def test_psycopg_url_unchanged():
    url = "postgresql+psycopg://u:p@localhost/db"
    assert make(database_url=url, jwt_secret=SECRET).database_url == url


def test_placeholder_jwt_secret_rejected():
    with pytest.raises(ValidationError):
        make(database_url="postgresql+psycopg://u:p@localhost/db", jwt_secret="change-me")
