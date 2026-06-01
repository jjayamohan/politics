require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const candidatesRouter = require("./routes/candidates");
const authRouter = require("./routes/auth");
const reviewsRouter = require("./routes/reviews");
const articlesRouter = require("./routes/articles");
const adminRouter = require("./routes/admin");
const { startSentimentRefreshJob } = require("./jobs/sentimentRefresh");

const app = express();
const PORT = process.env.PORT || 4000;

// ── Security & middleware ────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: "Too many auth attempts" },
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/candidates", candidatesRouter);
app.use("/api/candidates/:candidateId/reviews", reviewsRouter);
app.use("/api/candidates/:candidateId/articles", articlesRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/articles", articlesRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);

// Health check
app.get("/api/health", (req, res) => res.json({ status: "ok", ts: new Date().toISOString() }));

// ── Error handler ────────────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Politicians API listening on port ${PORT}`);
  if (process.env.NODE_ENV !== "test") {
    startSentimentRefreshJob();
  }
});

module.exports = app;
