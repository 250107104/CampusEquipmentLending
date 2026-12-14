"""Real concurrent requests against PostgreSQL.

The other tests share one rolled-back connection, which cannot race with itself. Here every request gets
its own connection (the app's normal get_db), so the data is committed for real and removed afterwards.
"""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, BrokenBarrierError

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import SessionLocal, engine
from app.main import app
from app.models import Equipment, Loan, User
from app.security import create_access_token
from app.services import loans as loan_service

THREADS = 8  # below the engine's default pool size + overflow (15)


@pytest.fixture
def committed_data():
    """Commit a coordinator, THREADS students and one unit; wipe the tables afterwards."""
    with SessionLocal() as session:
        coordinator = User(email="coord@example.com", full_name="Coord", password_hash="x", role="coordinator")
        students = [User(email=f"s{i}@example.com", full_name=f"Student {i}", password_hash="x") for i in range(THREADS)]
        camera = Equipment(name="Camera", category="Camera", inventory_code="CAM-RACE")
        session.add_all([coordinator, *students, camera])
        session.commit()
        data = {
            "coordinator": {"Authorization": f"Bearer {create_access_token(coordinator.id)}"},
            "students": [{"Authorization": f"Bearer {create_access_token(s.id)}"} for s in students],
            "student_ids": [s.id for s in students],
            "camera_id": camera.id,
        }
    yield data
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE loans, equipment, users RESTART IDENTITY CASCADE"))


def run_at_once(calls):
    """Start every call at the same moment (Barrier) and return the status codes."""
    barrier = Barrier(len(calls))

    def run(call):
        with TestClient(app) as client:
            barrier.wait()
            return call(client).status_code

    with ThreadPoolExecutor(len(calls)) as pool:
        return sorted(pool.map(run, calls))


def test_concurrent_issues_of_one_unit_allow_exactly_one(committed_data):
    camera_id = committed_data["camera_id"]
    with SessionLocal() as session:
        loans = [Loan(equipment_id=camera_id, user_id=sid) for sid in committed_data["student_ids"]]
        session.add_all(loans)
        session.commit()
        loan_ids = [loan.id for loan in loans]

    coordinator = committed_data["coordinator"]
    codes = run_at_once([lambda c, i=i: c.post(f"/loans/{i}/issue", headers=coordinator) for i in loan_ids])

    assert codes == [200] + [409] * (THREADS - 1)
    with SessionLocal() as session:
        issued = session.scalar(text("SELECT count(*) FROM loans WHERE status = 'issued'"))
    assert issued == 1


def test_concurrent_duplicate_requests_allow_exactly_one(committed_data):
    student = committed_data["students"][0]
    body = {"equipment_id": committed_data["camera_id"]}
    codes = run_at_once([lambda c: c.post("/loans", json=body, headers=student)] * THREADS)

    assert codes == [201] + [409] * (THREADS - 1)


def test_concurrent_issue_and_cancel_allow_exactly_one(committed_data, monkeypatch):
    with SessionLocal() as session:
        loan = Loan(equipment_id=committed_data["camera_id"], user_id=committed_data["student_ids"][0])
        session.add(loan)
        session.commit()
        loan_id = loan.id

    # Hold both requests between reading the status and writing it, so they overlap on every run.
    both_read = Barrier(2)
    check_status = loan_service._require_status

    def check_then_wait(*args):
        check_status(*args)
        try:
            both_read.wait(timeout=1)
        except BrokenBarrierError:  # the other request is blocked on the row lock, which is what we want
            pass

    monkeypatch.setattr(loan_service, "_require_status", check_then_wait)
    codes = run_at_once([
        lambda c: c.post(f"/loans/{loan_id}/issue", headers=committed_data["coordinator"]),
        lambda c: c.post(f"/loans/{loan_id}/cancel", headers=committed_data["students"][0]),
    ])

    assert codes in ([200, 409], [204, 404])  # whichever got the row lock first
