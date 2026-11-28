# Krishi Karya

Krishi Karya is an agricultural procurement platform that connects farmers with retail buyers. It combines a bilingual web interface and marketplace with a FastAPI backend for accounts, produce listings, orders, farmer matching, notifications, and crop-analysis features.

## Features

- English and Hindi interface with responsive layouts and light/dark themes
- Produce marketplace with search, filters, and a persistent shopping cart
- Farmer, retailer, and admin dashboards
- REST API for authentication, listings, orders, and notifications
- Crop-analysis and demand-forecasting endpoints
- PostgreSQL storage

## Project layout

```text
.
├── backend/       # FastAPI application
├── database/      # PostgreSQL schema, seed data, and setup notes
├── datasets/      # Sample inspection assets
├── frontend/      # Static web app and dashboards
├── ml_training/   # Model training scripts, reports, and sample data
├── index.html     # Project landing page
└── index_full.txt
```

## Requirements

- Python 3.11 or newer
- PostgreSQL 14 or newer
- A modern browser

## Run locally

### 1. Set up the database

Create a PostgreSQL database and apply the schema and sample data from the repository root:

```bash
createdb krishikarya
psql -d krishikarya -f database/schema.sql
psql -d krishikarya -f database/seed.sql
```

See [database/README.md](database/README.md) for additional database notes.

### 2. Configure and run the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source .venv/bin/activate
```

Install dependencies, create your local environment file, and start the API:

```bash
pip install -r requirements.txt
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

Update `DATABASE_URL` in `backend/.env` to match your PostgreSQL credentials. Set a unique `SECRET_KEY` before using the application beyond local development.

```bash
uvicorn main:app --reload --port 8001
```

The backend creates its SQLAlchemy tables at startup. The SQL schema and seed scripts are also available for initializing the database directly.

- API documentation: <http://localhost:8001/docs>
- Alternative API documentation: <http://localhost:8001/redoc>
- Health check: <http://localhost:8001/health>

### 3. Run the frontend

From the repository root, serve the static frontend:

```bash
python -m http.server 5500 --directory frontend
```

Open <http://localhost:5500>. The frontend uses the backend at `http://localhost:8001`; if you change the API port, update the frontend API URL and the backend's `CORS_ORIGINS` setting accordingly.

## AI endpoints

The standard `/api/v1/ai/analyze` route currently returns demo analysis results; it does not run trained inference. The trained-model proxy endpoints (`/api/v1/ai/quality-grading`, `POST /api/v1/ai/demand-forecast`, and `/api/v1/ai/models-health`) require a separate model service. Configure its URL with `AI_MODEL_SERVICE_URL` in `backend/.env` and run that service separately.

## Main API routes

All application routes use the `/api/v1` prefix. Interactive, up-to-date endpoint documentation is available at <http://localhost:8001/docs>.

- `/auth` — registration, login, and user profile
- `/produce` — browse and manage produce listings
- `/farmers` — farmer profiles
- `/orders` — order management
- `/ai` — crop analysis, forecasting, matching, and model-service endpoints
- `/notifications` — user notifications
- `/contact` — contact form submissions
- `/admin` — administrative functions

## Model training

Training scripts and generated reports are in `ml_training/`. Install the training dependencies from the project directory:

```bash
pip install -r ml_training/requirements.txt
```

The training scripts may require crop-image datasets that are not included in this repository. Large dataset ZIP archives were intentionally excluded from the GitHub push; provide the relevant datasets separately when training.

## Configuration

The backend reads settings from `backend/.env`. Common settings include:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `SECRET_KEY` | JWT signing secret |
| `ALGORITHM` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access-token lifetime |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `AI_MODEL_SERVICE_URL` | Base URL for the separate trained-model service |
| `AI_MODEL_SERVICE_TIMEOUT` | Timeout for model-service requests |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Optional email delivery settings |

Never commit `.env` files or production credentials.
