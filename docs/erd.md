# ER diagram (draft — finalise on Day 2)

Only `users` exists in the database so far. `equipment` and `loans` are the planned shape.

```mermaid
erDiagram
    users ||--o{ loans : "borrows"
    users ||--o{ loans : "approves (coordinator)"
    equipment ||--o{ loans : "is lent in"

    users {
        int id PK
        string email UK
        string username UK
        string password_hash
        string role "student | coordinator"
        bool is_active
        timestamptz created_at
    }
    equipment {
        int id PK
        string name
        string category
        string serial_number UK "one row = one physical unit"
        string description
        timestamptz created_at
    }
    loans {
        int id PK
        int equipment_id FK
        int borrower_id FK
        int approved_by_id FK "nullable"
        string status "requested | issued | returned | rejected"
        timestamptz requested_at
        timestamptz issued_at
        timestamptz returned_at
    }
```

Rule "at most one active loan per unit": enforce in PostgreSQL with a partial unique index, e.g.
`CREATE UNIQUE INDEX ... ON loans (equipment_id) WHERE status = 'issued'`
(SQLAlchemy: `Index(..., unique=True, postgresql_where=text("status = 'issued'"))`).
