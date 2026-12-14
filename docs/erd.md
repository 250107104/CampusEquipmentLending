# ER diagram

```mermaid
erDiagram
    users ||--o{ loans : "borrows"
    users |o--o{ loans : "decides / receives (coordinator)"
    equipment ||--o{ loans : "is lent in"

    users {
        int id PK
        string full_name
        string email UK "case-insensitive"
        string password_hash
        user_role role "student | coordinator"
        timestamptz created_at
    }
    equipment {
        int id PK
        string inventory_code UK "one row = one physical unit"
        string name
        string category
        text description "nullable"
        string image_url "nullable"
        bool is_active "false = retired"
        timestamptz created_at
    }
    loans {
        int id PK
        int user_id FK
        int equipment_id FK
        loan_status status "requested | issued | returned | rejected"
        timestamptz requested_at
        timestamptz decided_at "nullable"
        int decided_by_id FK "nullable"
        timestamptz returned_at "nullable"
        int returned_by_id FK "nullable"
    }
```

Availability isn't stored. `Equipment.available` is computed: the unit is active and has no loan with status `issued`.

Constraints in PostgreSQL (migration `0001`):

| Rule | Constraint |
|---|---|
| At most one active loan per unit | partial unique index `uq_loans_one_active_per_equipment` on `(equipment_id) WHERE status = 'issued'` |
| One pending request per student per unit | partial unique index `uq_loans_one_request_per_user` on `(user_id, equipment_id) WHERE status = 'requested'` |
| Status matches the date and coordinator columns | the `ck_loans_*` CHECK constraints |
| Loan history is never lost | all foreign keys on `loans` are `ON DELETE RESTRICT` |

The indexes hold even when two requests arrive at the same moment. The losing request fails with an IntegrityError, and the API turns it into a 409.
