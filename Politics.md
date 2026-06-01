
---

## Prompt for Claude Code

**Project Name:** Politicians  
**Goal:** Build a full‑stack web app that helps Indian voters discover and evaluate local election candidates. Users can search candidates by location (constituency), party, and historical wins. The app pulls public candidate data, displays detailed profiles, allows collaborative contributions (articles, reviews, ratings), and provides an AI‑informed ranking/sentiment indicator.

---

### 1. Core User Functionalities

- **Search & Filter**  
  - Search by **location** (state, district, constituency – starting with India).  
  - Filter by **political party**.  
  - Filter by **historical wins** (e.g., number of times won, consecutive wins).  
  - Filter by Election year

- **Candidate Profile Page** (for each politician)  
  - Name, Party, Current Win Margin, Constituency won.  
  - Profile picture.  
  - Background (education, career, family, etc.).  
  - Ranking (overall score out of 10 or 5 stars, plus a “sentiment badge”: Positive / Neutral / Negative).  
  - Political views (ideology, key stances).  
  - Achievements (laws passed, development work, awards).  

- **Collaborative Content** (users can add)  
  - Share **publicly available articles** (news, government reports, fact‑checks).  
  - Write a **review** (text + rating out of 5).  
  - Upvote / downvote existing reviews or article links.  
  - Report inappropriate content.  

- **Source Validation** (for articles)  
  - System should only accept URLs from a predefined whitelist of trusted domains (e.g., `thehindu.com`, `indianexpress.com`, `bbc.com`, government sites like `eci.gov.in`, fact‑checking sites).  
  - Alternatively, use a simple moderation queue: new links are marked “pending” until validated by an admin or trusted user.  
  - Check that the URL is accessible (HTTP 200) and not a known fake/news source.  

- **Ranking & Sentiment Indicator**  
  - **User review score** – average rating from user reviews.  
  - **AI internet scraper** – periodically scrapes search results (news, blogs, social media) for the candidate’s name + constituency, runs sentiment analysis (positive/neutral/negative).  
  - Combine both into a **final sentiment badge** and a **ranking score** (e.g., 60% user rating + 40% AI sentiment).  
  - Show a small icon / color indicator (green = positive, grey = neutral, red = negative) on search results and profile.  

---

### 2. Data Sourcing (Public Data Pull)

Create a service (CLI script or background job) that pulls candidate details from **public Indian election data**:

- **Source examples:**  
  - Election Commission of India (ECI) official CSV/JSON (if available via RTI or public portals).  
  - MyNeta (ADR – Association for Democratic Reforms) – their published candidate affidavits.  
  - Wikipedia lists of MLAs/MPs by constituency.  
  - State election commission websites.  

- **Fields to extract per candidate:**  
  - Name, Party, Constituency, Win margin (votes).  
  - Profile picture (if available).  
  - Basic background (from affidavit: education, criminal cases, assets).  
  - Past election wins (historical).  

- **Update frequency:** Daily or weekly (cron job).  
- **Storage:** Use a PostgreSQL database with full‑text search for location/party filters.  

---

### 3. Technical Stack (Suggested)

- **Backend:** Node.js + Express or Python + FastAPI (Claude Code can implement either – choose one).  
- **Frontend:** React + Tailwind CSS (responsive, mobile‑first).  
- **Database:** PostgreSQL (with PostGIS if advanced geo‑search is needed; otherwise plain text for constituency names).  
- **Caching:** Redis for search results and AI sentiment.  
- **AI / Web scraping:**  
  - Use `serpapi` or `playwright` + `cheerio` to scrape news results.  
  - Sentiment analysis: Hugging Face inference API (e.g., `cardiffnlp/twitter-roberta‑base‑sentiment`) or a local transformer.  
- **Authentication:** JWT + OAuth (Google, email) to allow user reviews/contributions.  
- **Source validation:** Maintain a `trusted_domains` table; reject links not matching.  

---

### 4. Collaborative Features – User Workflow

- User signs up (email / Google).  
- On a candidate’s page:  
  - **Add article** → paste URL → system checks domain whitelist → if valid, stores link with user ID.  
  - **Write review** → rating + text → stored, averaged into candidate’s rank.  
  - **Flag** inappropriate content → admin panel (optional).  
- All contributions are visible sorted by date / helpfulness (upvotes).  
- Each user has a reputation score (e.g., starts at 0, +1 for accepted link, -1 for flagged link).  

---

### 5. Ranking & AI Sentiment – Details

- **User rating** = average of all review ratings (1–5).  
- **AI sentiment** = scrape 20–30 most recent web results for `"<Candidate Name> <Constituency>"` → classify each snippet as positive/neutral/negative → count % positive and % negative → produce sentiment label.  
- **Final sentiment badge:**  
  - If AI sentiment is positive AND user rating > 3.5 → Positive.  
  - If AI sentiment negative OR user rating < 2.5 → Negative.  
  - Else Neutral.  
- **Ranking score** (1–10) = (user rating average * 2) * 0.6 + (AI sentiment score [0–10] mapped from % positive) * 0.4.  
- Refresh AI sentiment every 48 hours (background queue).  

---

### 6. Why This App (Reason to include in UI/about page)

> “In India, most voters don’t know who is contesting from their local constituency, nor do they remember past performance. Politicians helps you discover every candidate, see verified achievements and controversies, and contribute real information – so you can vote with confidence.”

---

### 7. Deliverables for Claude Code

- Fully functional web app (frontend + backend) with the above features.  
- Database schema (`candidates`, `users`, `reviews`, `articles`, `sentiment_cache`).  
- Admin endpoints to:  
  - Run the data pulling script.  
  - Moderate flagged articles/reviews.  
- API documentation (OpenAPI).  
- Docker Compose setup (app + postgres + redis).  
- Sample data for 3–4 constituencies (dummy candidates for demo).  
- README with setup instructions.  

---

### 8. Additional Notes for Claude Code

- Assume the user will provide their own API keys for web scraping (SerpAPI) and Hugging Face.  
- For MVP, use a local CSV file from ECI/MyNeta as the initial data source – write a parser.  
- Implement location search as text match on constituency names (later upgradable to geocoding).  
- Ensure accessibility and mobile responsiveness.  

---

**Start building now.**