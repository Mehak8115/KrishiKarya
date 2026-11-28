# Krishi Karya 🌾

**AI-enabled agricultural procurement** — connecting Indian farms directly with retail buyers.

## Project Structure

```
krishi-karya-website_claude/
├── frontend/               # Static SPA (HTML + CSS + ES Modules)
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js          # Router, state, render loop
│       ├── data.js         # Produce data + mock AI analysis
│       ├── i18n.js         # English / Hindi strings
│       ├── icons.js        # SVG icon map
│       ├── views/          # Page components
│       └── components/     # Header, footer, modal, toast
├── backend/                # FastAPI REST API
│   ├── main.py
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── config.py
│       ├── database.py
│       ├── models/         # SQLAlchemy ORM models
│       ├── schemas/        # Pydantic request/response schemas
│       └── routers/        # Route handlers
└── database/
    ├── schema.sql          # PostgreSQL DDL
    ├── seed.sql            # Sample data (14 farmers + produce)
    └── README.md
```

---

## Quick Start

### Frontend (standalone — no backend needed)

Open `frontend/index.html` directly in any modern browser, **or** serve it locally:

```bash
# Python
python -m http.server 6001 --directory frontend

# Node.js
npx serve frontend
```

Then visit `http://localhost:6001`.

The frontend works completely offline using local mock data. When the backend is running, it calls the API at `http://localhost:6002`.

---

### Backend (FastAPI)

**Prerequisites:** Python 3.11+, PostgreSQL 14+

```bash
cd backend

# 1. Create and activate virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
source venv/bin/activate     # macOS / Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
copy .env.example .env       # Windows
cp .env.example .env         # macOS / Linux
# Edit .env with your DB credentials

# 4. Start the server
uvicorn main:app --reload --port 6002
```

Port 6000 is blocked by Chromium browsers (`ERR_UNSAFE_PORT`), so browser clients use port 6002. To also expose the API on port 6000 for non-browser clients, start a second server with `uvicorn main:app --reload --port 6000`.

**API docs:** http://localhost:6002/docs  
**Health check:** http://localhost:6002/health

---

### Database (PostgreSQL)

```bash
# Create database
createdb krishikarya

# Run schema
psql -d krishikarya -f database/schema.sql

# Seed sample data
psql -d krishikarya -f database/seed.sql
```

See `database/README.md` for full details and Alembic migration setup.

---

## API Endpoints

| Method | Path                        | Description                  |
|--------|-----------------------------|------------------------------|
| POST   | /api/v1/auth/register       | Register new user            |
| POST   | /api/v1/auth/login          | Login, returns JWT           |
| GET    | /api/v1/produce             | List produce (filterable)    |
| GET    | /api/v1/produce/{id}        | Get single listing           |
| POST   | /api/v1/produce             | Create listing               |
| PUT    | /api/v1/produce/{id}        | Update listing               |
| DELETE | /api/v1/produce/{id}        | Soft-delete listing          |
| GET    | /api/v1/farmers             | List farmers                 |
| GET    | /api/v1/farmers/{id}        | Get farmer profile           |
| POST   | /api/v1/farmers             | Register farmer              |
| GET    | /api/v1/orders              | List my orders (auth)        |
| POST   | /api/v1/orders              | Place order (auth)           |
| GET    | /api/v1/orders/{id}         | Get order (auth)             |
| PUT    | /api/v1/orders/{id}/status  | Update order status (auth)   |
| POST   | /api/v1/ai/analyze          | AI crop analysis (multipart) |
| POST   | /api/v1/contact             | Submit contact message       |

---

## Features

- **Bilingual** — English and Hindi, switchable at runtime
- **Dark / light mode** — respects OS preference, manual toggle
- **Marketplace** — filter by category, location, grade; sort by price or grade
- **Cart** — persisted in `localStorage`, quantity controls, order summary
- **AI Tools** — Dashboard disease, ripeness, and quality analysis using locally loaded image models; the produce classifier has 28 trained crop labels, while ripeness stages are trained only for apples, bananas, mangoes, oranges, and tomatoes. Unsupported crops are identified when possible, but no ripeness stage is guessed. The disease classifier has 45.39% held-out accuracy; low-confidence results withhold diagnosis and show the leading class only as a possible finding. For isolated single-item close-ups, an experimental local color-contrast heuristic estimates visible discoloration, not validated disease area; its Low/Moderate/High bands are not agronomic severity grades. Multi-item or poorly segmented photos return no estimate. Spread-risk guidance is precautionary. Results are indicative and should be checked manually.
- **Responsive** — mobile-first, works from 320 px upward
- **Accessible** — semantic HTML, keyboard navigation, `aria` labels, focus rings, reduced-motion support
