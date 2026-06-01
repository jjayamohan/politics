const axios = require("axios");
const pool = require("../db");

const HF_MODEL = "cardiffnlp/twitter-roberta-base-sentiment-latest";

async function classifyWithHuggingFace(texts) {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) return null;

  try {
    const resp = await axios.post(
      `https://api-inference.huggingface.co/models/${HF_MODEL}`,
      { inputs: texts },
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: 30000,
      }
    );
    return resp.data;
  } catch (err) {
    console.error("HuggingFace API error:", err.message);
    return null;
  }
}

function mapHFLabel(label) {
  const l = label?.toLowerCase() || "";
  if (l.includes("positive") || l === "label_2") return "positive";
  if (l.includes("negative") || l === "label_0") return "negative";
  return "neutral";
}

async function scrapeSnippets(candidateName, constituency) {
  const serpApiKey = process.env.SERPAPI_KEY;
  const query = `${candidateName} ${constituency || ""} politician`;

  if (serpApiKey) {
    try {
      const resp = await axios.get("https://serpapi.com/search.json", {
        params: { q: query, api_key: serpApiKey, num: 20, engine: "google" },
        timeout: 15000,
      });
      const results = resp.data?.organic_results || [];
      return results
        .map((r) => ({ url: r.link, snippet: r.snippet || "" }))
        .filter((r) => r.snippet.length > 20);
    } catch (err) {
      console.error("SerpAPI error:", err.message);
    }
  }

  // Fallback: scrape DuckDuckGo HTML
  try {
    const resp = await axios.get("https://html.duckduckgo.com/html/", {
      params: { q: query },
      headers: { "User-Agent": "Politicians-App/1.0 (research)" },
      timeout: 12000,
    });
    const cheerio = require("cheerio");
    const $ = cheerio.load(resp.data);
    const snippets = [];
    $(".result__snippet").each((_, el) => {
      const text = $(el).text().trim();
      if (text.length > 20) snippets.push({ url: null, snippet: text });
    });
    return snippets.slice(0, 20);
  } catch (err) {
    console.error("DuckDuckGo scrape error:", err.message);
    return [];
  }
}

function simpleSentiment(text) {
  const positiveWords = [
    "development","win","achievement","award","praised","good","excellent","honest",
    "transparent","clean","reform","welfare","progress","victory","popular","support",
  ];
  const negativeWords = [
    "corrupt","scam","arrested","criminal","controversy","accused","scandal","fraud",
    "protest","riot","defeat","failure","charges","case","flee","abscond",
  ];
  const lower = text.toLowerCase();
  let pos = 0, neg = 0;
  positiveWords.forEach((w) => { if (lower.includes(w)) pos++; });
  negativeWords.forEach((w) => { if (lower.includes(w)) neg++; });
  if (pos > neg) return { label: "positive", score: 0.6 + Math.min(0.3, pos * 0.05) };
  if (neg > pos) return { label: "negative", score: 0.6 + Math.min(0.3, neg * 0.05) };
  return { label: "neutral", score: 0.5 };
}

async function runSentimentForCandidate(candidate) {
  const { id, name, constituency } = candidate;

  const snippets = await scrapeSnippets(name, constituency);
  if (!snippets.length) {
    return { sentiment_label: "neutral", sentiment_score: 5.0, snippets_analyzed: 0 };
  }

  const texts = snippets.map((s) => s.snippet.slice(0, 512));
  const hfResults = await classifyWithHuggingFace(texts);

  const labels = [];
  if (hfResults && Array.isArray(hfResults)) {
    hfResults.forEach((result, i) => {
      const best = Array.isArray(result)
        ? result.reduce((a, b) => (b.score > a.score ? b : a))
        : result;
      const label = mapHFLabel(best?.label);
      labels.push({ label, score: best?.score || 0.5, snippet: snippets[i] });
    });
  } else {
    texts.forEach((text, i) => {
      const { label, score } = simpleSentiment(text);
      labels.push({ label, score, snippet: snippets[i] });
    });
  }

  const counts = { positive: 0, neutral: 0, negative: 0 };
  labels.forEach((l) => counts[l.label]++);
  const total = labels.length;
  const pctPositive = counts.positive / total;
  const pctNegative = counts.negative / total;

  let sentiment_label = "neutral";
  if (pctPositive > 0.5) sentiment_label = "positive";
  else if (pctNegative > 0.4) sentiment_label = "negative";

  // Map % positive to 0–10
  const sentiment_score = parseFloat((pctPositive * 10).toFixed(2));

  // Persist to sentiment_cache
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Keep last 30 entries per candidate
    await client.query("DELETE FROM sentiment_cache WHERE candidate_id = $1", [id]);
    for (const l of labels) {
      await client.query(
        `INSERT INTO sentiment_cache (candidate_id, source_url, snippet, sentiment, score)
         VALUES ($1,$2,$3,$4,$5)`,
        [id, l.snippet?.url || null, l.snippet?.snippet?.slice(0, 1000), l.label, l.score]
      );
    }

    // Update candidate
    const { rows: cand } = await client.query(
      `UPDATE candidates
       SET sentiment_label = $1, sentiment_score = $2, last_sentiment_update = NOW()
       WHERE id = $3 RETURNING avg_rating`,
      [sentiment_label, sentiment_score, id]
    );

    if (cand.length) {
      const ranking = (parseFloat(cand[0].avg_rating) * 2 * 0.6) + (sentiment_score * 0.4);
      await client.query("UPDATE candidates SET ranking_score = $1 WHERE id = $2", [
        Math.min(10, Math.max(0, ranking)), id,
      ]);
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return {
    sentiment_label,
    sentiment_score,
    snippets_analyzed: labels.length,
    breakdown: counts,
  };
}

module.exports = { runSentimentForCandidate };
