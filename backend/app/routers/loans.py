from fastapi import APIRouter, status

from app.db import SessionDep
from app.dependencies import Coordinator, CurrentUser
from app.schemas.loan import LoanCreate, LoanPublic, LoanStatus
from app.services import loans as service

router = APIRouter(prefix="/loans", tags=["loans"])


@router.post("", response_model=LoanPublic, status_code=status.HTTP_201_CREATED)
def request_loan(data: LoanCreate, db: SessionDep, user: CurrentUser):
    return service.request_loan(db, user, data.equipment_id)


@router.get("/me", response_model=list[LoanPublic])
def my_loans(db: SessionDep, user: CurrentUser):
    return service.list_my_loans(db, user)


@router.get("", response_model=list[LoanPublic])
def all_loans(db: SessionDep, _: Coordinator, status: LoanStatus | None = None):
    return service.list_loans(db, status)


@router.post("/{loan_id}/issue", response_model=LoanPublic)
def issue(loan_id: int, db: SessionDep, coordinator: Coordinator):
    return service.issue_loan(db, coordinator, loan_id)


@router.post("/{loan_id}/reject", response_model=LoanPublic)
def reject(loan_id: int, db: SessionDep, coordinator: Coordinator):
    return service.reject_loan(db, coordinator, loan_id)


@router.post("/{loan_id}/return", response_model=LoanPublic)
def return_loan(loan_id: int, db: SessionDep, coordinator: Coordinator):
    return service.return_loan(db, coordinator, loan_id)


@router.post("/{loan_id}/cancel", status_code=status.HTTP_204_NO_CONTENT)
def cancel(loan_id: int, db: SessionDep, user: CurrentUser):
    service.cancel_loan(db, user, loan_id)
