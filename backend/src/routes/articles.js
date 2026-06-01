const express = require("express");
const { body, param, query, validationResult } = require("express-validator");
const pool = require("../db");
const { authenticate, optionalAuth } = require("../middleware/auth");
const { isUrlTrusted, fetchUrlTitle } = require("../utils/trusted_domains");

const router = express.Router({ mergeParams: true });

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/candidates/:candidateId/articles
router.get(
  "/",
  [
    param("candidateId").isInt(),
    query("status").optional().isIn(["pending", "approved", "rejected", "all"]),
    query("page").optional().isInt({ min: 1 }).toInt().default(1),
    query("limit").optional().isInt({ min: 1, max: 50 }).toInt().default(10),
  ],
  validate,
  optionalAuth,
  async (req, res) => {
    try {
      const { candidateId } = req.params;
      const { page = 1, limit = 10 } = req.query;
      const isAdmin = req.user?.role === "admin";
      const status = isAdmin && req.query.status === "all" ? null : (req.query.status || "approved");
      const offset = (page - 1) * limit;

      const params = [candidateId];
      const cond = status ? `AND a.status = $${params.push(status)}` : "";

      const countResult = await pool.query(
        `SELECT COUNT(*) FROM articles a WHERE a.candidate_id = $1 ${cond}`,
        params
      );
      const { rows } = await pool.query(
        `SELECT a.id, a.url, a.title, a.domain, a.status,
                a.upvotes, a.downvotes, a.created_at,
                u.name AS submitted_by
         FROM articles a
         LEFT JOIN users u ON u.id = a.user_id
         WHERE a.candidate_id = $1 ${cond}
         ORDER BY a.upvotes DESC, a.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );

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

// POST /api/candidates/:candidateId/articles
router.post(
  "/",
  authenticate,
  [
    param("candidateId").isInt(),
    body("url").isURL({ require_protocol: true }),
  ],
  validate,
  async (req, res) => {
    const { candidateId } = req.params;
    const { url } = req.body;
    try {
      const cand = await pool.query("SELECT id FROM candidates WHERE id = $1", [candidateId]);
      if (!cand.rows.length) return res.status(404).json({ error: "Candidate not found" });

      const trusted = await isUrlTrusted(url);
      const domain = new URL(url).hostname.replace(/^www\./, "");

      if (!trusted) {
        return res.status(422).json({
          error: "URL domain is not in the trusted sources list",
          domain,
        });
      }

      // Check for duplicate
      const dup = await pool.query(
        "SELECT id FROM articles WHERE candidate_id = $1 AND url = $2",
        [candidateId, url]
      );
      if (dup.rows.length) return res.status(409).json({ error: "This article has already been submitted" });

      const title = await fetchUrlTitle(url);

      const { rows } = await pool.query(
        `INSERT INTO articles (candidate_id, user_id, url, title, domain, status)
         VALUES ($1,$2,$3,$4,$5,'pending') RETURNING *`,
        [candidateId, req.user.id, url, title, domain]
      );

      await pool.query("UPDATE users SET reputation = reputation + 1 WHERE id = $1", [req.user.id]);

      res.status(201).json({ ...rows[0], message: "Article submitted and pending moderation" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// PUT /api/articles/:id/vote
router.put(
  "/:id/vote",
  authenticate,
  [param("id").isInt(), body("vote").isIn(["up", "down"])],
  validate,
  async (req, res) => {
    const { id } = req.params;
    const { vote } = req.body;
    try {
      const { rows: existing } = await pool.query(
        "SELECT vote FROM article_votes WHERE article_id = $1 AND user_id = $2",
        [id, req.user.id]
      );
      if (existing.length) {
        if (existing[0].vote === vote) {
          await pool.query("DELETE FROM article_votes WHERE article_id = $1 AND user_id = $2", [id, req.user.id]);
          const col = vote === "up" ? "upvotes" : "downvotes";
          await pool.query(`UPDATE articles SET ${col} = GREATEST(0, ${col} - 1) WHERE id = $1`, [id]);
        } else {
          await pool.query("UPDATE article_votes SET vote = $1 WHERE article_id = $2 AND user_id = $3", [vote, id, req.user.id]);
          const addCol = vote === "up" ? "upvotes" : "downvotes";
          const subCol = vote === "up" ? "downvotes" : "upvotes";
          await pool.query(`UPDATE articles SET ${addCol} = ${addCol} + 1, ${subCol} = GREATEST(0, ${subCol} - 1) WHERE id = $1`, [id]);
        }
      } else {
        await pool.query("INSERT INTO article_votes (article_id, user_id, vote) VALUES ($1,$2,$3)", [id, req.user.id, vote]);
        const col = vote === "up" ? "upvotes" : "downvotes";
        await pool.query(`UPDATE articles SET ${col} = ${col} + 1 WHERE id = $1`, [id]);
      }
      const { rows } = await pool.query("SELECT upvotes, downvotes FROM articles WHERE id = $1", [id]);
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/articles/:id/flag
router.post(
  "/:id/flag",
  authenticate,
  [param("id").isInt(), body("reason").optional().isString().trim().isLength({ max: 500 })],
  validate,
  async (req, res) => {
    const { id } = req.params;
    try {
      await pool.query(
        `INSERT INTO article_flags (article_id, user_id, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [id, req.user.id, req.body.reason || null]
      );
      const { rows } = await pool.query(
        `UPDATE articles SET flag_count = flag_count + 1, is_flagged = (flag_count + 1 >= 3)
         WHERE id = $1 RETURNING flag_count`,
        [id]
      );
      res.json({ flagged: true, flag_count: rows[0]?.flag_count });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

module.exports = router;
