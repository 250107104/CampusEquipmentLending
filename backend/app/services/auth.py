"""Registration and login rules. Routers stay thin; these functions hold the logic."""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import User
from app.schemas.user import UserRegister
from app.security import hash_password, verify_password


def register_user(db: Session, data: UserRegister) -> User:
    email = data.email.lower()
    if db.scalar(select(User).where(func.lower(User.email) == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    # Role is never taken from the request: everyone registers as a student.
    user = User(email=email, full_name=data.full_name, password_hash=hash_password(data.password.get_secret_value()))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two simultaneous registrations; the unique constraint decides
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(func.lower(User.email) == email.lower()))
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user
