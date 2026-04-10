# 📊 User Behavior Analytics Tracker

A full-stack web analytics system built with **Node.js, Express, MongoDB, and Chart.js**. Track user click events, page navigation patterns, scroll depth, and session behaviour — with a real-time admin dashboard showing interactive charts and data tables.

> Drop-in tracker script for any website. View all analytics in a dark-themed Chart.js dashboard.

---

## Features

| Feature | Description |
|---------|-------------|
| **Event Tracking** | Pageviews, clicks, scroll depth, navigation, exit events |
| **Session Management** | Groups events per visit, tracks duration, pages visited, entry/exit |
| **Real-time Dashboard** | Live activity feed, auto-refreshes every 10 seconds |
| **Interactive Charts** | Line chart (pageviews over time), bar chart (events breakdown), doughnut (device types) |
| **Top Pages Table** | Most visited pages with view counts and average time |
| **Click Heatmap Data** | Most clicked elements with tag, text, and page |
| **Device Analytics** | Browser, OS, device type breakdowns with bar charts |
| **Batch Event API** | Send multiple events in one request (used by the tracker script) |
| **REST API** | 9 analytics endpoints — queryable by time period (1, 7, 14, 30 days) |
| **Embeddable Tracker** | One `<script>` tag to add to any website |

---

## Project Structure

```
user-behavior-analytics/
│
├── src/
│   ├── server.js              # Express app entry point
│   ├── seed.js                # Generate 80 sessions of demo data
│   ├── models/
│   │   ├── Event.js           # Mongoose schema for all events
│   │   └── Session.js         # Mongoose schema for sessions
│   ├── routes/
│   │   ├── track.js           # POST /api/track, /api/track/batch
│   │   └── analytics.js       # GET /api/analytics/* (9 endpoints)
│   └── middleware/
│       └── parseUA.js         # User-agent parser (no external dep)
│
├── public/
│   ├── index.html             # Full Chart.js admin dashboard
│   └── tracker.js             # Embeddable client-side tracker
│
├── tests/
│   └── api.test.js            # Jest + Supertest test suite
│
├── .env.example               # Environment variable template
└── package.json
```

---

## Getting Started

### Prerequisites
- Node.js 16+
- MongoDB (local install **or** free MongoDB Atlas cloud account)

### Installation

```bash
# 1. Clone
git clone https://github.com/MayankGupta-2004/user-behavior-analytics.git
cd user-behavior-analytics

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env — set your MONGO_URI

# 4. Seed demo data (optional but recommended)
npm run seed

# 5. Start the server
npm start
```

Open **http://localhost:3000** to see the dashboard.

---

## MongoDB Setup Options

**Option A — Local MongoDB (free)**
```bash
# Install from mongodb.com/try/download/community
# Then in .env:
MONGO_URI=mongodb://localhost:27017/user-analytics
```

**Option B — MongoDB Atlas (free cloud, no install)**
1. Go to cloud.mongodb.com → create free account
2. Create a free M0 cluster
3. Click Connect → Drivers → copy the connection string
4. Paste in `.env`:
```
MONGO_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/user-analytics
```

---

## Dashboard

The dashboard at `http://localhost:3000` includes:

- **4 headline metrics** — events, sessions, unique visitors, avg session time (with % change vs previous period)
- **Pageviews over time** — line chart with filled area
- **Events breakdown** — bar chart by event type
- **Device types** — doughnut chart (desktop / mobile / tablet)
- **Top browsers & OS** — bar lists
- **Live activity feed** — auto-refreshes every 10 seconds
- **Top pages table** — views, unique sessions, avg time on page
- **Top clicked elements** — element tag, text, page
- **Recent sessions table** — with entry page, duration, device info

Period selector: Last 24h / 7 days / 14 days / 30 days

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/track` | Track a single event |
| `POST` | `/api/track/batch` | Track multiple events at once |
| `GET`  | `/api/analytics/overview` | Headline metrics |
| `GET`  | `/api/analytics/pageviews` | Pageviews by day |
| `GET`  | `/api/analytics/top-pages` | Most visited pages |
| `GET`  | `/api/analytics/events-breakdown` | Events by type |
| `GET`  | `/api/analytics/devices` | Browser/OS/device stats |
| `GET`  | `/api/analytics/sessions` | Recent sessions list |
| `GET`  | `/api/analytics/clicks` | Top clicked elements |
| `GET`  | `/api/analytics/scroll-depth` | Scroll depth per page |
| `GET`  | `/api/analytics/realtime` | Last 5 minutes of activity |
| `GET`  | `/api/health` | Server health check |

All analytics endpoints accept a `?days=7` query parameter (1–90).

---

## Embedding the Tracker

Add one line to any HTML page:

```html
<script src="http://localhost:3000/tracker.js" data-server="http://localhost:3000"></script>
```

The tracker automatically captures:
- Page views (on load and SPA navigation)
- Clicks (element tag, ID, text, coordinates)
- Scroll depth (at 25%, 50%, 75%, 100%)
- Exit events with time-on-page

Custom events:
```javascript
window.uba.track("purchase", { product: "Laptop", price: 45000 });
```

---

## Running Tests

```bash
npm test
```

---

## Tech Stack

- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Dashboard:** Chart.js 4, Vanilla JS
- **Security:** Helmet, CORS, rate limiting
- **Testing:** Jest, Supertest

---

## Author

**Mayank Gupta** — MCA @ Amity University | Backend Developer | AI/ML Engineer

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-blue?logo=linkedin)](https://linkedin.com/in/mayank-gupta-917768275)
[![GitHub](https://img.shields.io/badge/GitHub-Follow-black?logo=github)](https://github.com/MayankGupta-2004)

---

## License

MIT License
