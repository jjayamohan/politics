#!/usr/bin/env node
/**
 * Import candidates from a CSV file.
 *
 * Expected CSV columns (header row required):
 *   name, party, constituency, state, district, total_wins, win_margin,
 *   profile_picture, education, career, family, criminal_cases, assets_cr,
 *   political_views, achievements
 *
 * Usage:
 *   node scripts/import-csv.js path/to/candidates.csv
 *
 * Download ECI/MyNeta candidate data and format to this schema.
 */

require("dotenv").config({ path: require("path").join(__dirname, "../backend/.env") });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const readline = require("readline");

const CSV_PATH = process.argv[2];
if (!CSV_PATH) {
  console.error("Usage: node scripts/import-csv.js <path-to-csv>");
  process.exit(1);
}

function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const rl = readline.createInterface({ input: fs.createReadStream(path.resolve(CSV_PATH)) });

  let headers = null;
  let inserted = 0;
  let skipped = 0;
  const NUMERIC_FIELDS = new Set(["total_wins", "win_margin", "criminal_cases"]);
  const FLOAT_FIELDS = new Set(["assets_cr"]);

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = parseCSVLine(line);
    if (!headers) { headers = cols.map((h) => h.toLowerCase().replace(/\s+/g, "_")); continue; }

    const record = {};
    headers.forEach((h, i) => { record[h] = cols[i] || null; });

    if (!record.name) { skipped++; continue; }

    NUMERIC_FIELDS.forEach((f) => {
      if (record[f]) record[f] = parseInt(record[f]) || null;
    });
    FLOAT_FIELDS.forEach((f) => {
      if (record[f]) record[f] = parseFloat(record[f]) || null;
    });

    const fields = [
      "name","party","constituency","state","district","total_wins","win_margin",
      "profile_picture","education","career","family","criminal_cases","assets_cr",
      "political_views","achievements",
    ];
    const vals = fields.map((f) => record[f] ?? null);
    const placeholders = fields.map((_, i) => `$${i + 1}`).join(", ");

    try {
      await pool.query(
        `INSERT INTO candidates (${fields.join(", ")}) VALUES (${placeholders})
         ON CONFLICT DO NOTHING`,
        vals
      );
      inserted++;
    } catch (err) {
      console.error(`Row skipped (${record.name}):`, err.message);
      skipped++;
    }
  }

  console.log(`Import complete: ${inserted} inserted, ${skipped} skipped`);
  await pool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
