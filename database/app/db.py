"""Подключение к базе.

Использование в бэкенде:

    with SessionLocal.begin() as session:   # commit / rollback автоматически
        services.approve_issue(session, loan_id, coordinator_id)
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import get_database_url

engine = create_engine(get_database_url(), pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)
