const express = require("express");
const bcrypt = require("bcryptjs");
const { body, validationResult } = require("express-validator");
const pool = require("../db");
const { signToken, authenticate } = require("../middleware/auth");

const router = express.Router();

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// POST /api/auth/register
router.post(
  "/register",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 8 }).withMessage("Password must be ≥ 8 chars"),
    body("name").isString().trim().notEmpty().isLength({ max: 100 }),
  ],
  validate,
  async (req, res) => {
    const { email, password, name } = req.body;
    try {
      const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
      if (existing.rows.length) {
        return res.status(409).json({ error: "Email already registered" });
      }
      const hash = await bcrypt.hash(password, 12);
      const { rows } = await pool.query(
        "INSERT INTO users (email, password_hash, name) VALUES ($1,$2,$3) RETURNING id, email, name, role, reputation",
        [email, hash, name]
      );
      const token = signToken(rows[0].id);
      res.status(201).json({ token, user: rows[0] });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").notEmpty(),
  ],
  validate,
  async (req, res) => {
    const { email, password } = req.body;
    try {
      const { rows } = await pool.query(
        "SELECT id, email, name, role, reputation, password_hash FROM users WHERE email = $1",
        [email]
      );
      if (!rows.length || !rows[0].password_hash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      const match = await bcrypt.compare(password, rows[0].password_hash);
      if (!match) return res.status(401).json({ error: "Invalid credentials" });

      const { password_hash, ...user } = rows[0];
      const token = signToken(user.id);
      res.json({ token, user });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// GET /api/auth/me
router.get("/me", authenticate, (req, res) => {
  res.json(req.user);
});

// POST /api/auth/google  (exchange Google ID token for app JWT)
router.post(
  "/google",
  [body("id_token").isString().notEmpty()],
  validate,
  async (req, res) => {
    try {
      const { OAuth2Client } = require("google-auth-library");
      const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      const ticket = await client.verifyIdToken({
        idToken: req.body.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      const { sub: googleId, email, name, picture } = payload;

      let { rows } = await pool.query("SELECT * FROM users WHERE google_id = $1 OR email = $2", [googleId, email]);
      let user;
      if (rows.length) {
        if (!rows[0].google_id) {
          await pool.query("UPDATE users SET google_id = $1 WHERE id = $2", [googleId, rows[0].id]);
        }
        user = rows[0];
      } else {
        const insert = await pool.query(
          "INSERT INTO users (email, name, google_id) VALUES ($1,$2,$3) RETURNING id, email, name, role, reputation",
          [email, name, googleId]
        );
        user = insert.rows[0];
      }

      const token = signToken(user.id);
      res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, reputation: user.reputation } });
    } catch (err) {
      console.error("Google auth error:", err.message);
      res.status(401).json({ error: "Google authentication failed" });
    }
  }
);

module.exports = router;
