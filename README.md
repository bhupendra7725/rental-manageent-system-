# LedgerRent — Rental Management System

Full-stack rental operations platform built with Node.js, Express.js, MongoDB (Mongoose), and React (Vite + Tailwind CSS).

## Workspace Layout

- `backend/` — Express MVC API with Mongoose schemas, RBAC middleware, GeoJSON `2dsphere` search, PDFKit lease/receipt generators, `node-cron` overdue/reminder job, and allowlisted Database Explorer.
  - `config/db.js` — retry/backoff connection & graceful `SIGINT`/`SIGTERM` shutdown
  - `models/` — `User`, `Property`, `Lease`, `Payment`, `MaintenanceTicket`, `Report`, `AuditLog`
  - `middleware/` — `auth.js` (`protect`, `authorizeRoles`), `errorHandler.js`
  - `controllers/` — domain controllers for auth, properties, admin, leases, payments, maintenance, reports, analytics
  - `routes/` — REST endpoints mounted under `/api/*`
  - `jobs/overdueReminderJob.js` — daily `node-cron` overdue payment & reminder scanner
  - `utils/` — `apiError.js`, `audit.js`, `csv.js`, `jwt.js`, `pdfGenerator.js`, `validators.js`
  - `seed.js` — idempotent seed script for admin, landlord, tenant, geo-located properties, lease, payments, ticket, and report
  - `server.js` — Express server entry point
- `frontend/` — React + Vite + Tailwind CSS client (`src/api/`, `src/components/`, `src/layouts/`, `src/pages/`, `src/utils/`).
- Root `src/` — wired directly to `frontend/src/` so the workspace preview server runs cleanly on port `3000`. When `/api/health` is unreachable (no MongoDB/Express attached), the UI seamlessly runs against an interactive in-memory preview store mirroring all 7 collections, geo search, verification queue, live DB Explorer, and audit logging.

---

## Startup Commands

### 1. Configure & Start Backend (Express + MongoDB)

```bash
cd backend
cp .env.example .env
# Edit .env and set MONGO_URI, JWT_SECRET, and SEED_*_PASSWORD values
npm install
npm run seed
npm run dev
```

The API listens on `http://localhost:5000` (health check: `GET /api/health`).

### 2. Start Frontend (Standalone or Root Preview)

From the workspace root (proxies `/api` to `http://localhost:5000`):

```bash
npm install
npm run dev
```

Or inside `frontend/`:

```bash
cd frontend
npm install
npm run dev
```

---

## End-to-End API Verification (`curl`)

First obtain JWT tokens for a landlord and an admin using the credentials configured in `backend/.env`:

```bash
export LANDLORD_TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"landlord@ledgerrent.local","password":"YOUR_LANDLORD_PASSWORD"}' \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token);")

export ADMIN_TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@ledgerrent.local","password":"YOUR_ADMIN_PASSWORD"}' \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token);")
```

### (a) Create Property (defaults to `isVerified: false`)

```bash
export PROP_ID=$(curl -s -X POST http://localhost:5000/api/properties \
  -H "Authorization: Bearer $LANDLORD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Rincon Hill Corner Loft",
    "description": "High-ceiling corner loft near Embarcadero transit.",
    "address": {
      "street": "455 Main St #8C",
      "neighborhood": "Rincon Hill",
      "city": "San Francisco",
      "state": "CA",
      "postalCode": "94105"
    },
    "location": {
      "type": "Point",
      "coordinates": [-122.3912, 37.7879]
    },
    "propertyType": "loft",
    "furnishing": "semi-furnished",
    "rent": 3650,
    "deposit": 3650,
    "bedrooms": 1,
    "bathrooms": 1,
    "areaSqFt": 860,
    "amenities": ["parking", "gym", "wifi"]
  }' | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.data._id);")

echo "Created Property ID: $PROP_ID"
```

### (b) Confirm Entry in DB Explorer & Audit Logs (Admin Only)

```bash
curl -s "http://localhost:5000/api/admin/db-explorer/properties?q=Rincon" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | head -c 800

curl -s "http://localhost:5000/api/admin/db-explorer/auditlogs?q=Rincon" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | head -c 800

# Optional CSV / JSON export
curl -s "http://localhost:5000/api/admin/db-explorer/properties?export=csv" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -o properties-export.csv
```

### (c) Admin Verify Property (`PATCH /api/admin/properties/:id/verify`)

```bash
curl -s -X PATCH "http://localhost:5000/api/admin/properties/${PROP_ID}/verify" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "verified",
    "note": "Ownership deed and coordinates confirmed."
  }'
```

### (d) Public Geo-Radius Search (`GET /api/properties/search`)

Only listings with `isVerified: true` and `isAvailable: true` are returned:

```bash
curl -s "http://localhost:5000/api/properties/search?lat=37.7850&lng=-122.4000&radius=5&minRent=2000&maxRent=4500&propertyType=loft&amenities=gym,wifi&sortBy=rent_asc&page=1&limit=10"
```

---

## PDF Generation & Scheduled Jobs

- Lease agreement PDF: `GET /api/leases/:id/pdf` (Bearer JWT required)
- Rent receipt PDF: `GET /api/payments/:id/receipt` (Bearer JWT required)
- Manual overdue scan trigger (Admin only): `POST /api/admin/jobs/overdue-scan`
- Aggregation analytics: `GET /api/analytics/summary`
