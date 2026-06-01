# Politicians 🗳️

**India's candidate discovery platform.** Discover every election candidate, see verified achievements and controversies, contribute real information – and vote with confidence.

---

## Features

| Feature | Description |
|---|---|
| **Search & filter** | Search by name, constituency, state, party; filter by historical wins; sort by ranking, rating, or name |
| **Candidate profiles** | Background, education, career, criminal cases, declared assets, win margins |
| **Community reviews** | Star ratings + text; upvote/downvote; flag inappropriate content |
| **Article submissions** | Share news links from a trusted-domain whitelist (25+ sources); moderation queue |
| **AI sentiment badge** | Periodic scraping of web results → HuggingFace sentiment analysis → Positive / Neutral / Negative |
| **Ranking score** | 60% user rating + 40% AI sentiment score, displayed out of 10 |
| **Authentication** | Email/password + Google OAuth (JWT) |
| **Admin panel** | Moderate flagged content, manage articles, create candidates, trigger sentiment refresh |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js · Express · PostgreSQL · Redis |
| **Frontend** | React 18 · Vite · Tailwind CSS |
| **AI / Scraping** | Hugging Face inference API · SerpAPI (or DuckDuckGo fallback) |
| **Auth** | JWT · bcrypt · Google OAuth 2.0 |
| **Infrastructure** | Docker Compose |

---

## Quick Start (Docker)

```bash
# 1. Clone and enter the project
git clone <repo-url> && cd politics

# 2. Copy and edit environment variables
cp backend/.env.example backend/.env
# Edit backend/.env – set JWT_SECRET, and optionally SERPAPI_KEY + HUGGINGFACE_API_KEY

# 3. Start all services
docker compose up --build

# App runs at:
#   Frontend → http://localhost:3000
#   API      → http://localhost:4000/api
#   Postgres → localhost:5432
#   Redis    → localhost:6379
```

---

## Local Development (without Docker)

### Prerequisites
- Node.js ≥ 20
- PostgreSQL ≥ 14
- Redis ≥ 7

### Backend

```bash
cd backend
cp ../.env.example .env      # edit DATABASE_URL, REDIS_URL, JWT_SECRET
npm install
# Apply schema + seed data
node ../scripts/seed.js
npm run dev                  # starts on :4000 with nodemon
```

### Frontend

```bash
cd frontend
npm install
npm run dev                  # starts on :3000
```

### Default admin account (after seeding)

```
Email:    admin@politicians.app
Password: admin1234
```

---

## Importing real candidate data

```bash
# Download a CSV from ECI / MyNeta, then:
node scripts/import-csv.js path/to/candidates.csv
```

**Required CSV columns** (header row must match exactly):

```
name, party, constituency, state, district, total_wins, win_margin,
profile_picture, education, career, family, criminal_cases, assets_cr,
political_views, achievements
```

---

## API Keys (optional)

| Key | Where to get | Feature enabled |
|---|---|---|
| `SERPAPI_KEY` | https://serpapi.com | Accurate web scraping for AI sentiment |
| `HUGGINGFACE_API_KEY` | https://huggingface.co/settings/tokens | HuggingFace sentiment model (`cardiffnlp/twitter-roberta-base-sentiment-latest`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google Cloud Console → OAuth 2.0 | Google sign-in |

Without these keys, the app still works: sentiment analysis falls back to a keyword-based engine, Google OAuth is disabled, and SerpAPI scraping falls back to DuckDuckGo.

---

## API Documentation

OpenAPI 3.1 spec: [`backend/openapi.yaml`](backend/openapi.yaml)

Quick reference:

```
GET  /api/candidates          – search/filter candidates
GET  /api/candidates/filters  – states & parties for dropdowns
GET  /api/candidates/:id      – full candidate profile
POST /api/candidates          – create (admin)

GET  /api/candidates/:id/reviews      – list reviews
POST /api/candidates/:id/reviews      – submit review (auth)
PUT  /api/reviews/:id/vote            – upvote/downvote (auth)
POST /api/reviews/:id/flag            – flag (auth)

GET  /api/candidates/:id/articles     – list approved articles
POST /api/candidates/:id/articles     – submit article URL (auth)
PUT  /api/articles/:id/vote           – upvote/downvote (auth)

POST /api/auth/register    – register
POST /api/auth/login       – login
GET  /api/auth/me          – current user (auth)
POST /api/auth/google      – Google OAuth exchange

GET  /api/admin/flagged          – flagged content (admin)
GET  /api/admin/stats            – platform stats (admin)
POST /api/admin/articles/:id/approve
POST /api/admin/articles/:id/reject
DELETE /api/admin/reviews/:id
POST /api/admin/sentiment/refresh/:id
GET  /api/admin/users
POST /api/admin/users/:id/make-admin
```

---

## Database Schema

| Table | Purpose |
|---|---|
| `candidates` | Candidate profiles with scores |
| `users` | Registered users (email/Google auth) |
| `reviews` | User ratings and text reviews |
| `review_votes` | Upvote/downvote records per user |
| `review_flags` | Flag records per user |
| `articles` | Submitted news article links |
| `article_votes` | Upvote/downvote records per user |
| `article_flags` | Flag records per user |
| `trusted_domains` | Whitelist of accepted article domains |
| `sentiment_cache` | Cached AI sentiment snippets per candidate |

---

## Ranking & Sentiment Formula

```
user_rating_score = avg_rating × 2        # maps 0–5 → 0–10
sentiment_score   = (% positive results) × 10

ranking_score = (user_rating_score × 0.6) + (sentiment_score × 0.4)
```

**Sentiment badge:**
- **Positive** → AI sentiment positive AND user rating > 3.5
- **Negative** → AI sentiment negative OR user rating < 2.5
- **Neutral** → everything else

Sentiment is refreshed every 48 hours (cron, runs daily at 02:00) for the 10 most-reviewed candidates needing an update.

---

## Project Structure

```
politics/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── .env.example
│   ├── openapi.yaml
│   └── src/
│       ├── index.js              ← Express app entry
│       ├── db/
│       │   ├── schema.sql        ← PostgreSQL schema + migrations
│       │   └── index.js          ← pg Pool
│       ├── routes/
│       │   ├── candidates.js
│       │   ├── auth.js
│       │   ├── reviews.js
│       │   ├── articles.js
│       │   └── admin.js
│       ├── middleware/
│       │   └── auth.js           ← JWT middleware
│       ├── services/
│       │   └── sentiment.js      ← AI scraping + analysis
│       ├── jobs/
│       │   └── sentimentRefresh.js ← cron job
│       └── utils/
│           └── trusted_domains.js
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── App.jsx
│       ├── api/index.js
│       ├── context/AuthContext.jsx
│       ├── pages/
│       │   ├── Home.jsx
│       │   ├── Search.jsx
│       │   ├── CandidateProfile.jsx
│       │   ├── About.jsx
│       │   ├── Login.jsx
│       │   ├── Register.jsx
│       │   └── Admin.jsx
│       └── components/
│           ├── Navbar.jsx
│           ├── CandidateCard.jsx
│           ├── SentimentBadge.jsx
│           ├── StarRating.jsx
│           ├── ReviewForm.jsx
│           ├── ReviewList.jsx
│           ├── ArticleForm.jsx
│           └── ArticleList.jsx
└── scripts/
    ├── seed.js
    ├── seed.sql          ← 6 sample candidates (demo)
    └── import-csv.js
```

---

## Contributing

Pull requests welcome. Please keep articles to the trusted-domain whitelist and ensure any data additions come from public, verifiable sources only.

---

*Built to empower informed voters across India.*
