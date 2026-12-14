# ER diagram

```mermaid
erDiagram
    users ||--o{ loans : "borrows"
    users |o--o{ loans : "processes (coordinator)"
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
        text description
        timestamptz created_at
    }
    loans {
        int id PK
        int equipment_id FK
        int borrower_id FK
        int processed_by_id FK "nullable"
        string status "requested | issued | returned | rejected | cancelled"
        timestamptz requested_at
        timestamptz issued_at
        timestamptz returned_at
    }
```

Availability isn't stored. `Equipment.available` is computed: a unit is available when it has no loan with status `issued`.

Constraints in PostgreSQL (migration `0002`):

| Rule | Constraint |
|---|---|
| At most one active loan per unit | partial unique index `uq_loans_one_issued_per_equipment` on `(equipment_id) WHERE status = 'issued'` |
| One pending request per student per unit | partial unique index `uq_loans_one_request_per_borrower` on `(equipment_id, borrower_id) WHERE status = 'requested'` |
| Only known statuses | CHECK `ck_loans_status` |
| Loan history is never lost | `equipment_id` and `borrower_id` FKs are `ON DELETE RESTRICT` |

The indexes hold even when two requests arrive at the same moment. The losing request fails with an IntegrityError, and the API turns it into a 409.
