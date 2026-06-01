const express = require("express");
const { body, query, param, validationResult } = require("express-validator");
const pool = require("../db");
const { authenticate, requireAdmin, optionalAuth } = require("../middleware/auth");

const router = express.Router();

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/candidates
router.get(
  "/",
  [
    query("q").optional().isString().trim(),
    query("state").optional().isString().trim(),
    query("constituency").optional().isString().trim(),
    query("party").optional().isString().trim(),
    query("wins_min").optional().isInt({ min: 0 }).toInt(),
    query("wins_max").optional().isInt({ min: 0 }).toInt(),
    query("sort").optional().isIn(["ranking", "name", "wins", "rating"]),
    query("page").optional().isInt({ min: 1 }).toInt().default(1),
    query("limit").optional().isInt({ min: 1, max: 50 }).toInt().default(20),
  ],
  validate,
  async (req, res) => {
    try {
      const {
        q,
        state,
        constituency,
        party,
        wins_min,
        wins_max,
        sort = "ranking",
        page = 1,
        limit = 20,
      } = req.query;

      const params = [];
      const conditions = [];
      let idx = 1;

      if (q) {
        conditions.push(
          `to_tsvector('english', name || ' ' || COALESCE(constituency,'') || ' ' || COALESCE(state,'') || ' ' || COALESCE(party,'')) @@ plainto_tsquery('english', $${idx})`
        );
        params.push(q);
        idx++;
      }
      if (state) {
        conditions.push(`LOWER(state) = LOWER($${idx})`);
        params.push(state);
        idx++;
      }
      if (constituency) {
        conditions.push(`LOWER(constituency) ILIKE $${idx}`);
        params.push(`%${constituency}%`);
        idx++;
      }
      if (party) {
        conditions.push(`LOWER(party) ILIKE $${idx}`);
        params.push(`%${party}%`);
        idx++;
      }
      if (wins_min !== undefined) {
        conditions.push(`total_wins >= $${idx}`);
        params.push(wins_min);
        idx++;
      }
      if (wins_max !== undefined) {
        conditions.push(`total_wins <= $${idx}`);
        params.push(wins_max);
        idx++;
      }

      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

      const sortMap = {
        ranking: "ranking_score DESC",
        name: "name ASC",
        wins: "total_wins DESC",
        rating: "avg_rating DESC",
      };
      const orderBy = sortMap[sort] || "ranking_score DESC";

      const offset = (page - 1) * limit;

      const countResult = await pool.query(
        `SELECT COUNT(*) FROM candidates ${where}`,
        params
      );
      const total = parseInt(countResult.rows[0].count);

      const { rows } = await pool.query(
        `SELECT id, name, party, constituency, state, total_wins, profile_picture,
                avg_rating, review_count, sentiment_label, sentiment_score, ranking_score
         FROM candidates ${where}
         ORDER BY ${orderBy}
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, limit, offset]
      );

      res.json({
        data: rows,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// GET /api/candidates/filters – distinct values for dropdowns
router.get("/filters", async (req, res) => {
  try {
    const [states, parties] = await Promise.all([
      pool.query(
        "SELECT DISTINCT state FROM candidates WHERE state IS NOT NULL ORDER BY state"
      ),
      pool.query(
        "SELECT DISTINCT party FROM candidates WHERE party IS NOT NULL ORDER BY party"
      ),
    ]);
    res.json({ states: states.rows.map((r) => r.state), parties: parties.rows.map((r) => r.party) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/candidates/:id
router.get(
  "/:id",
  [param("id").isInt()],
  validate,
  async (req, res) => {
    try {
      const { rows } = await pool.query(
        "SELECT * FROM candidates WHERE id = $1",
        [req.params.id]
      );
      if (!rows.length) return res.status(404).json({ error: "Candidate not found" });
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/candidates  (admin only)
router.post(
  "/",
  authenticate,
  requireAdmin,
  [
    body("name").isString().trim().notEmpty(),
    body("party").optional().isString().trim(),
    body("constituency").optional().isString().trim(),
    body("state").optional().isString().trim(),
    body("district").optional().isString().trim(),
    body("total_wins").optional().isInt({ min: 0 }),
    body("win_margin").optional().isInt(),
    body("profile_picture").optional().isURL(),
    body("education").optional().isString(),
    body("career").optional().isString(),
    body("family").optional().isString(),
    body("criminal_cases").optional().isInt({ min: 0 }),
    body("assets_cr").optional().isFloat({ min: 0 }),
    body("political_views").optional().isString(),
    body("achievements").optional().isString(),
  ],
  validate,
  async (req, res) => {
    try {
      const {
        name, party, constituency, state, district,
        total_wins, win_margin, profile_picture, education,
        career, family, criminal_cases, assets_cr,
        political_views, achievements,
      } = req.body;

      const { rows } = await pool.query(
        `INSERT INTO candidates
           (name, party, constituency, state, district, total_wins, win_margin,
            profile_picture, education, career, family, criminal_cases, assets_cr,
            political_views, achievements)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING *`,
        [name, party, constituency, state, district,
         total_wins||0, win_margin||null, profile_picture||null,
         education||null, career||null, family||null,
         criminal_cases||0, assets_cr||null, political_views||null, achievements||null]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// PUT /api/candidates/:id  (admin only)
router.put(
  "/:id",
  authenticate,
  requireAdmin,
  [param("id").isInt()],
  validate,
  async (req, res) => {
    try {
      const allowed = [
        "name","party","constituency","state","district","total_wins",
        "win_margin","profile_picture","education","career","family",
        "criminal_cases","assets_cr","political_views","achievements",
      ];
      const updates = [];
      const values = [];
      let i = 1;
      for (const key of allowed) {
        if (key in req.body) {
          updates.push(`${key} = $${i}`);
          values.push(req.body[key]);
          i++;
        }
      }
      if (!updates.length) return res.status(400).json({ error: "No fields to update" });
      values.push(req.params.id);
      const { rows } = await pool.query(
        `UPDATE candidates SET ${updates.join(", ")} WHERE id = $${i} RETURNING *`,
        values
      );
      if (!rows.length) return res.status(404).json({ error: "Candidate not found" });
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

module.exports = router;
