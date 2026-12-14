# Campus Equipment Lending — слой базы данных

Python 3.10+, PostgreSQL 16, SQLAlchemy 2.x, Alembic.

## Запуск на macOS

Нужны Python 3.10+ и запущенный PostgreSQL.

Пользователь и базы создаются один раз (если уже создавали, пропустите):

```bash
psql -h localhost -d postgres -c "CREATE ROLE lending LOGIN PASSWORD 'lending'" -c "CREATE DATABASE lending OWNER lending" -c "CREATE DATABASE lending_test OWNER lending"
```

Дальше в папке проекта:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
python -m pytest -q
```

Тесты **очищают** базу из `TEST_DATABASE_URL`.

## Переход на Neon

В `.env` замените `DATABASE_URL` на строку из Neon (прямое подключение, без `-pooler`),
начало `postgresql://` замените на `postgresql+psycopg://`. Затем:

```bash
alembic upgrade head
python -m app.seed
```

`TEST_DATABASE_URL` оставьте локальным.

## Схема

```
users 1 ──< loans >── 1 equipment
```

- **users**: full_name, email, password_hash, role (student / coordinator)
- **equipment**: inventory_code, name, category, description, image_url, is_active
- **loans**: user_id, equipment_id, status, requested_at, decided_at/by, returned_at/by

Статусы: `requested → issued → returned` или `requested → rejected`.

## Принятые решения

- Активный заём = `issued`. Заявок на одну вещь может быть несколько, выдаётся только одна.
- Один активный заём гарантирует сама база (частичный уникальный индекс).
- Права координатора проверяются в `app/services.py`.
- Вещь с историей не удаляется, а скрывается (`is_active = false`).
- Возврат оформляет координатор, когда получает вещь.

## Для бэкенда

```python
from app import services
from app.db import SessionLocal

with SessionLocal.begin() as session:
    services.approve_issue(session, loan_id, current_user_id)
```

`current_user_id` берётся только из сессии входа.

| Функция | Кто |
|---|---|
| `list_catalogue` | все |
| `create_equipment`, `update_equipment`, `delete_equipment` | координатор |
| `request_loan` | вошедший пользователь |
| `approve_issue`, `reject_request`, `approve_return` | координатор |
| `loan_history` | свою — сам, любую — координатор |
| `loans_by_status` | координатор |

Ошибки: `NotFound` → 404, `Forbidden` → 403, `Conflict` → 409.

Вход и хэширование паролей сюда не входят. У тестовых пользователей `password_hash = "!"`.

## Изменение схемы

Поменяли `app/models.py`:

```bash
alembic revision --autogenerate -m "что изменили"
alembic upgrade head
```

Проверьте созданный файл перед коммитом.
