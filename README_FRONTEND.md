# TAGOUT — Frontend (Student 3)

Pages, forms, responsive styling and accessibility for **Campus Equipment Lending**.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

Demo accounts (one click on the login page):

| Email | Role |
|---|---|
| alex@campus.edu | student |
| maria@campus.edu | student |
| coord@campus.edu | coordinator |

Data lives in `localStorage` until the real API is connected. To reset the demo data,
run `localStorage.clear()` in the browser console.

## Pages

| Route | Who | What |
|---|---|---|
| `/login` | everyone | sign in, demo accounts |
| `/` | logged in | catalogue: search, category chips, status filter (kept in the URL) |
| `/equipment/:id` | logged in | item details, borrow request form, cancel own request |
| `/my-loans` | logged in | personal loans: Active / History, progress track |
| `/requests` | coordinator | pending requests → Issue / Reject, on loan → Mark returned |
| `/manage` | coordinator | inventory table, edit, delete (blocked while a loan is active) |
| `/manage/new`, `/manage/:id/edit` | coordinator | equipment form with validation and live preview |

## Structure

```
src/
  api/            mockApi.js (temporary backend), index.js (single import point)
  context/        AuthContext — current user and role
  components/     Layout, EquipmentCard, StatusStamp, Field, ActionDialog, LoanTrack, Toast, States, ThemeToggle
  hooks/          useAsync, useDebounced, usePageTitle
  pages/          LoginPage, CataloguePage, EquipmentDetailPage, MyLoansPage, NotFoundPage
  pages/coordinator/  RequestsPage, ManageEquipmentPage, EquipmentFormPage
  styles/index.css    design tokens, light/dark theme, responsive rules
```

## Handover to Student 4 (API integration)

All pages call `api.*` from `src/api/index.js`. Replace the mock with `fetch` calls that keep
the same function names and return shapes:

- `login(email)`, `logout()`, `currentUser()`
- `getStats()`, `listEquipment({ q, category, status })`, `getEquipment(id)`
- `createEquipment(data)`, `updateEquipment(id, data)`, `deleteEquipment(id)`
- `requestLoan(equipmentId, { purpose })`, `cancelRequest(loanId)`, `listMyLoans()`
- `listLoans({ status })`, `approveLoan(id)`, `rejectLoan(id, note)`, `returnLoan(id, note)`

Errors should be thrown as `ApiError(message, status, fields)`. The UI already handles
`401`, `403`, `404`, `409` (unit already has an active loan) and `422` with per-field messages.

Equipment status values: `available | reserved | on_loan`.
Loan status values: `requested | issued | returned | rejected | cancelled`.

## Accessibility checklist

- Skip link, landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page
- Focus moves to `main` after each route change; visible `:focus-visible` outline
- Every input has a `<label>`; hints and errors linked via `aria-describedby`, `aria-invalid`
- Error summary receives focus on failed submit and links to each field
- Native `<dialog>` for confirmations (focus trap, Esc to close)
- `aria-live` regions for toasts and result counts
- Status is shown as text, not only colour; filters use `aria-pressed`
- Touch targets ≥ 44 px, `prefers-reduced-motion`, `forced-colors`, dark theme
- Tables turn into labelled cards under 760 px; bottom tab bar on phones
