#!/usr/bin/env node
/**
 * Programmatic seed – run with: node scripts/seed.js
 * Reads seed.sql and executes it against DATABASE_URL.
 */

require("dotenv").config({ path: require("path").join(__dirname, "../backend/.env") });
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    // Apply schema first
    const schema = fs.readFileSync(path.join(__dirname, "../backend/src/db/schema.sql"), "utf8");
    console.log("Applying schema…");
    await pool.query(schema);

    // Apply seed data
    const seed = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");
    console.log("Inserting seed data…");
    await pool.query(seed);

    // Create default admin user
    const bcrypt = require("bcryptjs");
    const hash = await bcrypt.hash("admin1234", 12);
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ('admin@politicians.app', $1, 'Admin', 'admin')
       ON CONFLICT (email) DO NOTHING`,
      [hash]
    );
    console.log("✓ Admin user: admin@politicians.app / admin1234");
    console.log("✓ Seed complete!");
  } finally {
    await pool.end();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
