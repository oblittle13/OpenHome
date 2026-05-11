# OpenHome

A modern household operations app — think Jira for the home. Manage tasks, calendars, budgets, receipts, and household members all in one polished, intuitive interface.

---

## TL;DR — Quick Command Reference

```bash
# Setup
just setup              # Full setup: deps + DB + migrations + seed
just install-backend    # Install Python deps
just install-frontend   # Install Node deps

# Run
just dev                # Start both servers (backend + frontend)
just backend            # Django API server (port 8000)
just frontend           # React dev server (port 5173)

# Database
just db-up              # Start Postgres via Docker
just db-down            # Stop Postgres
just migrate            # Run migrations
just makemigrations     # Create migrations
just reset-db           # Reset database

# Testing
just test               # Run all tests
just test-backend       # Backend tests only
just test-frontend      # Frontend tests only
just coverage           # Coverage report

# Linting & Code Quality
just lint               # Run all linters
just lint-backend       # Ruff check
just lint-frontend      # ESLint
just format-backend     # Ruff format + fix
just format-frontend    # Prettier
just typecheck          # Run all type checkers

# Data
just seed               # Seed sample data
just process-notifications  # Send scheduled notifications

# Cleanup
just clean              # Clean __pycache__, node_modules, coverage
```

---

## What Each App Does

| App | Directory | Description |
|-----|-----------|-------------|
| **Accounts** | `backend/openhome/apps/accounts/` | User registration, login, JWT authentication, profile management |
| **Households** | `backend/openhome/apps/households/` | Household creation, member management, role-based permissions (Owner/Admin/Member/Viewer), invite system |
| **Tasks** | `backend/openhome/apps/tasks/` | Full task management with Kanban boards, priorities, due dates, comments, tags, and recurring task rules |
| **Calendar** | `backend/openhome/apps/calendar/` | Events with month/week/day views, color coding, all-day support, task integration |
| **Budget** | `backend/openhome/apps/budget/` | Budget categories with monthly limits, spending tracking, progress visualization |
| **Receipts** | `backend/openhome/apps/receipts/` | Receipt entry with line items, category allocation, tax/tip support |
| **Notifications** | `backend/openhome/apps/notifications/` | In-app notifications, reminders, scheduled message sending to household members |
| **Logging** | `backend/openhome/apps/logging/` | Dashboard admin user management for the admin panel |

---

## Features

### Dashboard
- Household overview with today's tasks, overdue items, and upcoming events
- Current month spending and budget progress bars
- Recent receipts and unread notification count
- Quick action buttons for common tasks

### Tasks
- **Kanban board** with 6 columns: Backlog, To Do, In Progress, Blocked, Done, Canceled
- **Priority levels**: Low, Medium, High, Urgent (color-coded)
- Due dates, assignments, comments, and tags
- **Recurring tasks**: Daily, weekly, monthly, yearly, or custom intervals
- Single-occurrence completion (marks one instance done without affecting the series)
- Filter by status, priority, assignee; full-text search

### Calendar
- Month, week, and day views
- Events with color coding and all-day support
- Task due dates displayed alongside events
- Assign events to household members
- Navigation between periods

### Budget
- Budget categories with monthly spending limits
- Spending tracking with category breakdown
- Visual progress bars: green (safe) → yellow (warning) → red (exceeded)
- Percentage-based alerts at 50%, 75%, 90%, 100%+

### Receipts
- Manual receipt entry with line items
- Category allocation: split amounts across multiple budget categories
- Tax and tip support
- Totals validation (ensures line items sum to receipt total)
- Search and date filtering

### Notifications
- Database-backed in-app notification system
- Triggers: task assignment, due soon, overdue, comments, events, reminders, budget exceeded, receipts
- Mark as read, mark all as read, bulk actions
- **Reminders**: Send messages to household members (optionally linked to tasks or events)
- Scheduled processing via `just process-notifications`

### Household Management
- Create and manage multiple households
- **Role-based permissions**:
  - **Owner** — Full control, can delete household
  - **Admin** — Manage members, tasks, events, budget
  - **Member** — Standard access to assigned items
  - **Viewer** — Read-only access
- Invite members by email with role selection
- Accept/decline invitations

### Authentication
- Registration with email and password
- JWT-based authentication (SimpleJWT)
- Token refresh and session persistence across page reloads
- Profile management

---

## Setup Guide

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.11+ | [python.org](https://www.python.org/downloads/) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org/) |
| Docker | Latest | [docker.com](https://www.docker.com/get-started/) |
| `just` | Latest | `brew install just` / `cargo install just` |

### 1. Start PostgreSQL

```bash
just db-up
```

Docker starts a Postgres 16 container on port `5433` (mapped from 5432).

### 2. Install Dependencies

```bash
just install-backend    # Python venv + pip install
just install-frontend   # npm install (in frontend/)
```

### 3. Run Migrations

```bash
just migrate
```

### 4. Seed Sample Data (Optional)

```bash
just seed
```

Creates demo users, a household, tasks, events, budget categories, receipts, and notifications.

### 5. Start the App

**Option A — Run both servers manually:**
```bash
# Terminal 1
just backend

# Terminal 2
just frontend
```

**Option B — Run both servers with `run.py`:**
```bash
python run.py
```
Starts both servers and shuts down cleanly on Ctrl+C.

### 6. Open in Browser

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000/api |
| API Docs (Swagger) | http://localhost:8000/api/docs/ |

---

## Demo Users

After running `just seed`, these accounts are available:

| Username | Email | Password | Role |
|----------|-------|----------|------|
| alice | alice@example.com | `password123` | Owner |
| bob | bob@example.com | `password123` | Admin |
| carol | carol@example.com | `password123` | Member |

You can also register your own account at `/register`.

---

## API Endpoints

| Resource | Endpoint | Methods |
|----------|----------|---------|
| **Auth** | `/api/auth/` | POST register, login, logout, token refresh |
| **Profile** | `/api/auth/profile/` | GET, PUT profile |
| **Households** | `/api/households/` | GET, POST households |
| **Household Detail** | `/api/households/{id}/` | GET, PUT, DELETE |
| **Members** | `/api/households/{id}/members/` | GET, POST, DELETE |
| **Invites** | `/api/households/{id}/invites/` | GET, POST, POST accept/decline |
| **Tasks** | `/api/tasks/tasks/` | GET, POST tasks |
| **Task Detail** | `/api/tasks/tasks/{id}/` | GET, PUT, DELETE |
| **Task Comments** | `/api/tasks/tasks/{id}/comments/` | GET, POST |
| **Recurring Rules** | `/api/tasks/recurring-rules/` | GET, POST |
| **Events** | `/api/calendar/events/` | GET, POST |
| **Budget Categories** | `/api/budget/categories/` | GET, POST |
| **Budget Summary** | `/api/budget/summary/` | GET monthly summaries |
| **Receipts** | `/api/receipts/` | GET, POST |
| **Receipt Line Items** | `/api/receipts/{id}/line-items/` | GET, POST |
| **Notifications** | `/api/notifications/` | GET, PUT mark read |
| **Reminders** | `/api/notifications/reminders/` | GET, POST send reminders |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Python 3.11+, Django 5.0, Django REST Framework |
| **Auth** | SimpleJWT (JWT tokens) |
| **Database** | PostgreSQL 16 (via Docker) |
| **Frontend** | React 18, TypeScript, Vite |
| **Routing** | React Router v6 |
| **HTTP Client** | Axios |
| **Date Utils** | date-fns |
| **Styling** | CSS Modules |
| **Testing** | Pytest (backend), Vitest (frontend) |
| **Linting** | Ruff (backend), ESLint (frontend) |
| **CLI** | Just |

---

## Project Structure

```
openhome/
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── conftest.py
│   ├── .env
│   ├── .env.example
│   └── openhome/
│       ├── settings.py
│       ├── urls.py
│       └── apps/
│           ├── accounts/         # User auth, registration, profiles
│           ├── households/       # Households, members, invites, roles
│           ├── tasks/           # Tasks, comments, recurring rules
│           ├── calendar/        # Events, calendar views
│           ├── budget/          # Budget categories, spending
│           ├── receipts/        # Receipts, line items, allocations
│           ├── notifications/    # Notifications, reminders
│           ├── logging/          # Dashboard admin user model
│           └── core/             # Shared utilities, management commands
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── index.html
│   ├── public/
│   │   └── octopus.svg
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── types/                # TypeScript interfaces
│       ├── services/             # API client (axios)
│       ├── contexts/             # AuthContext, HouseholdContext
│       ├── hooks/                # Custom React hooks
│       ├── components/           # Shared UI components
│       ├── pages/                # Page-level components
│       ├── styles/               # Global styles
│       ├── utils/                # Helper functions
│       └── test/                 # Test utilities
├── docker-compose.yml             # PostgreSQL service
├── Justfile                       # Command runner recipes
├── run.py                         # Combined launcher script
└── README.md
```

---

## Environment Variables

Create `backend/.env` (copy from `backend/.env.example`):

```env
DEBUG=True
SECRET_KEY=your-secret-key-here
DB_NAME=openhome
DB_USER=openhome
DB_PASSWORD=openhome_dev_password
DB_HOST=localhost
DB_PORT=5433
JWT_SECRET_KEY=your-jwt-secret-here
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

---

## Known Limitations

- Calendar reads from the primary household only (not multi-household aware)
- Email notifications are not implemented (database notifications only)
- File uploads (avatars, receipts) require media storage configuration for production
- Dark mode is planned but not yet implemented
- Recurring task series editing UI is minimal

---

## License

MIT