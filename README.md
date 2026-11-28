# Krishi Karya

Krishi Karya is an agricultural procurement platform that connects farmers with retail buyers. It combines a bilingual marketplace and role-based dashboards with a FastAPI backend, PostgreSQL database, and locally loaded machine-learning models.

## Features

- Farmer, retailer, and admin experiences
- English/Hindi interface, responsive layouts, and light/dark themes
- Searchable produce marketplace, cart, and order management
- Farmer matching, notifications, and administrative tools
- Image-based produce, disease, ripeness, and quality analysis
- Demand forecasting

## Project structure

```text
.
├── backend/
│   ├── app/
│   │   ├── ml_models/       # Trained model weights and metadata
│   │   ├── models/          # SQLAlchemy models
│   │   ├── routers/         # FastAPI route handlers
│   │   └── schemas/         # API request/response schemas
│   ├── tests/
│   ├── main.py
│   └── requirements.txt
├── database/                # PostgreSQL schema, sample data, setup notes
├── datasets/                # Sample inspection images and data
├── frontend/                # Static HTML, CSS, and JavaScript app
├── ml_training/             # Training scripts, reports, and sample data
├── README.md
└── index.html
```

## Requirements

- Python 3.11 or newer
- PostgreSQL 14 or newer
- A modern browser

The frontend is static HTML/CSS/JavaScript and does not require Node.js. The backend loads the trained models from `backend/app/ml_models`; a separate AI server is not required.

## Local ports and URLs

| Service | Port | URL |
| --- | ---: | --- |
| Frontend development server | 6001 | <http://localhost:6001> |
| FastAPI backend | 6002 | <http://localhost:6002> |
| PostgreSQL (default) | 5432 | `localhost:5432` |
| Interactive API docs | 6002 | <http://localhost:6002/docs> |
| Alternative API docs | 6002 | <http://localhost:6002/redoc> |
| Backend health check | 6002 | <http://localhost:6002/health> |

The API is served under `/api/v1`. Port `6000` is avoided because some browsers block it.

## Run locally

### 1. Create and initialize the database

Start PostgreSQL, then run these commands from the repository root:

```bash
createdb krishikarya
psql -d krishikarya -f database/schema.sql
psql -d krishikarya -f database/seed.sql
```

The seed file contains sample records. Review it before using the data outside local development. For more database details, see [database/README.md](database/README.md).

The backend also creates missing SQLAlchemy tables at startup, but the schema and seed commands above are needed if you want the sample data.

### 2. Configure and start the backend

Create a virtual environment and install the backend dependencies:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

On macOS/Linux, activate the environment and copy the settings file with:

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set `DATABASE_URL` to your PostgreSQL credentials. Replace `SECRET_KEY` with a unique random value; never use the example secret in production.

From the `backend` directory, start the API:

```bash
uvicorn main:app --reload --port 6002
```

Keep this terminal open while using the app. The API docs are at <http://localhost:6002/docs>.

### 3. Start the frontend

From the repository root, open a second terminal and run:

```bash
python -m http.server 6001 --directory frontend
```

Open <http://localhost:6001>. The frontend calls the API at `http://localhost:6002`. If you change either port, update the API URL used by the frontend and the `CORS_ORIGINS` setting in `backend/.env`.

## Configuration

The backend reads `backend/.env`. The supplied `backend/.env.example` contains local-development defaults.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL, using the `postgresql+asyncpg` driver |
| `SECRET_KEY` | Secret used to sign authentication tokens |
| `ALGORITHM` | JWT signing algorithm (default: `HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Authentication token lifetime |
| `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API; includes ports `6001` and `5500` by default |

Do not commit `.env` files, production credentials, or other secrets.

## API overview

All paths below are prefixed with `/api/v1`. The interactive API documentation at <http://localhost:6002/docs> is the source of truth for request and response schemas.

| Route group | Main operations |
| --- | --- |
| `/auth` | Register, log in, and retrieve the authenticated user |
| `/produce` | List, search, create, update, and remove produce listings; retrieve the current farmer's listings |
| `/farmers` | List and retrieve farmer profiles; create or update the current user's profile |
| `/orders` | Create and retrieve orders; update order status |
| `/ai` | Analyze crop images, view inspection history, forecast demand, and match farmers |
| `/notifications` | List notifications, get unread count, and mark notifications read |
| `/admin` | Platform statistics and administrative user, produce, and AI inspection tools |
| `/contact` | Submit a contact message |

Useful endpoints include:

- `GET /health`
- `POST /api/v1/ai/analyze` — submit a JPG/PNG image with a `tool` form field (`disease`, `ripeness`, or `quality`)
- `POST /api/v1/ai/analyze-all` — run available image analyses together
- `GET /api/v1/ai/demand-forecast` — request a demand forecast
- `GET /api/v1/ai/match-farmers` — find matching produce listings

Image-analysis uploads accept JPG and PNG files up to 8 MB.

## AI models and limitations

The FastAPI application loads model files from `backend/app/ml_models` during startup. The repository includes trained weights for produce identification, disease detection, ripeness detection, quality grading, and demand forecasting. The image-analysis endpoints use these local models; no separately hosted AI service is needed.

Model results are estimates, not agricultural diagnoses or guaranteed market forecasts. In particular:

- The disease model's reported held-out accuracy is 45.39%; treat its output as a screening aid and verify findings manually.
- Ripeness classes cover apples, bananas, mangoes, oranges, and tomatoes. The model should not guess a ripeness stage for unsupported crops.
- Demand forecasting was trained on synthetic data; real-world performance may differ.
- Quality grades and any visible-discoloration estimates are indicative, not validated agronomic severity or grading measurements.

## Model training

Training scripts are under `ml_training/`. Create a separate training environment from the repository root and install its dependencies:

```bash
python -m venv .venv-training
```

```powershell
# Windows PowerShell
.venv-training\Scripts\Activate.ps1
```

```bash
# macOS/Linux
source .venv-training/bin/activate
```

```bash
python -m pip install -r ml_training/requirements.txt
```

To rebuild the demand forecasting model using the included training dataset, run this from the repository root:

```bash
python ml_training/demand_forecasting/train.py
```

The script saves the model under `backend/app/ml_models/demand_forecasting/` for the backend to load on startup.

The training scripts for image models require their corresponding crop-image datasets. Large dataset ZIP archives are not stored in this repository because of GitHub's file-size limits; obtain the required datasets separately before training. The committed model weights are sufficient to run the backend's inference endpoints without retraining.

## Tests

The test files are in `backend/tests`. Install `pytest` in the backend environment if needed, then run:

```bash
cd backend
python -m pip install pytest
python -m pytest tests -q
```

## License

No license file is currently included. Add a license before redistributing this project if you intend to grant reuse rights.
