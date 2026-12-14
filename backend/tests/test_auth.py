from tests.conftest import PASSWORD


def register(client, username="alice", email="alice@example.com", password=PASSWORD):
    return client.post("/auth/register", json={"email": email, "username": username, "password": password})


def test_register_success(client):
    response = register(client)
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice@example.com"
    assert body["role"] == "student"
    assert "password" not in body and "password_hash" not in body


def test_register_duplicate_email_rejected(client):
    register(client)
    response = register(client, username="alice2", email="ALICE@example.com")
    assert response.status_code == 409


def test_register_short_password_rejected(client):
    assert register(client, password="short").status_code == 422


def test_login_success(client):
    register(client)
    response = client.post("/auth/token", data={"username": "alice@example.com", "password": PASSWORD})
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = client.get("/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["username"] == "alice"


def test_login_wrong_password_rejected(client):
    register(client)
    response = client.post("/auth/token", data={"username": "alice@example.com", "password": "wrong-password"})
    assert response.status_code == 401


def test_protected_request_without_token_rejected(client):
    assert client.get("/users/me").status_code == 401


def test_protected_request_with_invalid_token_rejected(client):
    response = client.get("/users/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401


def test_make_user_fixture_gives_coordinator(client, make_user):
    headers = make_user("coord", role="coordinator")
    assert client.get("/users/me", headers=headers).json()["role"] == "coordinator"
