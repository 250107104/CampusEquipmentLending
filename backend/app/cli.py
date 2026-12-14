"""Admin commands that must not be exposed over HTTP.

    python -m app.cli make-coordinator someone@example.com
"""

import sys

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import User


def make_coordinator(email: str) -> None:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(func.lower(User.email) == email.lower()))
        if user is None:
            sys.exit(f"No user with email {email}. Register first.")
        user.role = "coordinator"
        db.commit()
        print(f"{user.email} is now a coordinator.")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] != "make-coordinator":
        sys.exit(__doc__)
    make_coordinator(sys.argv[2])
