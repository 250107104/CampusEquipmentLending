# SDU Campus Equipment — Frontend (Student 3)

Campus Equipment Lending: pages, forms, responsive styling and accessibility.
Plain **HTML + CSS + vanilla JavaScript**, no frameworks, no build step.

## Run

Open the folder in VS Code and click **Go Live** (Live Server), or open `index.html` in a browser.

Demo accounts (one click on the login page):

| Email | Role |
|---|---|
| aruzhan@sdu.edu.kz | student |
| dias@sdu.edu.kz | student |
| coordinator@sdu.edu.kz | coordinator |

Data is stored in `localStorage` until the real API is connected.
Reset: Profile → Settings → Demo data → Reset.

## Pages

| File | Who | What |
|---|---|---|
| `index.html` | everyone | sign in |
| `catalogue.html` | logged in | search, category chips, status filter (kept in the URL) |
| `equipment.html?id=…` | logged in | item details, borrow request, cancel own request |
| `my-loans.html` | logged in | personal loan history: Active / History with progress track |
| `requests.html` | coordinator | Issue / Reject pending requests, Mark returned |
| `manage.html` | coordinator | inventory table, edit, delete (blocked during an active loan) |
| `equipment-form.html` | coordinator | add / edit equipment, validation, live preview |
| `profile.html` | logged in | profile, loan statistics, current loans, theme, coordinator tools |
| `404.html` | everyone | not found page |

## Structure

```
css/style.css          design system: blue palette, glass panels, light/dark theme, responsive rules
js/api.js              temporary mock API (window.API) — replaced by Student 4
js/common.js           shared helpers (window.UI): auth guard, header, toasts, dialog, form errors
js/pages/*.js          one script per page
*.html                 pages
```

## For Student 4 (API integration)

Pages call only `window.API` from `js/api.js`. Replace the function bodies with `fetch` calls,
keeping names and return shapes:

`login, logout, currentUser, getStats, listEquipment, getEquipment, createEquipment,
updateEquipment, deleteEquipment, requestLoan, cancelRequest, listMyLoans, listLoans,
approveLoan, rejectLoan, returnLoan`

Throw `new API.ApiError(message, status, fields)` on errors. The UI handles 401, 403, 404,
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
