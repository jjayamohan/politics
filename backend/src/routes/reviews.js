const express = require("express");
const { body, param, query, validationResult } = require("express-validator");
const pool = require("../db");
const { authenticate, optionalAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router({ mergeParams: true });

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

async function recalcCandidateRating(candidateId) {
  await pool.query(
    `UPDATE candidates
     SET avg_rating   = (SELECT COALESCE(AVG(rating::numeric), 0) FROM reviews WHERE candidate_id = $1 AND NOT is_flagged),
         review_count = (SELECT COUNT(*) FROM reviews WHERE candidate_id = $1 AND NOT is_flagged)
     WHERE id = $1`,
    [candidateId]
  );
  await recalcRankingScore(candidateId);
}

async function recalcRankingScore(candidateId) {
  const { rows } = await pool.query(
    "SELECT avg_rating, sentiment_score FROM candidates WHERE id = $1",
    [candidateId]
  );
  if (!rows.length) return;
  const { avg_rating, sentiment_score } = rows[0];
  const ranking = (parseFloat(avg_rating) * 2 * 0.6) + (parseFloat(sentiment_score) * 0.4);
  await pool.query("UPDATE candidates SET ranking_score = $1 WHERE id = $2", [
    Math.min(10, Math.max(0, ranking)),
    candidateId,
  ]);
}

// GET /api/candidates/:candidateId/reviews
router.get(
  "/",
  [
    param("candidateId").isInt(),
    query("page").optional().isInt({ min: 1 }).toInt().default(1),
    query("limit").optional().isInt({ min: 1, max: 50 }).toInt().default(10),
    query("sort").optional().isIn(["recent", "helpful"]),
  ],
  validate,
  optionalAuth,
  async (req, res) => {
    try {
      const { candidateId } = req.params;
      const { page = 1, limit = 10, sort = "recent" } = req.query;
      const offset = (page - 1) * limit;

      const orderBy = sort === "helpful" ? "(upvotes - downvotes) DESC" : "created_at DESC";

      const [countResult, { rows }] = await Promise.all([
        pool.query(
          "SELECT COUNT(*) FROM reviews WHERE candidate_id = $1 AND NOT is_flagged",
          [candidateId]
        ),
        pool.query(
          `SELECT r.id, r.rating, r.review_text, r.upvotes, r.downvotes, r.created_at,
                  u.name AS author_name,
                  ${req.user ? `(SELECT vote FROM review_votes WHERE review_id = r.id AND user_id = $3) AS my_vote,` : ""}
                  (r.user_id = ${req.user ? req.user.id : "NULL"}) AS is_mine
           FROM reviews r
           LEFT JOIN users u ON u.id = r.user_id
           WHERE r.candidate_id = $1 AND NOT r.is_flagged
           ORDER BY ${orderBy}
           LIMIT $2 OFFSET ${req.user ? "$4" : "$3"}`,
          req.user
            ? [candidateId, limit, req.user.id, offset]
            : [candidateId, limit, offset]
        ),
      ]);

      res.json({
        data: rows,
        pagination: {
          total: parseInt(countResult.rows[0].count),
          page,
          limit,
          pages: Math.ceil(parseInt(countResult.rows[0].count) / limit),
        },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/candidates/:candidateId/reviews
router.post(
  "/",
  authenticate,
  [
    param("candidateId").isInt(),
    body("rating").isInt({ min: 1, max: 5 }),
    body("review_text").optional().isString().trim().isLength({ max: 5000 }),
  ],
  validate,
  async (req, res) => {
    const { candidateId } = req.params;
    const { rating, review_text } = req.body;
    try {
      const cand = await pool.query("SELECT id FROM candidates WHERE id = $1", [candidateId]);
      if (!cand.rows.length) return res.status(404).json({ error: "Candidate not found" });

      const existing = await pool.query(
        "SELECT id FROM reviews WHERE candidate_id = $1 AND user_id = $2",
        [candidateId, req.user.id]
      );
      if (existing.rows.length) {
        return res.status(409).json({ error: "You have already reviewed this candidate" });
      }

      const { rows } = await pool.query(
        `INSERT INTO reviews (candidate_id, user_id, rating, review_text)
         VALUES ($1,$2,$3,$4) RETURNING id, rating, review_text, upvotes, downvotes, created_at`,
        [candidateId, req.user.id, rating, review_text || null]
      );

      await recalcCandidateRating(parseInt(candidateId));
      await pool.query("UPDATE users SET reputation = reputation + 1 WHERE id = $1", [req.user.id]);

      res.status(201).json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// PUT /api/reviews/:id/vote
router.put(
  "/:id/vote",
  authenticate,
  [
    param("id").isInt(),
    body("vote").isIn(["up", "down"]),
  ],
  validate,
  async (req, res) => {
    const { id } = req.params;
    const { vote } = req.body;
    try {
      const { rows: existing } = await pool.query(
        "SELECT vote FROM review_votes WHERE review_id = $1 AND user_id = $2",
        [id, req.user.id]
      );

      if (existing.length) {
        if (existing[0].vote === vote) {
          await pool.query(
            "DELETE FROM review_votes WHERE review_id = $1 AND user_id = $2",
            [id, req.user.id]
          );
          const col = vote === "up" ? "upvotes" : "downvotes";
          await pool.query(`UPDATE reviews SET ${col} = GREATEST(0, ${col} - 1) WHERE id = $1`, [id]);
        } else {
          await pool.query(
            "UPDATE review_votes SET vote = $1 WHERE review_id = $2 AND user_id = $3",
            [vote, id, req.user.id]
          );
          const addCol = vote === "up" ? "upvotes" : "downvotes";
          const subCol = vote === "up" ? "downvotes" : "upvotes";
          await pool.query(
            `UPDATE reviews SET ${addCol} = ${addCol} + 1, ${subCol} = GREATEST(0, ${subCol} - 1) WHERE id = $1`,
            [id]
          );
        }
      } else {
        await pool.query(
          "INSERT INTO review_votes (review_id, user_id, vote) VALUES ($1,$2,$3)",
          [id, req.user.id, vote]
        );
        const col = vote === "up" ? "upvotes" : "downvotes";
        await pool.query(`UPDATE reviews SET ${col} = ${col} + 1 WHERE id = $1`, [id]);
      }

      const { rows } = await pool.query("SELECT upvotes, downvotes FROM reviews WHERE id = $1", [id]);
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/reviews/:id/flag
router.post(
  "/:id/flag",
  authenticate,
  [param("id").isInt(), body("reason").optional().isString().trim().isLength({ max: 500 })],
  validate,
  async (req, res) => {
    const { id } = req.params;
    try {
      await pool.query(
        `INSERT INTO review_flags (review_id, user_id, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [id, req.user.id, req.body.reason || null]
      );
      const { rows } = await pool.query(
        `UPDATE reviews SET flag_count = flag_count + 1, is_flagged = (flag_count + 1 >= 3)
         WHERE id = $1 RETURNING flag_count, is_flagged`,
        [id]
      );
      res.json({ flagged: true, flag_count: rows[0]?.flag_count });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// DELETE /api/reviews/:id  (admin or owner)
router.delete("/:id", authenticate, [param("id").isInt()], validate, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT user_id, candidate_id FROM reviews WHERE id = $1", [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: "Review not found" });
    if (req.user.role !== "admin" && rows[0].user_id !== req.user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    await pool.query("DELETE FROM reviews WHERE id = $1", [req.params.id]);
    await recalcCandidateRating(rows[0].candidate_id);
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
