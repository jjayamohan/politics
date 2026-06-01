const express = require("express");
const { param, body, validationResult } = require("express-validator");
const pool = require("../db");
const { authenticate, requireAdmin } = require("../middleware/auth");
const { runSentimentForCandidate } = require("../services/sentiment");

const router = express.Router();

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// All admin routes require authentication + admin role
router.use(authenticate, requireAdmin);

// GET /api/admin/flagged
router.get("/flagged", async (req, res) => {
  try {
    const [reviews, articles] = await Promise.all([
      pool.query(
        `SELECT r.id, r.rating, r.review_text, r.flag_count, r.created_at,
                c.name AS candidate_name, u.name AS author_name
         FROM reviews r
         JOIN candidates c ON c.id = r.candidate_id
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.is_flagged = TRUE
         ORDER BY r.flag_count DESC`
      ),
      pool.query(
        `SELECT a.id, a.url, a.title, a.domain, a.flag_count, a.status, a.created_at,
                c.name AS candidate_name, u.name AS submitted_by
         FROM articles a
         JOIN candidates c ON c.id = a.candidate_id
         LEFT JOIN users u ON u.id = a.user_id
         WHERE a.is_flagged = TRUE OR a.status = 'pending'
         ORDER BY a.created_at DESC`
      ),
    ]);
    res.json({ flagged_reviews: reviews.rows, pending_articles: articles.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  try {
    const [candidates, users, reviews, articles] = await Promise.all([
      pool.query("SELECT COUNT(*) FROM candidates"),
      pool.query("SELECT COUNT(*) FROM users"),
      pool.query("SELECT COUNT(*) FROM reviews"),
      pool.query("SELECT COUNT(*), status FROM articles GROUP BY status"),
    ]);
    const articlesByStatus = {};
    articles.rows.forEach((r) => (articlesByStatus[r.status] = parseInt(r.count)));
    res.json({
      candidates: parseInt(candidates.rows[0].count),
      users: parseInt(users.rows[0].count),
      reviews: parseInt(reviews.rows[0].count),
      articles: articlesByStatus,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/admin/articles/:id/approve
router.post("/articles/:id/approve", [param("id").isInt()], validate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "UPDATE articles SET status = 'approved', is_flagged = FALSE WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Article not found" });
    // Reward submitter
    await pool.query("UPDATE users SET reputation = reputation + 1 WHERE id = $1", [rows[0].user_id]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/admin/articles/:id/reject
router.post("/articles/:id/reject", [param("id").isInt()], validate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "UPDATE articles SET status = 'rejected' WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Article not found" });
    // Penalise submitter
    await pool.query("UPDATE users SET reputation = reputation - 1 WHERE id = $1", [rows[0].user_id]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/admin/reviews/:id
router.delete("/reviews/:id", [param("id").isInt()], validate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "DELETE FROM reviews WHERE id = $1 RETURNING candidate_id",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Review not found" });
    // Recalc
    const { rows: cand } = await pool.query(
      `UPDATE candidates
       SET avg_rating = (SELECT COALESCE(AVG(rating::numeric), 0) FROM reviews WHERE candidate_id = $1 AND NOT is_flagged),
           review_count = (SELECT COUNT(*) FROM reviews WHERE candidate_id = $1 AND NOT is_flagged)
       WHERE id = $1 RETURNING avg_rating, sentiment_score`,
      [rows[0].candidate_id]
    );
    if (cand.length) {
      const ranking = (parseFloat(cand[0].avg_rating) * 2 * 0.6) + (parseFloat(cand[0].sentiment_score) * 0.4);
      await pool.query("UPDATE candidates SET ranking_score = $1 WHERE id = $2", [
        Math.min(10, Math.max(0, ranking)), rows[0].candidate_id,
      ]);
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/admin/sentiment/refresh/:id
router.post(
  "/sentiment/refresh/:id",
  [param("id").isInt()],
  validate,
  async (req, res) => {
    try {
      const { rows } = await pool.query("SELECT id, name, constituency FROM candidates WHERE id = $1", [req.params.id]);
      if (!rows.length) return res.status(404).json({ error: "Candidate not found" });
      const result = await runSentimentForCandidate(rows[0]);
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/admin/users/:id/make-admin
router.post("/users/:id/make-admin", [param("id").isInt()], validate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "UPDATE users SET role = 'admin' WHERE id = $1 RETURNING id, email, name, role",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "User not found" });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/admin/users
router.get("/users", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, email, name, role, reputation, created_at FROM users ORDER BY created_at DESC LIMIT 100"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
