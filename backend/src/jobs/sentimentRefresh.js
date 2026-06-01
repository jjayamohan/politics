const cron = require("node-cron");
const pool = require("../db");
const { runSentimentForCandidate } = require("../services/sentiment");

// Run every 48 hours: candidates whose sentiment_label was last updated >48h ago
function startSentimentRefreshJob() {
  // Run daily at 02:00
  cron.schedule("0 2 * * *", async () => {
    console.log("[SentimentJob] Starting scheduled refresh");
    try {
      const { rows } = await pool.query(
        `SELECT id, name, constituency FROM candidates
         WHERE last_sentiment_update IS NULL
            OR last_sentiment_update < NOW() - INTERVAL '48 hours'
         ORDER BY review_count DESC
         LIMIT 10`
      );

      for (const candidate of rows) {
        try {
          console.log(`[SentimentJob] Processing: ${candidate.name}`);
          const result = await runSentimentForCandidate(candidate);
          console.log(`[SentimentJob] Done: ${candidate.name} → ${result.sentiment_label}`);
          // Throttle
          await new Promise((r) => setTimeout(r, 5000));
        } catch (err) {
          console.error(`[SentimentJob] Error for ${candidate.name}:`, err.message);
        }
      }
      console.log("[SentimentJob] Batch complete");
    } catch (err) {
      console.error("[SentimentJob] Fatal error:", err);
    }
  });

  console.log("[SentimentJob] Scheduled (runs daily at 02:00)");
}

module.exports = { startSentimentRefreshJob };
