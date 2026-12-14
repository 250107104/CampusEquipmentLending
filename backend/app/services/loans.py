"""Lending workflow:

    requested --issue--> issued --return--> returned
    requested --reject--> rejected
    requested --cancel--> (deleted)   (borrower only; the database has no "cancelled" status)

Every other transition is a 409. Who may call each action is checked in the router (Coordinator dependency)
except cancel, whose ownership check is here because it depends on the loan row.
"""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Equipment, Loan, User
from app.services.equipment import get_equipment


def _get_loan(db: Session, loan_id: int) -> Loan:
    # Row lock until commit, so two actions on one loan cannot both pass the status check.
    loan = db.get(Loan, loan_id, with_for_update=True)
    if loan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Loan not found")
    return loan


def _require_status(loan: Loan, expected: str, action: str) -> None:
    if loan.status != expected:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Cannot {action} a loan that is {loan.status}")


def _commit(db: Session, loan: Loan, conflict_message: str) -> Loan:
    """The partial unique indexes on loans are the final guard against concurrent requests."""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, conflict_message)
    db.refresh(loan)
    return loan


def request_loan(db: Session, user: User, equipment_id: int) -> Loan:
    equipment = get_equipment(db, equipment_id)
    if not equipment.available:
        raise HTTPException(status.HTTP_409_CONFLICT, "This unit is not available")
    loan = Loan(equipment_id=equipment.id, user_id=user.id)
    db.add(loan)
    return _commit(db, loan, "You already have a pending request for this unit")


def list_my_loans(db: Session, user: User) -> list[Loan]:
    return list(db.scalars(select(Loan).where(Loan.user_id == user.id).order_by(Loan.requested_at.desc(), Loan.id.desc())))


def list_loans(db: Session, loan_status: str | None) -> list[Loan]:
    query = select(Loan).order_by(Loan.requested_at.desc(), Loan.id.desc())
    if loan_status:
        query = query.where(Loan.status == loan_status)
    return list(db.scalars(query))


def issue_loan(db: Session, coordinator: User, loan_id: int) -> Loan:
    loan = _get_loan(db, loan_id)
    _require_status(loan, "requested", "issue")
    if not db.get(Equipment, loan.equipment_id, with_for_update=True).is_active:
        raise HTTPException(status.HTTP_409_CONFLICT, "This unit has been retired")
    loan.status, loan.decided_at, loan.decided_by_id = "issued", func.now(), coordinator.id
    return _commit(db, loan, "This unit is already on loan")


def reject_loan(db: Session, coordinator: User, loan_id: int) -> Loan:
    loan = _get_loan(db, loan_id)
    _require_status(loan, "requested", "reject")
    loan.status, loan.decided_at, loan.decided_by_id = "rejected", func.now(), coordinator.id
    return _commit(db, loan, "Loan changed concurrently, try again")


def return_loan(db: Session, coordinator: User, loan_id: int) -> Loan:
    loan = _get_loan(db, loan_id)
    _require_status(loan, "issued", "return")
    loan.status, loan.returned_at, loan.returned_by_id = "returned", func.now(), coordinator.id
    return _commit(db, loan, "Loan changed concurrently, try again")


def cancel_loan(db: Session, user: User, loan_id: int) -> None:
    loan = _get_loan(db, loan_id)
    if loan.user_id != user.id:  # ownership comes from the database row, not from the request
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only cancel your own requests")
    _require_status(loan, "requested", "cancel")
    db.delete(loan)
    db.commit()
