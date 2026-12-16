# Campus Equipment Lending

CSS 225 Web Programming Fundamentals, final project, topic 3.

Students browse an equipment catalogue and request to borrow units. A coordinator manages the catalogue, approves issues and records returns. Each equipment record is one physical unit with at most one active loan.

**Stack:** HTML, CSS and vanilla JS (Fetch, async/await) · FastAPI · Pydantic v2 · SQLAlchemy 2.x · Alembic · PostgreSQL · Argon2 (pwdlib) · JWT (PyJWT) · pytest.
**Planned hosting:** frontend on Vercel (static), backend on Render, database on Neon.

## Status

Backend and the final frontend (`front2/`) are integrated with PostgreSQL. Registration, login/logout, equipment CRUD, borrowing, issue and return, personal loan history and role-based access were checked manually. All 35 backend tests passed on a separate PostgreSQL database (14 December 2026). Public deployment is not yet verified. Data model: [docs/erd.md](docs/erd.md).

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
front2/              Final integrated frontend (serve this directory)
  index.html register.html catalogue.html equipment.html
  my-loans.html requests.html manage.html equipment-form.html profile.html
  css/style.css
  js/api.js          Fetch API client, API base URL, authentication
  js/common.js       Shared UI helpers and access guards
  js/pages/         Page-specific logic
docs/erd.md
```

## Setup (local)

Use Python 3.13 and PostgreSQL (local or Neon). The final frontend requires no build step.

1. Create two databases, one for the app and one for tests, if they do not already exist. For the shared Neon instance, use the database names and connection strings supplied securely by the team:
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
   # Set DATABASE_URL and a separate TEST_DATABASE_URL; generate JWT_SECRET
   # with: python -c "import secrets; print(secrets.token_urlsafe(48))"
   # Never commit .env. Coordinate shared database migrations with the team.
   alembic upgrade head
   uvicorn app.main:app --reload   # http://127.0.0.1:8000/docs
   ```
3. Start the frontend, in a second terminal:
   ```bash
   cd front2
   python3 -m http.server 5500      # open http://127.0.0.1:5500
   ```
   VS Code Live Server on port 5500 also works. Whatever origin you use must be listed in `CORS_ORIGINS`.
4. Make a coordinator: register in the UI, then run:
   ```bash
   # From backend/, with its virtual environment active; authorized admins only.
   python -m app.cli make-coordinator you@example.com
   ```
   Roles are never accepted from the browser.

## Tests

```bash
cd backend
python -m pytest -v
```
Recorded result: **35 passed in 244.73s** (14 December 2026).

The tests rebuild the schema in `TEST_DATABASE_URL` from the migrations: they downgrade to base, then upgrade to head. Each test runs in a transaction that is rolled back afterwards. Never point `TEST_DATABASE_URL` at real data.

Use the `make_user` fixture to get auth headers for a test user:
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

## API

All endpoints except register, token and health need `Authorization: Bearer <token>`. Errors are JSON `{"detail": "..."}`. For a 422, `detail` is a list of field errors.

**Auth**

| Method | Path | Who | Result |
|---|---|---|---|
| POST | /auth/register `{email, full_name, password}` | anyone | 201 User · 409 email taken · 422 |
| POST | /auth/token | anyone | 200 `{access_token, token_type}` (form data: `username`=email, `password`) · 401 |
| GET | /users/me | logged in | 200 User `{id, email, full_name, role}` |
| GET | /health | anyone | 200 |

**Equipment**: one record is one physical unit.

| Method | Path | Who | Result |
|---|---|---|---|
| GET | /equipment?category=&q=&available= | logged in | 200 Equipment[] (`q` searches the name) |
| GET | /equipment/{id} | logged in | 200 Equipment · 404 |
| POST | /equipment | coordinator | 201 Equipment · 409 inventory code exists · 422 |
| PATCH | /equipment/{id} | coordinator | 200 Equipment (send only the fields that change) · 409 · 422 |
| DELETE | /equipment/{id} | coordinator | 204 · 409 if it has loan history (retire it with `PATCH {"is_active": false}`) |

Equipment: `{id, name, category, inventory_code, description, image_url, is_active, available, created_at}`. The list shows only active units.

**Loans**

```
requested --issue--> issued --return--> returned
requested --reject--> rejected
requested --cancel--> (deleted)   (borrower only)
```

| Method | Path | Who | Result |
|---|---|---|---|
| POST | /loans `{equipment_id}` | logged in | 201 Loan · 404 · 409 unit not available or you already requested it |
| GET | /loans/me | logged in | 200 Loan[] (own history, newest first) |
| GET | /loans?status= | coordinator | 200 Loan[] |
| POST | /loans/{id}/issue | coordinator | 200 Loan · 409 wrong status or unit already on loan |
| POST | /loans/{id}/reject | coordinator | 200 Loan · 409 |
| POST | /loans/{id}/return | coordinator | 200 Loan · 409 |
| POST | /loans/{id}/cancel | the borrower | 204 · 403 not yours · 409 |

Loan: `{id, status, requested_at, decided_at, returned_at, equipment: {id, name, inventory_code}, borrower: {id, full_name}}`

Any other user gets 403 on a coordinator endpoint. A missing or expired token gets 401.

## Deployment

**Database: Neon**
- Copy the connection string. Plain `postgresql://...` works: the backend switches it to the psycopg driver itself.
- Keep `?sslmode=require`.
- Use a separate database or branch for `TEST_DATABASE_URL`, never the shared one.

**Backend: Render web service**

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/health` |
| Python | 3.13, from `.python-version` in the repo root |

Environment variables:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the Neon connection string |
| `JWT_SECRET` | at least 32 random characters; the app refuses to start otherwise |
| `CORS_ORIGINS` | the exact Vercel URL, e.g. `https://your-app.vercel.app` |

Migrations run on every start, so a merged migration reaches Neon with the next deploy. The free tier sleeps when idle; the first request after that takes about a minute.

**Frontend: Vercel**
- Root directory `front2`, no build step.
- Replace the local `BASE` URL in `front2/js/api.js` with the HTTPS Render backend URL before deployment. Configure the exact Vercel origin in the backend `CORS_ORIGINS`.
- Verify registration, login and the lending workflow again after deployment.

## Team and contributions

| Member | Primary responsibility | Main contributions |
|---|---|---|
| Student 1 | Models, migrations, ERD, DB tests | PostgreSQL schema (users, equipment, loans) with SQLAlchemy 2.x models and relationships; Alembic migrations; ERD; demo data for 47 equipment units; 14 database-layer tests |
| Student 2 | Backend CRUD, business rules, API tests | FastAPI auth, equipment and loan endpoints; Pydantic validation; role and ownership checks; lending workflow with row locking against concurrent actions; API adapted to the shared database schema; API and concurrency tests (35 backend tests) |
| Student 3 | Frontend pages, styling, accessibility |9 HTML/CSS/JS pages (catalogue, loans, profile, coordinator requests and inventory, equipment form); blue design system with dark/light theme; form validation; responsive mobile layout; accessibility (labels, ARIA, keyboard navigation) |
| Student 4 | Frontend–API integration, UI states, README | Fetch API, JWT login/registration, real catalogue and loan workflow, manual integration checks, separate test database and test run, documentation |

## AI-use statement

The initial boilerplate was generated with Claude Code (Anthropic) and reviewed by the team. Claude Code also assisted Student 2 with the backend endpoints, business rules, schema adaptation and tests; this was checked with the automated test suite. ChatGPT assisted Student 4 with API integration code, troubleshooting, test setup and documentation. The integration was checked manually in the browser against FastAPI and PostgreSQL; the backend suite reported 35 passing tests. Other team members should document their own contributions and any additional AI assistance before submission.
