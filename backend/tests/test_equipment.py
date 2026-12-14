import pytest

CAMERA = {"name": "Canon EOS R50", "category": "Camera", "inventory_code": "CAM-001", "description": "Mirrorless camera"}


@pytest.fixture
def coordinator(make_user):
    return make_user("coord", role="coordinator")


@pytest.fixture
def student(make_user):
    return make_user("bob")


def create(client, headers, **overrides):
    return client.post("/equipment", json={**CAMERA, **overrides}, headers=headers)


def test_coordinator_creates_equipment(client, coordinator):
    response = create(client, coordinator)
    assert response.status_code == 201
    body = response.json()
    assert body["inventory_code"] == "CAM-001" and body["available"] is True


def test_student_cannot_create_update_or_delete_equipment(client, coordinator, student):
    equipment_id = create(client, coordinator).json()["id"]
    assert create(client, student, inventory_code="CAM-002").status_code == 403
    assert client.patch(f"/equipment/{equipment_id}", json={"name": "Mine"}, headers=student).status_code == 403
    assert client.delete(f"/equipment/{equipment_id}", headers=student).status_code == 403


def test_catalogue_requires_login(client):
    assert client.get("/equipment").status_code == 401


def test_duplicate_serial_rejected(client, coordinator):
    create(client, coordinator)
    assert create(client, coordinator, name="Another").status_code == 409


def test_blank_name_rejected(client, coordinator):
    assert create(client, coordinator, name="   ").status_code == 422


def test_update_null_name_rejected(client, coordinator):
    equipment_id = create(client, coordinator).json()["id"]
    assert client.patch(f"/equipment/{equipment_id}", json={"name": None}, headers=coordinator).status_code == 422


def test_crud_and_filters(client, coordinator, student):
    camera_id = create(client, coordinator).json()["id"]
    create(client, coordinator, name="Tripod", category="Accessory", inventory_code="TRI-001")

    response = client.patch(f"/equipment/{camera_id}", json={"description": "Kit lens included"}, headers=coordinator)
    assert response.status_code == 200 and response.json()["description"] == "Kit lens included"
    assert response.json()["name"] == CAMERA["name"]  # PATCH leaves unsent fields alone

    names = lambda **params: [e["name"] for e in client.get("/equipment", params=params, headers=student).json()]
    assert names() == ["Canon EOS R50", "Tripod"]
    assert names(category="Accessory") == ["Tripod"]
    assert names(q="canon") == ["Canon EOS R50"]

    assert client.delete(f"/equipment/{camera_id}", headers=coordinator).status_code == 204
    assert client.get(f"/equipment/{camera_id}", headers=student).status_code == 404
