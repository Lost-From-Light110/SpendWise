# SpendWise

**Understand your money. Take control of your spending.**

## 1. Project Introduction

SpendWise is a full-stack personal finance management platform built with React, Node.js, Express, MongoDB, and Google Gemini AI. It transforms everyday income and expense activity into structured budgets, savings goals, recurring commitment tracking, interactive analytics, CSV/PDF reports, and privacy-respecting AI insights.

## 2. Problem Statement

Most individuals lack clear visibility into their day-to-day finances. They often struggle to answer basic questions: where their money goes each month, which categories drive spending increases, how much recurring subscriptions cost, whether they are staying within monthly budgets, and how much they actually save.

## 3. Product Overview

SpendWise provides a single, approachable web application designed for students, working professionals, freelancers, and households — without requiring any financial background. All monetary values are stored in integer minor units (e.g., INR paise) and calculated authoritatively on the backend.

## 4. Key Features

- **Secure Cookie-Based Authentication**: Registration, login, persistent sessions across reloads, logout, profile/currency/timezone settings, and strict per-user data isolation.
- **Personal Finance Dashboard**: Live KPI cards (Total Income, Total Expenses, Net Savings, Savings Rate), period filters (`Current Month`, `Previous Month`, `Last 3/6/12 Months`, `Custom Range`), currency selector, Recharts visualisations, data-backed observations, and budget/savings/recurring summaries.
- **Transaction Management**: Full CRUD for income and expenses, 13 predefined expense & 6 income categories plus user-defined custom categories, debounced search, type/category/date filters, sorting, pagination, and native `<dialog>` modals.
- **CSV Bank Statement Import & Two-Layer Categorisation**: In-memory CSV upload (5 MB limit) with file-content validation, flexible column mapping, multi-format date parsing, in-file & database duplicate detection, row-level rejection reporting, extensible rule-based categorisation, and opt-in Gemini AI categorisation.
- **Monthly Budgets & Savings Goals**: Category-wise monthly limits with duplicate prevention, live expense aggregation, configurable warning thresholds (`Approaching`, `Near Limit`, `Exceeded`), in-app alerts, and savings goals with atomic manual progress increments and completion tracking.
- **Recurring Expenses**: Weekly/monthly/quarterly/yearly tracking, active/paused toggles, estimated monthly & yearly commitment totals, and automatic recurring pattern detection from transaction history with month-end date clamping.
- **AI Financial Insights & NL Q&A**: Privacy-first Gemini integration (`@google/genai` Interactions API with `store: false`), structured monthly summaries, anomaly detection (≥30% spikes), natural-language Q&A assistant, exact numerical grounding verification, and deterministic rule-based fallbacks.
- **Reports & Analytics**: Monthly, category, and period-over-period comparison reports, Recharts visualisations, full period-scoped budget performance, formula-injection-safe CSV exports, and server-side PDF report generation.
- **Light / Dark / System Theme**: FOUC-free `<meta name="color-scheme">` theme architecture with cross-tab sync and Settings preference control.

## 5. Technology Stack

- **Frontend**: React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router v7, Axios, Recharts, Lucide React, Vitest
- **Backend**: Node.js (ESM), Express.js, Mongoose, Zod, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `multer`, `papaparse`, `pdfkit`
- **Database**: MongoDB (Atlas or local MongoDB)
- **AI Integration**: Google Gemini API via official `@google/genai` SDK (`gemini-4-hydrogen`)
- **Testing**: Node.js built-in test runner (`node --test`), Supertest, Vitest

## 6. Architecture Overview

SpendWise follows a clean separation of concerns:

- **Client (`client/`)**: Presentation, routing, theme & auth context, API service modules, and Recharts visualisations. Never performs authoritative financial totals or stores auth tokens in `localStorage`.
- **Server (`server/`)**:
  - `routes/` & `validators/`: Request routing, rate limiting, and strict Zod schema validation with `Number.isSafeInteger` checks.
  - `controllers/`: HTTP orchestration and ownership-enforced database operations (`req.user._id`).
  - `services/`: Financial aggregations (`dashboardService.js`, `reportService.js`), CSV parsing & duplicate detection (`csvImportService.js`), recurring pattern detection (`recurringDetectionService.js`), rule-based categorisation (`categorisationService.js`), and provider-independent AI services (`aiService.js`, `aiInsightsService.js`).
  - `models/`: Mongoose schemas with compound indexes and safe-integer minor-unit validation.

## 7. Database Schema

1. **`users`**: `name`, `email` (unique), `passwordHash` (`select: false`), `preferredCurrency` (default `INR`), `timezone`, `customCategories`, `aiPrivacyConsent`, `budgetThresholds`, timestamps.
2. **`transactions`**: `userId`, `title`, `amountMinor` (safe integer), `currency`, `type` (`income` | `expense`), `category`, `description`, `transactionDate`, `paymentMethod`, `notes`, `source` (`manual` | `csv_import` | `seed`), `importReference`, `isSample`, timestamps.
3. **`budgets`**: `userId`, `category`, `monthlyLimitMinor`, `currency`, `month`, `year`, timestamps. Unique compound index on `{ userId, category, currency, month, year }`.
4. **`savingsgoals`**: `userId`, `name`, `targetAmountMinor`, `currentAmountMinor`, `currency`, `targetDate`, `description`, timestamps.
5. **`recurringexpenses`**: `userId`, `title`, `amountMinor`, `currency`, `category`, `frequency` (`weekly` | `monthly` | `quarterly` | `yearly`), `nextExpectedDate`, `isActive`, timestamps.
6. **`aiinsights`**: `userId`, `period`, `insightType`, `summary`, `observations`, `recommendations`, `source` (`gemini` | `rule_based`), `createdAt`.

## 8. Folder Structure

```text
SpendWise/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   └── dashboard/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   ├── index.html
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── app.js
│   ├── server.js
│   └── .env.example
└── README.md
```

## 9. Installation Instructions

Prerequisites: **Node.js 20+** and a **MongoDB Atlas** cluster (or local MongoDB instance).

```bash
git clone https://github.com/Lost-From-Light110/SpendWise.git
cd SpendWise

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

## 10. Environment Setup

Copy `server/.env.example` to `server/.env` and fill in your credentials:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/spendwise?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-4-hydrogen
GOOGLE_CLIENT_ID=your-google-oauth-web-client-id
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

For Google Sign-In on the frontend, also set `VITE_GOOGLE_CLIENT_ID` (same Client ID — never the Client Secret) in `client/.env`.

> Never commit `.env` files to GitHub. `.gitignore` excludes all `.env` files automatically.

## 11. Database Configuration

1. Create a MongoDB Atlas cluster and database user with read/write permissions.
2. Allow your local IP address under **Network Access**.
3. Paste the connection string into `MONGODB_URI` in `server/.env`. (If your local Windows network blocks `mongodb+srv://` UDP SRV lookups, use Atlas's standard multi-host `mongodb://` connection string locally and `mongodb+srv://` in production.)

## 12. Running Instructions

Open two terminals from the repository root:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Web App (http://localhost:5173)
cd client
npm run dev
```

For a production frontend build:

```bash
cd client
npm run build
```

## 13. API Documentation

| Domain | Method & Endpoint | Description |
| --- | --- | --- |
| Health | `GET /api/health` | API uptime, environment, and MongoDB connection state |
| Auth | `POST /api/auth/register` | Register account & set `HttpOnly` JWT cookie |
| Auth | `POST /api/auth/login` | Authenticate & set `HttpOnly` JWT cookie |
| Auth | `POST /api/auth/google` | Verify Google ID token & set `HttpOnly` JWT cookie |
| Auth | `POST /api/auth/logout` | Clear auth cookie |
| Auth | `GET /api/auth/me` | Return current authenticated user |
| Auth | `PATCH /api/auth/profile` | Update name, currency, timezone, privacy & thresholds |
| Categories | `GET/POST/DELETE /api/categories` | List predefined + custom categories; add/remove custom |
| Transactions | `GET/POST /api/transactions` | List (search/filter/sort/paginate/totals) & create |
| Transactions | `GET/PUT/DELETE /api/transactions/:id` | Single read, update, and delete (owner-scoped) |
| CSV Import | `POST /api/import/preview` | Validate CSV, map columns, detect duplicates, categorise |
| CSV Import | `POST /api/import/confirm` | Commit reviewed transactions to MongoDB |
| Dashboard | `GET /api/dashboard/summary` | Period KPIs, budgets, goals, recurring & insights |
| Dashboard | `GET /api/dashboard/trends` | Monthly income, expense & net savings series |
| Dashboard | `GET /api/dashboard/category-breakdown` | Expense category totals & percentage shares |
| Dashboard | `GET /api/dashboard/recent-transactions` | Latest transactions |
| Budgets | `GET/POST /api/budgets`, `PUT/DELETE /api/budgets/:id` | Monthly category budget CRUD & live utilisation |
| Goals | `GET/POST /api/goals`, `PUT/DELETE /api/goals/:id` | Savings goals CRUD & atomic manual progress updates |
| Recurring | `GET/POST /api/recurring`, `PUT/DELETE /api/recurring/:id` | Recurring commitments & pattern detection |
| AI | `POST /api/ai/categorize` | Rule-based + opt-in Gemini categorisation |
| AI | `POST /api/ai/insights`, `GET /api/ai/insights/history` | Structured insights & history |
| AI | `POST /api/ai/ask` | Natural-language Q&A backed by DB aggregates |
| Reports | `GET /api/reports/monthly`, `/categories`, `/comparison` | Comprehensive period & comparison analytics |
| Reports | `GET /api/reports/export?format=csv\|pdf` | Download CSV (transactions/summary) or PDF report |

## 14. AI Integration Details

- Powered by Google Gemini via `@google/genai` (`interactions.create` with `gemini-4-hydrogen` and `store: false`).
- **Privacy**: AI insights and Q&A send only anonymised category/frequency totals — never passwords, tokens, raw bank statements, or recurring titles. CSV AI categorisation is strictly opt-in.
- **Authoritative Grounding**: All displayed KPIs, `changePercentage` values, and Q&A `supportingFacts` are computed on the backend from MongoDB. Free-text currency and percentage claims in Gemini responses are verified with exact minor-unit and tenth-percent matching (`isTextGroundedInContext`); ungrounded responses automatically fall back to deterministic rule-based insights.
- **Disclaimer**: SpendWise is a personal finance tracking and informational tool and does not provide professional investment, tax, or financial advice.

## 15. Security Considerations

- Passwords hashed with `bcrypt` (12 rounds); `passwordHash` excluded from queries and JSON serialization.
- JWT stored exclusively in `HttpOnly` cookies (never `localStorage`), with `secure` and `sameSite` configured for production.
- Helmet security headers, strict CORS with credentials, rate limiting on auth & AI endpoints, strict Zod request validation (mass-assignment protection), safe-integer monetary checks, in-memory CSV parsing with binary content rejection, and CSV formula-injection neutralization.
- Every user-owned query enforces `userId: req.user._id` on the backend.

## 16. Testing Instructions

```bash
# Backend integration & unit tests (Node test runner + Supertest)
cd server
NODE_ENV=test npm test

# Frontend unit tests (Vitest)
cd client
npm test
```

## 17. Sample Data Setup

Seed a realistic 6-month demonstration dataset (clearly marked as fictional sample data):

```bash
cd server
npm run seed
```

Demo credentials (also available via the **Use Demo** button on the Login page):
- **Email**: `demo@spendwise.app`
- **Password**: `DemoPass123`

## 18. UI Walkthrough

- **Login / Register**: Split-screen SaaS auth with demo quick-fill and validation.
- **Overview Dashboard**: KPI cards, period/currency filters, Recharts cash-flow & breakdown charts, observations, and budget/savings/recurring widgets.
- **Transactions**: Filterable/sortable table, Add/Edit/Delete modals, and 2-step CSV Import wizard.
- **Budgets & Savings Goals**: Color-coded progress bars, configurable alert thresholds, and atomic goal contributions.
- **Recurring Expenses**: Monthly/yearly estimates, pause/resume toggles, and detected recurring pattern confirmation.
- **Reports & Analytics**: Multi-chart analytics workspace with CSV and PDF report downloads.
- **AI Insights**: Structured summaries, recommendations, and interactive natural-language Q&A.
- **Settings**: Light/Dark/System theme selector, profile/currency/timezone/AI-privacy controls, and custom category manager.

## 19. Known Limitations

- Multi-currency reporting isolates each currency separately rather than performing live FX conversion (no external exchange-rate API is integrated).
- Dismissing a detected recurring pattern hides it for the current UI session rather than persisting a dismissed-pattern blocklist in MongoDB.
- Automated backend tests require a reachable MongoDB connection (`MONGODB_URI`).

## 20. Future Improvements

- Optional live exchange-rate conversion for consolidated multi-currency net-worth reporting.
- Persistent dismissal of detected recurring expense candidates.
- Email/push alerts for upcoming recurring bills and exceeded monthly budgets.
- Automated bank aggregation via Account Aggregator (AA) / Plaid integrations.
