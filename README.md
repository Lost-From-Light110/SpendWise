# SpendWise

**Understand your money. Take control of your spending.**

SpendWise is an intelligent personal finance management platform built with React, Node.js, Express, MongoDB, and Google Gemini AI.

## Project Structure

```text
SpendWise/
├── client/          # React + Vite + Tailwind CSS frontend
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       └── utils/
└── server/          # Node.js + Express + Mongoose REST API
    ├── config/
    ├── controllers/
    ├── middleware/
    ├── models/
    ├── routes/
    ├── services/
    ├── tests/
    ├── utils/
    └── validators/
```

## Setup & Running Locally

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
# Add your MongoDB Atlas URI and JWT secret to server/.env
npm run dev
```

The API runs on `http://localhost:5000` (health check: `GET /api/health`).

### 2. Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

The web app runs on `http://localhost:5173` and proxies `/api` requests to the backend.

## Milestone Progress

- [x] **Milestone 1: Foundation** — Project architecture, Express API, MongoDB connection setup, centralized error handling, `/api/health`, auth scaffolding, React + Vite + Tailwind shell, responsive sidebar & top nav, Light/Dark theme support, and placeholder pages.
- [x] **Milestone 2: Authentication and Database** — Mongoose models (`User`, `Transaction`, `Budget`, `SavingsGoal`, `RecurringExpense`, `AIInsight`), bcrypt + JWT HTTP-only cookie authentication, Zod validation, protected frontend routes, Login/Register/Settings profile persistence, and automated auth & isolation tests.
- [x] **Milestone 3: Transaction Management** — Full Transaction CRUD API (`/api/transactions`), integer minor-unit currency utilities, predefined & custom user categories (`/api/categories`), search/filters/sorting/pagination, accessible Add/Edit/Delete modals, and automated calculation & ownership tests.
- [x] **Milestone 4: Financial Dashboard** — Live `/api/dashboard/*` endpoints (`summary`, `trends`, `category-breakdown`, `recent-transactions`), period filters (`current_month` through `last_12_months` + custom date range), Recharts visualisations (Income vs Expenses, Category Breakdown, Spending & Net Savings Trend), budget/savings/recurring overview widgets, data-backed insights, and automated dashboard tests.
- [x] **Milestone 5: CSV Import and Categorisation** — In-memory CSV upload & content validation, flexible column mapping, multi-format date parsing, duplicate detection, extensible rule-based categorisation, opt-in Gemini AI categorisation with graceful fallback, interactive CSV import wizard, and automated import & AI fallback tests.
- [x] **Milestone 6: Budgets and Savings Goals** — Monthly category budget CRUD (`/api/budgets`) with duplicate prevention, live transaction spending aggregation, configurable warning thresholds & in-app alerts, Savings Goals CRUD (`/api/goals`) with manual progress updates & completion tracking, and automated tests.
- [x] **Milestone 7: Recurring Expenses** — Recurring expense CRUD (`/api/recurring`), weekly/monthly/quarterly/yearly schedules, estimated monthly/yearly totals, automatic recurring pattern detection from transaction history with user confirmation, and automated tests.
- [x] **Milestone 8: AI Integration** — Provider-independent Gemini AI service (`@google/genai` Interactions API with `store: false`), `/api/ai/categorize`, `/api/ai/insights`, `/api/ai/insights/history`, and `/api/ai/ask`, backend-authoritative financial context, anomaly detection, natural-language Q&A assistant, privacy & disclaimer controls, rule-based fallback, and automated AI/fallback tests.
- [x] **Milestone 9: Reports and Analytics** — Dedicated `/api/reports/*` endpoints (`monthly`, `categories`, `comparison`, CSV & PDF `export` with formula-injection neutralization), Recharts monthly/category/savings-trend/period-comparison visualisations, budget performance table, one-click CSV & PDF downloads, and automated tests.
- [ ] **Milestone 10: Final Polish and Testing**
