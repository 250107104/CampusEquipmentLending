import pytest


@pytest.fixture
def coordinator(make_user):
    return make_user("coord", role="coordinator")


@pytest.fixture
def alice(make_user):
    return make_user("alice")


@pytest.fixture
def bob(make_user):
    return make_user("bob")


@pytest.fixture
def camera_id(client, coordinator):
    body = {"name": "Canon EOS R50", "category": "Camera", "inventory_code": "CAM-001"}
    return client.post("/equipment", json=body, headers=coordinator).json()["id"]


def request(client, headers, equipment_id):
    return client.post("/loans", json={"equipment_id": equipment_id}, headers=headers)


def action(client, headers, loan_id, name):
    return client.post(f"/loans/{loan_id}/{name}", headers=headers)


def available(client, headers, equipment_id):
    return client.get(f"/equipment/{equipment_id}", headers=headers).json()["available"]


def test_full_lending_flow(client, coordinator, alice, camera_id):
    response = request(client, alice, camera_id)
    assert response.status_code == 201 and response.json()["status"] == "requested"
    loan_id = response.json()["id"]

    issued = action(client, coordinator, loan_id, "issue")
    assert issued.status_code == 200 and issued.json()["decided_at"] is not None
    assert available(client, alice, camera_id) is False

    returned = action(client, coordinator, loan_id, "return")
    assert returned.status_code == 200 and returned.json()["status"] == "returned"
    assert available(client, alice, camera_id) is True

    assert request(client, alice, camera_id).status_code == 201  # can be borrowed again
    assert [loan["status"] for loan in client.get("/loans/me", headers=alice).json()] == ["requested", "returned"]


def test_duplicate_pending_request_rejected(client, alice, camera_id):
    request(client, alice, camera_id)
    assert request(client, alice, camera_id).status_code == 409


def test_unit_cannot_be_issued_twice(client, coordinator, alice, bob, camera_id):
    first = request(client, alice, camera_id).json()["id"]
    second = request(client, bob, camera_id).json()["id"]
    assert action(client, coordinator, first, "issue").status_code == 200
    assert action(client, coordinator, second, "issue").status_code == 409  # caught by the partial unique index


def test_cannot_request_unit_on_loan(client, coordinator, alice, bob, camera_id):
    action(client, coordinator, request(client, alice, camera_id).json()["id"], "issue")
    assert request(client, bob, camera_id).status_code == 409


def test_student_cannot_issue_or_return(client, alice, camera_id):
    loan_id = request(client, alice, camera_id).json()["id"]
    assert action(client, alice, loan_id, "issue").status_code == 403
    assert action(client, alice, loan_id, "return").status_code == 403
    assert client.get("/loans", headers=alice).status_code == 403


def test_other_student_cannot_cancel(client, alice, bob, camera_id):
    loan_id = request(client, alice, camera_id).json()["id"]
    assert action(client, bob, loan_id, "cancel").status_code == 403
    assert action(client, alice, loan_id, "cancel").status_code == 204
    assert client.get("/loans/me", headers=alice).json() == []


def test_invalid_transitions_rejected(client, coordinator, alice, camera_id):
    loan_id = request(client, alice, camera_id).json()["id"]
    assert action(client, coordinator, loan_id, "return").status_code == 409  # not issued yet
    action(client, coordinator, loan_id, "reject")
    assert action(client, coordinator, loan_id, "issue").status_code == 409  # already rejected
    assert action(client, alice, loan_id, "cancel").status_code == 409


def test_my_loans_only_shows_own(client, alice, bob, camera_id):
    request(client, alice, camera_id)
    assert client.get("/loans/me", headers=bob).json() == []


def test_coordinator_filters_loans_by_status(client, coordinator, alice, bob, camera_id):
    request(client, alice, camera_id)
    action(client, coordinator, request(client, bob, camera_id).json()["id"], "reject")
    assert [l["borrower"]["full_name"] for l in client.get("/loans?status=requested", headers=coordinator).json()] == ["alice"]


def test_equipment_with_history_cannot_be_deleted(client, coordinator, alice, camera_id):
    request(client, alice, camera_id)
    assert client.delete(f"/equipment/{camera_id}", headers=coordinator).status_code == 409


def test_request_missing_equipment(client, alice):
    assert request(client, alice, 999999).status_code == 404


def retire(client, coordinator, equipment_id):
    return client.patch(f"/equipment/{equipment_id}", json={"is_active": False}, headers=coordinator)


def test_retired_unit_is_hidden_and_cannot_be_borrowed(client, coordinator, alice, bob, camera_id):
    loan_id = request(client, alice, camera_id).json()["id"]
    assert retire(client, coordinator, camera_id).status_code == 200
    assert client.get("/equipment", headers=alice).json() == []
    assert available(client, alice, camera_id) is False
    assert request(client, bob, camera_id).status_code == 409
    assert action(client, coordinator, loan_id, "issue").status_code == 409


def test_unit_on_loan_cannot_be_retired(client, coordinator, alice, camera_id):
    action(client, coordinator, request(client, alice, camera_id).json()["id"], "issue")
    assert retire(client, coordinator, camera_id).status_code == 409
