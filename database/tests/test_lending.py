from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy.exc import IntegrityError

from app import services
from app.models import Loan, LoanStatus


def request(Session, data, student="s1"):
    with Session.begin() as s:
        return services.request_loan(s, data[student], data["camera"]).id


def issue(Session, data, loan_id):
    with Session.begin() as s:
        return services.approve_issue(s, loan_id, data["coordinator"])


def give_back(Session, data, loan_id):
    with Session.begin() as s:
        return services.approve_return(s, loan_id, data["coordinator"])


def is_available(Session):
    with Session() as s:
        return services.list_catalogue(s)[0].available


def test_full_cycle(Session, data):
    loan_id = request(Session, data)
    assert is_available(Session)  # заявка ещё не занимает вещь

    loan = issue(Session, data, loan_id)
    assert loan.status == LoanStatus.ISSUED and loan.decided_at
    assert not is_available(Session)

    loan = give_back(Session, data, loan_id)
    assert loan.status == LoanStatus.RETURNED and loan.returned_at
    assert is_available(Session)

    issue(Session, data, request(Session, data, "s2"))  # можно выдать снова


def test_issued_item_cannot_be_taken(Session, data):
    first = request(Session, data, "s1")
    second = request(Session, data, "s2")
    issue(Session, data, first)
    with pytest.raises(services.Conflict):
        issue(Session, data, second)
    with pytest.raises(services.Conflict):
        request(Session, data, "s2")


def test_no_duplicate_request(Session, data):
    request(Session, data)
    with pytest.raises(services.Conflict):
        request(Session, data)


def test_cannot_repeat_actions(Session, data):
    loan_id = request(Session, data)
    with pytest.raises(services.Conflict):
        give_back(Session, data, loan_id)
    issue(Session, data, loan_id)
    with pytest.raises(services.Conflict):
        issue(Session, data, loan_id)
    give_back(Session, data, loan_id)
    with pytest.raises(services.Conflict):
        give_back(Session, data, loan_id)


def test_reject(Session, data):
    loan_id = request(Session, data)
    with Session.begin() as s:
        services.reject_request(s, loan_id, data["coordinator"])
    with pytest.raises(services.Conflict):
        issue(Session, data, loan_id)
    request(Session, data)  # после отказа можно подать снова


@pytest.mark.parametrize("action", ["approve_issue", "approve_return", "reject_request"])
def test_student_cannot_approve(Session, data, action):
    loan_id = request(Session, data)
    with pytest.raises(services.Forbidden), Session.begin() as s:
        getattr(services, action)(s, loan_id, data["s1"])


def test_student_cannot_manage_equipment(Session, data):
    with pytest.raises(services.Forbidden), Session.begin() as s:
        services.create_equipment(
            s, data["s1"], inventory_code="X", name="X", category="X"
        )


def test_history_is_private(Session, data):
    request(Session, data)
    with Session() as s:
        assert len(services.loan_history(s, data["s1"], data["s1"])) == 1
        assert len(services.loan_history(s, data["coordinator"], data["s1"])) == 1
        assert services.loan_history(s, data["s2"], data["s2"]) == []
        with pytest.raises(services.Forbidden):
            services.loan_history(s, data["s2"], data["s1"])


def test_database_itself_blocks_two_active_loans(Session, data):
    issue(Session, data, request(Session, data))
    with pytest.raises(IntegrityError), Session.begin() as s:
        s.add(Loan(
            user_id=data["s2"], equipment_id=data["camera"],
            status=LoanStatus.ISSUED, decided_by_id=data["coordinator"],
            decided_at=services.func.now(),
        ))


def test_parallel_approvals(Session, data):
    ids = [request(Session, data, "s1"), request(Session, data, "s2")]

    def attempt(loan_id):
        try:
            issue(Session, data, loan_id)
            return "ok"
        except services.Conflict:
            return "conflict"

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(attempt, ids)) == ["conflict", "ok"]


def test_delete_equipment(Session, data):
    loan_id = request(Session, data)
    issue(Session, data, loan_id)
    with pytest.raises(services.Conflict), Session.begin() as s:
        services.delete_equipment(s, data["coordinator"], data["camera"])
    give_back(Session, data, loan_id)
    pending = request(Session, data, "s2")

    with Session.begin() as s:
        services.delete_equipment(s, data["coordinator"], data["camera"])
    with Session() as s:
        assert services.list_catalogue(s) == []
        assert s.get(Loan, loan_id).status == LoanStatus.RETURNED  # история цела
        assert s.get(Loan, pending).status == LoanStatus.REJECTED


def test_crud_and_search(Session, data):
    coordinator = data["coordinator"]
    with Session.begin() as s:
        item = services.create_equipment(
            s, coordinator, inventory_code="P-1", name="Epson", category="Проекторы"
        )
        services.update_equipment(s, coordinator, item.id, name="Epson X")
    with Session() as s:
        assert [i.equipment.name for i in services.list_catalogue(s, search="eps")] == ["Epson X"]
    with pytest.raises(services.Conflict), Session.begin() as s:
        services.create_equipment(
            s, coordinator, inventory_code="P-1", name="Y", category="Y"
        )
    with Session.begin() as s:
        services.delete_equipment(s, coordinator, item.id)
    with Session() as s:
        assert len(services.list_catalogue(s, include_inactive=True)) == 1
