# Campus Equipment Lending

CSS 225 Web Programming Fundamentals, final project, topic 3.

Students browse an equipment catalogue and request to borrow units. A coordinator manages the catalogue, approves issues and records returns. Each equipment record is one physical unit with at most one active loan.

**Stack:** HTML, CSS and vanilla JS (Fetch, async/await) · FastAPI · Pydantic v2 · SQLAlchemy 2.x · Alembic · PostgreSQL · Argon2 (pwdlib) · JWT (PyJWT) · pytest.
**Planned hosting:** frontend on Vercel (static), backend on Render, database on Neon.

## Status

Boilerplate only. Working now: register, log in, `GET /users/me`, the coordinator role, the `users` migration, 8 backend tests, and the frontend login, register and logout pages.
Still to build: the `equipment` and `loans` models, routers, services and tests, plus the catalogue and loan pages. See [docs/erd.md](docs/erd.md).

## Project structure

```
backend/
  app/
    main.py          FastAPI app, CORS, router registration
    config.py        settings from environment / .env
    db.py            engine, Base, get_db / SessionDep
    security.py      Argon2 hashing, JWT create/decode
    dependencies.py  get_current_user, CurrentUser, Coordinator
    models/          SQLAlchemy tables (one file per table)
    schemas/         Pydantic request/response models
    routers/         HTTP endpoints only
    services/        business rules (registration, lending workflow…)
    cli.py           admin commands (make-coordinator)
  alembic/           migrations
  tests/             pytest (uses a separate PostgreSQL database)
frontend/
  index.html login.html register.html
  css/style.css
  js/config.js       API base URL
  js/api.js          apiFetch, buildApiError, token and logout helpers
docs/erd.md
```

## Setup (local)

You need Python 3.12 or newer and PostgreSQL.

1. Create two databases, one for the app and one for tests:
   ```sql
   CREATE DATABASE lending;
   CREATE DATABASE lending_test;
   ```
2. Set up the backend:
   ```bash
   cd backend
   python -m venv .venv
   .venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   copy .env.example .env          # macOS/Linux: cp .env.example .env, then fill it in
   alembic upgrade head
   uvicorn app.main:app --reload   # http://127.0.0.1:8000/docs
   ```
3. Start the frontend, in a second terminal:
   ```bash
   cd frontend
   python -m http.server 5500      # open http://127.0.0.1:5500
   ```
   VS Code Live Server on port 5500 also works. Whatever origin you use must be listed in `CORS_ORIGINS`.
4. Make a coordinator: register in the UI, then run:
   ```bash
   python -m app.cli make-coordinator you@example.com
   ```
   Roles are never accepted from the browser.

## Tests

```bash
cd backend
pytest
```
The tests rebuild the schema in `TEST_DATABASE_URL` from the migrations: they downgrade to base, then upgrade to head. Each test runs in a transaction that is rolled back afterwards. Never point `TEST_DATABASE_URL` at real data.

Required tests still to add: creating the main resource, and rejecting another user's change to it. Use the `make_user` fixture:
```python
def test_student_cannot_create_equipment(client, make_user):
    headers = make_user("bob")              # role="coordinator" for a coordinator
    assert client.post("/equipment", json={...}, headers=headers).status_code == 403
```

## Migrations

```bash
alembic revision --autogenerate -m "add equipment"   # after editing models; import new models in app/models/__init__.py
# read the generated file in alembic/versions/ before applying it
alembic upgrade head
```

## API (so far)

| Method | Path | Auth | Result |
|---|---|---|---|
| POST | /auth/register | – | 201 UserPublic · 409 duplicate · 422 invalid |
| POST | /auth/token | – | 200 `{access_token, token_type}` (form data: `username`=email, `password`) · 401 |
| GET | /users/me | Bearer | 200 UserPublic · 401 |
| GET | /health | – | 200 |

## Deployment (to be decided)

- **Neon:** create a project and copy its connection string into `DATABASE_URL`, using the `postgresql+psycopg://` scheme with `?sslmode=require`.
- **Render (backend):** root directory `backend`. Build command `pip install -r requirements.txt`. Start command `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `DATABASE_URL`, `JWT_SECRET` and `CORS_ORIGINS` (your Vercel URL) as environment variables.
- **Vercel (frontend):** root directory `frontend`, no build step. Set `DEPLOYED_API` in `frontend/js/config.js` to the Render URL.

## Team and contributions

| Member | Primary responsibility | Main contributions |
|---|---|---|
| Student 1 | Models, migrations, ERD, DB tests | |
| Student 2 | Backend CRUD, business rules, API tests | |
| Student 3 | Frontend pages, styling, accessibility | |
| Student 4 | Frontend–API integration, UI states, README | |

## AI-use statement

The initial boilerplate was generated with Claude Code (Anthropic) and reviewed by the team. TODO: list any further significant AI assistance and how it was verified.
