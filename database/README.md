# Campus Equipment Lending: Database Layer

The database part of the project: equipment catalogue, borrowing requests, issue approval, returns and personal loan history.

**Stack:** Python 3.10+, PostgreSQL, SQLAlchemy 2.x, Alembic.

## Schema

```
users 1 ──< loans >── 1 equipment
```

| Table | Columns |
|---|---|
| `users` | id, full_name, email, password_hash, role, created_at |
| `equipment` | id, inventory_code, name, category, description, image_url, is_active, created_at |
| `loans` | id, user_id, equipment_id, status, requested_at, decided_at, decided_by_id, returned_at, returned_by_id |

- **Roles:** `student`, `coordinator`
- **Loan statuses:** `requested → issued → returned`, or `requested → rejected`

## Business rules

- Each `equipment` row is one physical unit with its own inventory code.
- A unit has at most one active (`issued`) loan. A partial unique index enforces this in the database.
- Several students can request the same unit, but it can be issued to only one of them.
- Only the coordinator can approve an issue or a return.
- Students see only their own loan history.
- Equipment with loan history is hidden (`is_active = false`) instead of deleted.

Out of scope: deposits, fines, QR scanning, reminders and maintenance schedules.

## Project structure

```
app/
  config.py      reads settings from .env
  db.py          engine and session
  models.py      SQLAlchemy models
  services.py    all database operations and permission checks
  seed.py        initial data
alembic/         migrations
tests/           availability and permission tests
IMAGES.md        image file names for the frontend
```

## Setup (macOS)

All commands run from this folder. PostgreSQL must be running.

Create the local user and databases (once):

```bash
psql -h localhost -d postgres -c "CREATE ROLE lending LOGIN PASSWORD 'lending'" -c "CREATE DATABASE lending OWNER lending" -c "CREATE DATABASE lending_test OWNER lending"
```

Install and run:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
```

The seed adds 47 equipment units (18 models, 8 categories), one coordinator and one student. Running it again does not create duplicates.

Seed users have no password yet (`password_hash = "!"`), so they cannot log in until authentication is added.

## Shared database (Neon)

In `.env`, set `DATABASE_URL` to the Neon **direct** connection string (connection pooling off) and change the prefix `postgresql://` to `postgresql+psycopg://`:

```
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/neondb?sslmode=require
```

- Never commit `.env`.
- Never run `alembic downgrade` against the shared database: it deletes data.
- Keep `TEST_DATABASE_URL` local.

## Tests

```bash
python -m pytest -q
```

Tests **wipe** the database in `TEST_DATABASE_URL`. Its name must end with `_test`.

## For the backend

```python
from app import services
from app.db import SessionLocal

with SessionLocal.begin() as session:   # commits or rolls back automatically
    services.approve_issue(session, loan_id, current_user_id)
```

`current_user_id` must come from the login session, never from the request body.

| Function | Who can call it |
|---|---|
| `list_catalogue` | everyone |
| `create_equipment`, `update_equipment`, `delete_equipment` | coordinator |
| `request_loan` | logged-in user |
| `approve_issue`, `reject_request`, `approve_return` | coordinator |
| `loan_history` | own history: the user; any history: coordinator |
| `loans_by_status` | coordinator |

| Exception | HTTP status |
|---|---|
| `NotFound` | 404 |
| `Forbidden` | 403 |
| `Conflict` | 409 |

## Changing the schema

Edit `app/models.py`, then:

```bash
alembic revision --autogenerate -m "describe the change"
alembic upgrade head
```

Review the generated file before committing. Coordinate with the team so that only one person creates a migration at a time.
