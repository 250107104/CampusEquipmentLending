# SDU Campus Equipment — Frontend (Students 3 and 4)

Campus Equipment Lending: pages, forms, responsive styling and accessibility.
Plain **HTML + CSS + vanilla JavaScript**, no frameworks, no build step.

## Run

Start FastAPI using the root [README](../README.md), then from this directory run:

```bash
python3 -m http.server 5500
```

Open http://localhost:5500. Register a real account and sign in with email and password. The API client connects to `http://127.0.0.1:8000` by default. For deployment, set `BASE` in `js/api.js` to the public HTTPS backend URL.

Equipment and loans are fetched from FastAPI/PostgreSQL, not from demo localStorage data. Coordinator access is assigned by an authorized backend administrator.

## Pages

| File | Who | What |
|---|---|---|
| `index.html` | everyone | sign in |
| `register.html` | everyone | create a student account |
| `catalogue.html` | logged in | search, category chips, status filter (kept in the URL) |
| `equipment.html?id=…` | logged in | item details, borrow request, cancel own request |
| `my-loans.html` | logged in | personal loan history: Active / History with progress track |
| `requests.html` | coordinator | Issue / Reject pending requests, Mark returned |
| `manage.html` | coordinator | inventory table, edit, delete (blocked during an active loan) |
| `equipment-form.html` | coordinator | add / edit equipment, validation, live preview |
| `profile.html` | logged in | profile, loan statistics, current loans, theme |
| `404.html` | everyone | not found page |

## Structure

```
css/style.css          design system: blue palette, glass panels, light/dark theme, responsive rules
js/api.js              Fetch API client (window.API), JWT authentication and backend calls
js/common.js           shared helpers (window.UI): auth guard, header, toasts, dialog, form errors
js/pages/*.js          one script per page
*.html                 pages
```

## API integration

Pages call `window.API` from `js/api.js`, which uses real Fetch requests to FastAPI. Main client functions include:

`register, login, logout, currentUser, getStats, listEquipment, getEquipment, createEquipment,
updateEquipment, deleteEquipment, requestLoan, cancelRequest, listMyLoans, listLoans,
approveLoan, rejectLoan, returnLoan`

The client raises `API.ApiError` for failed requests. The UI handles 401, 403, 404,
409 (unit already has an active loan) and 422 with per-field messages.

## Accessibility

- Skip link, landmarks, one `h1` per page, breadcrumb navigation
- Every input has a `<label>`; hints and errors linked with `aria-describedby` and `aria-invalid`
- Error summary receives focus and links to each invalid field
- Native `<dialog>` for confirmations (focus trap, Esc closes)
- `aria-live` for notifications and result counts; `aria-pressed` on filters
- Status always shown as text, not only colour
- 44 px touch targets, `prefers-reduced-motion`, `forced-colors`, dark theme
- Tables become labelled cards below 760 px; bottom tab bar on phones
