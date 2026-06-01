-- Politicians DB Schema

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ── Users ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  name          VARCHAR(255) NOT NULL,
  google_id     VARCHAR(255),
  role          VARCHAR(20)  NOT NULL DEFAULT 'user',  -- user | admin
  reputation    INT          NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Candidates ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS candidates (
  id                    SERIAL PRIMARY KEY,
  name                  VARCHAR(255) NOT NULL,
  party                 VARCHAR(255),
  constituency          VARCHAR(255),
  state                 VARCHAR(255),
  district              VARCHAR(255),
  win_margin            INT,
  total_wins            INT          NOT NULL DEFAULT 0,
  profile_picture       TEXT,
  education             TEXT,
  career                TEXT,
  family                TEXT,
  criminal_cases        INT          NOT NULL DEFAULT 0,
  assets_cr             NUMERIC(15,2),
  political_views       TEXT,
  achievements          TEXT,
  avg_rating            NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count          INT          NOT NULL DEFAULT 0,
  sentiment_label       VARCHAR(20)  NOT NULL DEFAULT 'neutral',
  sentiment_score       NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  ranking_score         NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  last_sentiment_update TIMESTAMPTZ,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidates_state        ON candidates(state);
CREATE INDEX IF NOT EXISTS idx_candidates_constituency ON candidates(constituency);
CREATE INDEX IF NOT EXISTS idx_candidates_party        ON candidates(party);
CREATE INDEX IF NOT EXISTS idx_candidates_ranking      ON candidates(ranking_score DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_fts ON candidates
  USING GIN (to_tsvector('english',
    name || ' ' ||
    COALESCE(constituency,'') || ' ' ||
    COALESCE(state,'')        || ' ' ||
    COALESCE(party,'')
  ));

-- ── Reviews ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id           SERIAL PRIMARY KEY,
  candidate_id INT         NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  user_id      INT         REFERENCES users(id) ON DELETE SET NULL,
  rating       SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text  TEXT,
  upvotes      INT         NOT NULL DEFAULT 0,
  downvotes    INT         NOT NULL DEFAULT 0,
  flag_count   INT         NOT NULL DEFAULT 0,
  is_flagged   BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_candidate ON reviews(candidate_id);

CREATE TABLE IF NOT EXISTS review_votes (
  review_id INT         NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id   INT         NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  vote      VARCHAR(10) NOT NULL CHECK (vote IN ('up','down')),
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS review_flags (
  review_id INT         NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id   INT         NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  reason    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (review_id, user_id)
);

-- ── Articles ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS articles (
  id           SERIAL PRIMARY KEY,
  candidate_id INT         NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  user_id      INT         REFERENCES users(id) ON DELETE SET NULL,
  url          TEXT        NOT NULL,
  title        VARCHAR(500),
  domain       VARCHAR(255),
  status       VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  upvotes      INT         NOT NULL DEFAULT 0,
  downvotes    INT         NOT NULL DEFAULT 0,
  flag_count   INT         NOT NULL DEFAULT 0,
  is_flagged   BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_candidate ON articles(candidate_id);
CREATE INDEX IF NOT EXISTS idx_articles_status    ON articles(status);

CREATE TABLE IF NOT EXISTS article_votes (
  article_id INT         NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id    INT         NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  vote       VARCHAR(10) NOT NULL CHECK (vote IN ('up','down')),
  PRIMARY KEY (article_id, user_id)
);

CREATE TABLE IF NOT EXISTS article_flags (
  article_id  INT         NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id     INT         NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (article_id, user_id)
);

-- ── Trusted domains ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS trusted_domains (
  id       SERIAL PRIMARY KEY,
  domain   VARCHAR(255) UNIQUE NOT NULL,
  category VARCHAR(100),   -- news | government | fact-check
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO trusted_domains (domain, category) VALUES
  ('thehindu.com',          'news'),
  ('indianexpress.com',     'news'),
  ('ndtv.com',              'news'),
  ('hindustantimes.com',    'news'),
  ('timesofindia.com',      'news'),
  ('livemint.com',          'news'),
  ('thewire.in',            'news'),
  ('scroll.in',             'news'),
  ('theprint.in',           'news'),
  ('deccanherald.com',      'news'),
  ('bbc.com',               'news'),
  ('bbc.co.uk',             'news'),
  ('reuters.com',           'news'),
  ('apnews.com',            'news'),
  ('eci.gov.in',            'government'),
  ('rajyasabha.nic.in',     'government'),
  ('loksabha.nic.in',       'government'),
  ('vikaspedia.in',         'government'),
  ('india.gov.in',          'government'),
  ('myneta.info',           'fact-check'),
  ('factchecker.in',        'fact-check'),
  ('altnews.in',            'fact-check'),
  ('boomlive.in',           'fact-check'),
  ('vishvasnews.com',       'fact-check'),
  ('wikipedia.org',         'reference')
ON CONFLICT (domain) DO NOTHING;

-- ── Sentiment cache ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sentiment_cache (
  id           SERIAL PRIMARY KEY,
  candidate_id INT          NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  source_url   TEXT,
  snippet      TEXT,
  sentiment    VARCHAR(20)  NOT NULL,  -- positive | neutral | negative
  score        NUMERIC(6,4),
  scraped_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sentiment_candidate ON sentiment_cache(candidate_id);

-- ── Trigger: keep updated_at current ────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS candidates_updated_at ON candidates;
CREATE TRIGGER candidates_updated_at
  BEFORE UPDATE ON candidates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
