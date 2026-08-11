# TourGuard

TourGuard is a tourist safety platform. Users search a destination, TourGuard pulls
recent news about it, scores how risky it currently looks, blends that with
user-submitted incident reports and historical anomaly data, and shows a single
safety score — plus an SOS button that alerts admins in real time with the
user's live location.

---

## Contents

- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
  - [1. MongoDB](#1-mongodb)
  - [2. Backend](#2-backend)
  - [3. Frontend](#3-frontend)
  - [4. ML service (optional)](#4-ml-service-optional)
- [Environment variables](#environment-variables)
- [How a safety score is actually computed](#how-a-safety-score-is-actually-computed)
- [API reference](#api-reference)
- [Real-time events (Socket.IO)](#real-time-events-socketio)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

---

## Architecture

```
┌─────────────┐        REST + Socket.IO        ┌──────────────────┐
│  Frontend   │ ◀─────────────────────────────▶ │  Backend (Node)  │
│  React/Vite │                                  │  Express + Mongo │
└─────────────┘                                  └─────────┬────────┘
                                                             │
                              ┌──────────────────────────────┼───────────────────────────────┐
                              ▼                              ▼                                ▼
                     ┌────────────────┐            ┌──────────────────┐             ┌──────────────────┐
                     │  NewsData.io   │            │  ml-service       │             │  MongoDB          │
                     │  (news search) │            │  (FastAPI/Python) │◀───────────▶│  (also read       │
                     └────────────────┘            │  zero-shot model  │  direct     │  directly by      │
                                                     └──────────────────┘  connection │  ml-service for   │
                                                                                       │  anomaly stats)   │
                                                                                       └──────────────────┘
```

The backend is the only thing the frontend talks to. The ML service and the
news API are both optional dependencies the backend gracefully degrades
without — see [How a safety score is actually computed](#how-a-safety-score-is-actually-computed).

## Project structure

```
tourguard/
├── backend/               Express API + Socket.IO server
│   ├── config/            DB connection
│   ├── controllers/       Route handlers (destination, emergency, report, user, auth, history)
│   ├── middleware/        Auth (JWT), rate limiters, error handler
│   ├── models/            Mongoose schemas (Destination, RiskAnalysis, EmergencyAlert, ...)
│   ├── routes/            Express routers, one per resource
│   ├── services/          newsService, mlClient, riskEngine, geocodeService,
│   │                      notificationService, socketService
│   ├── utils/             DB seeding, admin creation, JWT helpers
│   └── server.js
├── frontend/               React + Vite SPA
│   └── src/
│       ├── pages/          Dashboard, Destination, AdminDashboard, History, Reports, Auth, Profile
│       ├── components/     Navbar, SOSButton, SafetyGauge, ProtectedRoute
│       ├── context/         AuthContext
│       ├── hooks/           useSocket
│       └── api/             axios instance
└── ml-service/              Optional Python/FastAPI microservice
    └── app.py               Zero-shot news classification + historical anomaly scoring
```

## Prerequisites

- Node.js ≥ 18
- MongoDB (local install or an Atlas connection string)
- Python ≥ 3.10 — only if you're running the optional ML service
- A free [NewsData.io](https://newsdata.io/) API key — only needed for live news;
  without it the app still runs, just with no news-driven signal

## Setup

### 1. MongoDB

Have an instance running locally, or grab a free connection string from
MongoDB Atlas.

### 2. Backend

```bash
cd backend
cp .env.example .env      # then fill in the values, see table below
npm install
npm run seed               # loads the starter destinations list + creates an admin user
npm run dev                 # http://localhost:5000
```

The seed script creates an admin login:

- **Email:** `admin@tourguard.local`
- **Password:** `ChangeMe123!`

Change this password after first login in a real deployment.

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

### 4. ML service (optional)

Skip this entirely if you're fine with the local heuristic fallback (see
below) — the app is fully functional without it. Only set it up if you want
real zero-shot classification instead:

```bash
cd ml-service
python -m venv venv
source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8001
```

First run downloads the `facebook/bart-large-mnli` model (~1.6GB) from
Hugging Face, so give it a minute. Then point the backend at it:

```
# backend/.env
ML_SERVICE_URL=http://localhost:8001
```

...and restart the backend so it picks up the new value — `.env` is not
hot-reloaded.

## Environment variables

### `backend/.env`

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✅ | Mongo connection string |
| `JWT_SECRET` | ✅ | Any long random string, used to sign auth tokens |
| `CLIENT_URL` | ✅ | Frontend origin, for CORS (`http://localhost:5173` in dev) |
| `PORT` | – | Backend port, defaults to `5000` |
| `NEWSDATA_API_KEY` | – | Enables live news fetching. Without it, news-driven risk is skipped (not faked) |
| `ML_SERVICE_URL` | – | Base URL of `ml-service` (e.g. `http://localhost:8001`). Leave **blank** unless you're actually running it — a set-but-unreachable URL causes every risk analysis to wait out a timeout before falling back |
| `ML_CLASSIFY_TIMEOUT_MS` | – | Timeout for the classify call, defaults to `6000` |

### `ml-service/.env` (optional)

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✅ (for anomaly endpoint) | Same Mongo instance as the backend — `ml-service` reads `RiskAnalysis` history directly |
| `ZERO_SHOT_MODEL` | – | Override the Hugging Face model, defaults to `facebook/bart-large-mnli` |

## How a safety score is actually computed

1. **`newsService.js`** fetches recent articles about the destination from
   NewsData.io (skipped if `NEWSDATA_API_KEY` is unset — returns no articles,
   not fake ones).
2. **`mlClient.js`** scores those articles for risk:
   - if `ML_SERVICE_URL` is set and reachable, it calls the FastAPI
     `ml-service`, which runs each article through `facebook/bart-large-mnli`
     (a zero-shot classifier) against six risk categories,
   - otherwise it falls back to a local keyword-weighted heuristic — the app
     never blocks on the ML service being present.
   - It also fetches an anomaly score (does the *current* risk level deviate
     from this destination's history?), which needs 5+ prior analyses to be
     meaningful.
3. **`riskEngine.js`** combines the news-risk score, the anomaly score, and
   a capped contribution from approved user-submitted incident reports into
   one `riskScore` (0–100), and `safetyScore = 100 - riskScore`.
4. If there's no real signal at all (no articles found, no anomaly history,
   no reports), the score is deliberately capped rather than allowed to read
   as a false "100% confirmed safe" — and the frontend shows a "limited
   data" notice in that case instead of hiding it.
5. The result is saved as a `RiskAnalysis` document (history) and cached on
   the `Destination` document (`latestSafetyScore`, etc.) for fast reads.

Searching for a destination not already in the database triggers
`geocodeService.js`, which does a live lookup against OpenStreetMap's free
Nominatim API and creates the destination on the fly — the seeded list in
`utils/seedDestinations.js` is just a warm-start set, not a hard limit on
what's searchable.

## API reference

All routes are prefixed with `/api`. Routes marked 🔒 require a valid JWT
(`Authorization: Bearer <token>`); 🔑 require the authenticated user to be an
admin.

### Auth — `/auth`
| Method | Path | Description |
|---|---|---|
| POST | `/register` | Create an account |
| POST | `/login` | Log in, returns a JWT |
| GET | `/me` 🔒 | Current user |
| POST | `/logout` 🔒 | Log out |

### Destinations — `/destinations`
| Method | Path | Description |
|---|---|---|
| GET | `/?search=` | Search by name/region/country; geocodes + creates on zero local matches |
| GET | `/nearby` | Nearby destinations by lat/lng |
| GET | `/:id` | Destination detail |
| POST | `/` 🔒🔑 | Create a destination manually |
| PUT | `/:id` 🔒🔑 | Update a destination |

### Risk — `/risk`
| Method | Path | Description |
|---|---|---|
| GET | `/:destinationId` | Latest cached risk analysis (no recompute) |
| POST | `/analyze/:destinationId` | Runs the full pipeline (news → ML/heuristic → risk engine), saves it, returns it |

### News — `/news`
| Method | Path | Description |
|---|---|---|
| GET | `/:destinationId` | Raw article list for a destination |
| POST | `/analyze/:destinationId` | Alias of the risk analyze endpoint |

### Reports — `/reports`
| Method | Path | Description |
|---|---|---|
| POST | `/` 🔒 | Submit an incident report |
| GET | `/destination/:destinationId` | Reports for a destination |
| GET | `/:id` | Single report |
| PUT | `/:id` 🔒 | Update your own report |
| DELETE | `/:id` 🔒 | Delete your own report |

### Emergency / SOS — `/emergency`  (all 🔒)
| Method | Path | Description |
|---|---|---|
| POST | `/sos` | Raise an SOS alert with current location |
| GET | `/my-alerts` | Your alerts (there's at most one active at a time) |
| GET | `/:id` | Single alert (owner or admin only) |
| PATCH | `/:id/resolve` | Resolve your own alert — **deletes it** |
| PATCH | `/:id/acknowledge` 🔑 | Admin acknowledges an alert |

> There's no `status` field on alerts. Existence in the database *is* the
> "active" state; `acknowledgedAt` distinguishes acknowledged vs. not.
> Resolving — by either the alert's owner or an admin — deletes the document
> rather than marking it closed, so there's no resolved-alert history kept.

### Admin — `/admin` (all 🔒🔑)
| Method | Path | Description |
|---|---|---|
| GET | `/reports` | All incident reports, pending review |
| PATCH | `/reports/:id/approve` | Approve a report (factors into risk scoring) |
| PATCH | `/reports/:id/reject` | Reject a report |
| GET | `/emergencies?acknowledged=true\|false` | All open SOS alerts, optionally filtered |
| PATCH | `/emergencies/:id/acknowledge` | Acknowledge an alert |
| PATCH | `/emergencies/:id/resolve` | Resolve (delete) any alert |

### Users — `/users` (all 🔒)
| Method | Path | Description |
|---|---|---|
| GET | `/profile` | Your profile |
| PUT | `/profile` | Update your profile |
| GET | `/history` | Your past destination analyses |
| DELETE | `/history` | Clear all history |
| DELETE | `/history/:id` | Delete one history entry |

## Real-time events (Socket.IO)

Emitted by `notificationService.js` / `socketService.js`:

| Event | Audience | When |
|---|---|---|
| `sos:created` | Admins | A user raises an SOS |
| `sos:acknowledged` | Admins + the alert's owner | An admin acknowledges it |
| `sos:resolved` | Admins + the alert's owner | Either the owner or an admin resolves it (fired just before the record is deleted) |

## Troubleshooting

**`ECONNREFUSED` on `ML_SERVICE_URL` in the backend logs** — nothing is
listening on that port. Confirm `ml-service` is actually running (check its
terminal for `Uvicorn running on http://0.0.0.0:<port>`), that the port in
`ML_SERVICE_URL` matches what you passed to `uvicorn --port`, and that you
restarted the backend after editing `.env` (it doesn't hot-reload). If both
processes are in different environments (e.g. one in WSL2, one in native
Windows, or one in Docker), `localhost` won't mean the same thing to both —
use the actual reachable IP instead.

**Every analysis takes 15+ seconds** — usually `ML_SERVICE_URL` is set but
pointing at a service that isn't actually reachable, so every request waits
out the full timeout before falling back to the heuristic. Either get the ML
service running and reachable, or clear `ML_SERVICE_URL` entirely so the
backend skips the network call and uses the (fast) heuristic directly.

**Search returns nothing for a place you know exists** — the local DB check
comes first, then a live geocode lookup. If the geocode lookup also fails,
either OpenStreetMap's Nominatim is being rate-limited (it's a free, ~1
req/sec service) or the query is too ambiguous for it to resolve.

## Known limitations

- Resolved SOS alerts are deleted, not archived — there's no admin-facing
  audit trail of past emergencies or response times. If you need that later,
  the usual fix is a separate append-only log written at resolve time,
  kept even after the working alert record is deleted.
- The zero-shot classifier is a general-purpose NLI model repurposed for
  this task, not one trained on labeled tourist-safety data — treat its
  category calls as a reasonable heuristic, not ground truth.
- Nominatim's free geocoding tier is rate-limited; fine for development, not
  meant for meaningful production traffic without switching to a paid
  geocoder.