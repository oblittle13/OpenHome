# OpenHome - Household Operations App
# Justfile for common development commands

set shell := ["pwsh", "-Command"]

# ─── Project Root ───────────────────────────────────────────
ROOT := justfile_directory()

# ─── Python / Backend ───────────────────────────────────────
VENV_DIR := ROOT + "/backend/.venv"
PYTHON := VENV_DIR + "/Scripts/python.exe"
BACKEND_DIR := ROOT + "/backend"
FRONTEND_DIR := ROOT + "/frontend"
RUNNER := ROOT + "/run.py"

# ─── Postgres via Docker ─────────────────────────────────────
DC := "docker compose"
DC_FILE := ROOT + "/docker-compose.yml"

# ─────────────────────────────────────────────────────────────
# DATABASE
# ─────────────────────────────────────────────────────────────

# Start Postgres via Docker Compose
db-up:
    echo "Starting Postgres..."
    docker compose -f "{{DC_FILE}}" up -d || docker-compose -f "{{DC_FILE}}" up -d
    echo "Waiting for Postgres to be ready..."
    For ($i=1; $i -le 10; $i++) { if (docker exec openhome_postgres pg_isready -U openhome 2>$null) { break }; Start-Sleep -Seconds 2 }
    just db-init

# Initialize Postgres: ensure role has proper schema access
db-init:
    echo "Initializing database..."
    docker exec openhome_postgres psql -U openhome -d openhome -c "GRANT ALL ON SCHEMA public TO openhome;" || true
    docker exec openhome_postgres psql -U openhome -d openhome -c "ALTER DATABASE openhome OWNER TO openhome;" || true

# Stop and remove Postgres container
db-down:
    echo "Stopping Postgres..."
    docker compose -f "{{DC_FILE}}" down || docker-compose -f "{{DC_FILE}}" down

# Run Django migrations
migrate:
    echo "Running migrations..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" migrate

# Create migrations for changed models
makemigrations package="":
    echo "Creating migrations..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" makemigrations {{package}}

# Reset database
reset-db:
    echo "Resetting database..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" flush --no-input
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" migrate

# ─────────────────────────────────────────────────────────────
# BACKEND
# ─────────────────────────────────────────────────────────────

# Install Python dependencies
install-backend:
    echo "Installing backend dependencies..."
    @if (!(Test-Path "{{VENV_DIR}}")) { python -m venv "{{VENV_DIR}}" }
    & "{{PYTHON}}" -m pip install --upgrade pip
    & "{{PYTHON}}" -m pip install -r "{{BACKEND_DIR}}/requirements.txt"

# Run Django development server
backend:
    echo "Starting Django backend..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" runserver 8000

# Create a dashboard superuser (username, password, staff, superuser)
create-dashboard-user username="openhome" password="openhome" is_staff="true" is_superuser="true":
    echo "Creating dashboard user..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" shell -c "from openhome.apps.logging.models import DashboardUser; DashboardUser.objects.create_superuser('{{username}}', '{{password}}'); print('Done.')"

# ─────────────────────────────────────────────────────────────
# FRONTEND
# ─────────────────────────────────────────────────────────────

# Install Node dependencies
install-frontend:
    echo "Installing frontend dependencies..."
    Set-Location "{{FRONTEND_DIR}}"; npm install

# Run React development server
frontend:
    echo "Starting React frontend..."
    npm run dev --prefix "{{FRONTEND_DIR}}"

# Build React for production
build-frontend:
    npm run build --prefix "{{FRONTEND_DIR}}"

# ─────────────────────────────────────────────────────────────
# DEVELOPMENT
# ─────────────────────────────────────────────────────────────

# Full setup from scratch
setup: install-backend install-frontend db-up migrate seed

# Start full dev environment
dev: install-frontend db-up migrate
    echo "Starting OpenHome dev environment..."
    & "{{PYTHON}}" "{{RUNNER}}"

# ─────────────────────────────────────────────────────────────
# TESTING
# ─────────────────────────────────────────────────────────────

# Run all tests
test: test-backend test-frontend

# Run backend tests with coverage
test-backend:
    echo "Running backend tests..."
    & "{{PYTHON}}" -m pytest "{{BACKEND_DIR}}" -v --tb=short

# Run frontend tests
test-frontend:
    echo "Running frontend tests..."
    npm test --prefix "{{FRONTEND_DIR}}"

# ─────────────────────────────────────────────────────────────
# COVERAGE
# ─────────────────────────────────────────────────────────────

# Generate backend coverage report
coverage:
    echo "Running coverage..."
    & "{{PYTHON}}" -m pytest "{{BACKEND_DIR}}" --cov={{BACKEND_DIR}}/openhome --cov-report=term-missing --cov-report=html:coverage_html
    if (Test-Path "coverage_html/index.html") { echo "Coverage report: coverage_html/index.html" }

# ─────────────────────────────────────────────────────────────
# LINTING & FORMATTING
# ─────────────────────────────────────────────────────────────

# Run all linters
lint: lint-backend lint-frontend

# Run backend linters
lint-backend:
    echo "Linting backend..."
    & "{{PYTHON}}" -m ruff check "{{BACKEND_DIR}}"

# Run frontend linters
lint-frontend:
    echo "Linting frontend..."
    npm run lint --prefix "{{FRONTEND_DIR}}"

# Format backend code
format-backend:
    echo "Formatting backend..."
    & "{{PYTHON}}" -m ruff check "{{BACKEND_DIR}}" --fix
    & "{{PYTHON}}" -m ruff format "{{BACKEND_DIR}}"

# Format frontend code
format-frontend:
    echo "Formatting frontend..."
    npm run format --prefix "{{FRONTEND_DIR}}"

# ─────────────────────────────────────────────────────────────
# TYPE CHECKING
# ─────────────────────────────────────────────────────────────

# Type check backend
typecheck-backend:
    echo "Type checking backend..."
    & "{{PYTHON}}" -m mypy "{{BACKEND_DIR}}/openhome" --ignore-missing-imports || true

# Type check frontend
typecheck-frontend:
    echo "Type checking frontend..."
    npm run typecheck --prefix "{{FRONTEND_DIR}}"

# Type check all
typecheck: typecheck-backend typecheck-frontend

# ─────────────────────────────────────────────────────────────
# SEED DATA
# ─────────────────────────────────────────────────────────────

# Seed the database with sample data
seed:
    echo "Seeding database..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" seed_data

# ─────────────────────────────────────────────────────────────
# NOTIFICATIONS
# ─────────────────────────────────────────────────────────────

# Process scheduled notifications and reminders
process-notifications:
    echo "Processing scheduled notifications..."
    & "{{PYTHON}}" "{{BACKEND_DIR}}/manage.py" process_notifications

# ─────────────────────────────────────────────────────────────
# DOCKER
# ─────────────────────────────────────────────────────────────

# Full Docker Compose up
docker-up:
    echo "Starting all services with Docker Compose..."
    docker compose -f "{{DC_FILE}}" up -d || docker-compose -f "{{DC_FILE}}" up -d

# Full Docker Compose down
docker-down:
    echo "Stopping all Docker Compose services..."
    docker compose -f "{{DC_FILE}}" down || docker-compose -f "{{DC_FILE}}" down

# ─────────────────────────────────────────────────────────────
# CLEANUP
# ─────────────────────────────────────────────────────────────

# Clean up Python cache files
clean-pycache:
    Remove-Item -Path "{{BACKEND_DIR}}/**/__pycache__" -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -Path "{{BACKEND_DIR}}/**/*.pyc" -Recurse -Force -ErrorAction SilentlyContinue

# Remove Python venv
clean-venv:
    if (Test-Path "{{VENV_DIR}}") { Remove-Item -Path "{{VENV_DIR}}" -Recurse -Force }

# Clean up Node modules
clean-node:
    if (Test-Path "{{FRONTEND_DIR}}/node_modules") { Remove-Item -Path "{{FRONTEND_DIR}}/node_modules" -Recurse -Force }

# Remove coverage reports
clean-coverage:
    if (Test-Path "coverage_html") { Remove-Item -Path "coverage_html" -Recurse -Force }
    if (Test-Path "{{BACKEND_DIR}}/coverage.xml") { Remove-Item -Path "{{BACKEND_DIR}}/coverage.xml" -Force }
    if (Test-Path "{{BACKEND_DIR}}/.coverage") { Remove-Item -Path "{{BACKEND_DIR}}/.coverage" -Force }

# Clean Docker volumes and containers
clean-docker:
    just docker-down
    docker volume ls -q --filter "name=postgres" | ForEach-Object { docker volume rm $_ 2>$null }
    echo "Docker volumes cleaned."

# Clean everything including Docker
clean: clean-pycache clean-venv clean-node clean-coverage clean-docker

# ─────────────────────────────────────────────────────────────
# FULL START
# ─────────────────────────────────────────────────────────────

# Complete startup from fresh clone: install deps, DB, run both servers
# Both servers run in this terminal and are force-stopped on ctrl-c
start: setup
    echo "Starting both servers..."
    & "{{PYTHON}}" "{{RUNNER}}"

# Kill backend server
kill-backend:
    Get-Process python -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*manage.py runserver*" } | Stop-Process -Force -ErrorAction SilentlyContinue

# ─────────────────────────────────────────────────────────────
# DEFAULT HELP
# ─────────────────────────────────────────────────────────────

# Show this help
default:
    @echo "OpenHome Development Commands"
    @echo ""
    @echo "Setup & Installation:"
    @echo "  just install-backend     Install Python dependencies"
    @echo "  just install-frontend    Install Node dependencies"
    @echo "  just setup               Full setup: deps + DB + migrations + seed"
    @echo ""
    @echo "Database:"
    @echo "  just db-up               Start Postgres (Docker)"
    @echo "  just db-down             Stop Postgres"
    @echo "  just migrate              Run Django migrations"
    @echo "  just makemigrations      Create migrations"
    @echo "  just reset-db            Reset database"
    @echo ""
    @echo "Development:"
    @echo "  just start               Full startup: deps + DB + both servers (Recommended)"
    @echo "  just dev                 Start both servers (requires deps installed)"
    @echo "  just backend             Start Django server"
    @echo "  just frontend            Start React dev server"
    @echo ""
    @echo "Testing:"
    @echo "  just test                Run all tests"
    @echo "  just test-backend        Run backend tests"
    @echo "  just test-frontend       Run frontend tests"
    @echo "  just coverage             Generate coverage report"
    @echo ""
    @echo "Quality:"
    @echo "  just lint                Run all linters"
    @echo "  just lint-backend         Run backend linters"
    @echo "  just lint-frontend        Run frontend linters"
    @echo "  just format-backend       Format backend code"
    @echo "  just format-frontend      Format frontend code"
    @echo "  just typecheck            Run all type checkers"
    @echo ""
    @echo "Data:"
    @echo "  just seed                Seed database with sample data"
    @echo "  just create-dashboard-user  Create a dashboard admin user"
    @echo "  just process-notifications Process scheduled notifications"
    @echo ""
    @echo "Cleanup:"
    @echo "  just clean               Clean all generated files"
