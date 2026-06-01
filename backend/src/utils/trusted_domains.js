const pool = require("../db");

async function isUrlTrusted(url) {
  let hostname;
  try {
    hostname = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return false;
  }

  const { rows } = await pool.query(
    "SELECT 1 FROM trusted_domains WHERE domain = $1 LIMIT 1",
    [hostname]
  );
  return rows.length > 0;
}

async function fetchUrlTitle(url) {
  const axios = require("axios");
  try {
    const resp = await axios.get(url, {
      timeout: 8000,
      maxRedirects: 5,
      headers: { "User-Agent": "Politicians-App/1.0" },
    });
    const cheerio = require("cheerio");
    const $ = cheerio.load(resp.data);
    return $("title").first().text().trim().slice(0, 500) || null;
  } catch {
    return null;
  }
}

module.exports = { isUrlTrusted, fetchUrlTitle };
