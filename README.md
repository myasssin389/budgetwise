# BudgetWise frontend

Angular 20 + PrimeNG 20 implementation of the Figma exports in `uiux/` (38 screens: six workspace pages, login/register with their validation states, and every dialog and toast), reading and writing real data through the BudgetWise API.

## Run locally

The app needs the backend, which is a separate repository:

```bash
npm install && npm start
```

Open the local URL printed by Angular CLI (normally http://localhost:4200). The API must allow that origin (its `CLIENT_ORIGIN` setting), and its address is set in `src/environments/environment.ts` (`apiBaseUrl`) — change it there if you deploy the two separately.

Sign in with the demo account **alex@example.com / budget#2025**, or create your own through **Create an account**. The demo account is a real account in your database, loaded with the mockup's figures for December 2024 – May 2025 (Alex Morgan's expenses, income, monthly budgets and three goals). It was loaded through the API once; it is not created by the app.

A new account starts with five expense categories (Housing, Food & groceries, Transport, Lifestyle, Other), created for it the first time it opens the workspace — the API has no screen for managing categories, and every expense needs one.

## Pages

| Route | Screen | What works |
| --- | --- | --- |
| `/login`, `/register` | Login, Register | Validation copy from the "Authentication · Validation states" sheet, password visibility toggle, "Remember me", alerts for a wrong password or an email already registered |
| `/dashboard` | Dashboard (light, dark, mobile) | Summary cards, category doughnut, cash-flow bars, goal progress, recent transactions, month switcher |
| `/expenses` | Expenses | Search, category and month filters, 6-row paging, add / edit / delete with confirmation, recurring expenses |
| `/income` | Income | Search and month filter, add / edit |
| `/budgets` | Budgets | Month stepper, status pills (On track / Near limit / At limit / Over budget), set a limit per category |
| `/goals` | Goals | Progress rings, add goal, add contribution |
| `/reports` | Reports (3 tabs) | Income vs. Expenses, Budget Variance, Savings Progress; range presets ending on any month on record; export toast |

The workspace needs a signed-in user (`authGuard` redirects to `/login`); the auth pages are hidden from signed-in users (`guestGuard`). Below 640px the sidebar becomes a header plus a bottom tab bar.

## How it is built

- **Data** – `FinanceStore` (`src/app/core`) is a signal store filled from the API. Every number on screen is derived from it, so a saved expense updates the stat cards, budget bars, charts and reports at once. The API's list endpoints return everything for the signed-in user, so filtering and all figures are worked out in the browser.
- **API layer** – `ApiClient` (`src/app/core/api`) wraps `HttpClient`; every failure leaves it as an `ApiError` (status, the server's reason, field errors), which `apiMessage` turns into a sentence for the user. `dto.ts` holds the API's shapes and the conversions to and from the app's models: money arrives as strings, dates as UTC-midnight timestamps, the API says `description`/`source` where the app says name.
- **Auth** – `AuthService` signs in and out against `/auth`. The session is the API's JWT (valid for a day, there is no refresh) with the user's name and email, kept in `localStorage` ("Remember me") or `sessionStorage`. `authInterceptor` adds it to every API request; when the API rejects it (401) the session ends and the app returns to `/login`. Reaching the auth pages signed out also clears the loaded workspace, so the next sign-in starts clean.
- **Dates** – "Today" is the real date. The workspace opens on the current month when it has records, otherwise on the latest month that does; a new record is dated today (or the last day of the month on screen). The Reports presets count back from their "Months up to" month, which starts as the latest month on record.
- **Controls** – PrimeNG supplies dialogs, selects, the date picker, toggle switch, checkbox and toasts (Aura theme, customised in `app.config.ts`). Layout, cards, tables, tabs, buttons, alerts and empty states are hand-written CSS in `src/styles.css` and the component styles.
- **Theme** – `ThemeService` toggles `.dark-theme` on `<body>`; all colours are CSS variables defined in `src/styles.css`.

### Where the API's data model differs from the mockups

The designs were drawn before the API existed. The app follows the API, so a few things on screen are not what the mockups show:

- An income has a source, an amount and a date — no category and no recurrence. The Income cards are therefore total, largest source and monthly average.
- A goal keeps a saved amount, not a contribution history. "Add contribution" adds to that amount (a contribution larger than what is left is refused), and "Saved this month" became "Next deadline".
- The Dashboard's "Savings" card shows the total saved across all goals, as a share of their combined target.
- Nobody is signed in on the login and register screens, so their "Monthly snapshot" card shows the mockup's figures as static text.
- There are no per-month report series in the API; Reports compute everything from the expenses and income on file.

```
src/app/
  core/        models, FinanceStore, AuthService + guards, ThemeService, money helpers
    api/       ApiClient, auth interceptor, API shapes and mappers, error wording
    testing/   the mockup's records as canned API responses for the tests
  layout/      shell (sidebar, top bar, toast, mobile tab bar)
  shared/      page header, stat card, table footer, chart options, dialog base class
  features/    dashboard, expenses, income, budgets, goals, reports, auth
```

## Tests

```bash
npm test -- --watch=false --browsers=ChromeHeadless
```

The tests run the store, the auth service and the interceptor against Angular's HTTP testing backend, answering with the mockup's records (`src/app/core/testing/mock-workspace.ts`), so they need no running API.

Karma needs a Chromium-based browser. If Chrome is not installed, point it at another one, e.g.:

```bash
CHROME_BIN="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" npm test -- --watch=false --browsers=ChromeHeadless
```

## Production build

```bash
npm run build
```
