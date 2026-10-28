# Ledgerly — Personal Finance & Cash-Flow Application

A production-quality personal money-management and cash-flow web application built with **React 18**, **TypeScript**, **Tailwind CSS**, **Recharts**, and a **persistent relational SQLite backend** (`node:sqlite`), with full **PostgreSQL / Supabase** schema & Row-Level Security migrations included.

---

## Key Features

1. **Fast Daily Expense Management (Highest Priority)**
   - Global `+ Add Expense` modal (keyboard shortcut `E`) and inline quick-entry bar on the Expenses page.
   - Searchable category selector with custom icons and color accents.
   - Quick-fill suggestion chips (`Lunch`, `Petrol`, `Groceries`, `Room Rent`, `Electricity Bill`, etc.).
   - Indian Rupees (`INR` / `₹`) default with Indian numbering format (`₹1,23,456.50`).
   - Separate `transaction_date` (`expense_date`) and trusted server UTC `created_at` timestamp.
   - Duplicate-entry detection within a 10-minute window with a `"Save Anyway"` override.
   - Full CRUD, pagination, sorting, search, category/payment-method/date-range filters, and CSV export.

2. **Income Management**
   - Record income by source (`Salary`, `Freelance`, `Business`, `Refund`, `Investments & Dividends`, `Rental Income`, `Other`, or custom sources).
   - Separate `income_date` and server `created_at` timestamp.
   - Source-level breakdown, filtering, editing, deletion, and CSV export.

3. **Custom Categories with Safe Reassignment**
   - Pre-seeded with 12 sensible defaults: `Food`, `Petrol & Transport`, `Rent`, `Accommodation`, `Groceries`, `Shopping`, `Bills & Utilities`, `Health`, `Subscriptions`, `Education`, `Entertainment`, and `Miscellaneous`.
   - Create, rename, recolor, and pick icons for custom categories, plus optional monthly budget targets.
   - Prevents accidental data loss when removing a category used by existing transactions: requires explicit atomic reassignment to another category or archiving.

4. **Financial Precision & Rules**
   - All monetary values are stored and calculated internally as **integer paise** (`1 INR = 100 paise`) to prevent IEEE-754 floating-point rounding drift.
   - **Net Cash Flow** = `Period Income − Period Expenses`.
   - **Available Balance** = `Opening Balance + Cumulative Income − Cumulative Expenses` from the effective opening balance date onward. Opening balance is never counted as period income.

5. **Interactive Dashboard & Reports**
   - Switch between `Today`, `This Week`, `This Month`, `Last Month`, `Last 3 Months`, `This Year`, `All Time`, or `Custom` date ranges.
   - Click any chart bar or category row to drill directly into the filtered transactions for that period or category.
   - Dedicated Reports & Analytics suite with `Daily`, `Weekly`, `Monthly`, `Quarterly`, and `Yearly` views, Month-over-Month (MoM) comparisons, largest expenses, most-used categories, and CSV exports.

6. **Multi-User Authentication & Per-User Data Isolation**
   - Built-in persistent SQLite database (`./data/cashflow.db`) with `users`, `sessions`, `categories`, and `transactions` tables, foreign keys, `CHECK` constraints, and composite indexes.
   - Create isolated user accounts, sign in/out, or toggle **Demo Mode** (clearly labeled sample data that can be loaded or exited in one click).

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the full-stack development server (Frontend + SQLite REST API)
npm run dev

# 3. Run automated unit & database integration tests
npm test

# 4. Build for production
npm run build
```

---

## Database & Environment Configuration

- Copy `.env.example` to `.env` if you wish to customize `SQLITE_DB_PATH` or `PORT`.
- By default, the backend automatically initializes `./data/cashflow.db` with WAL journaling and foreign-key enforcement.
- For **Supabase / PostgreSQL** deployments, apply [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql), which sets up `user_profiles`, `categories`, `transactions`, indexes, constraints, and Row-Level Security (RLS) policies.

