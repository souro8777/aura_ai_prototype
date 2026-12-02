/**
 * AURA AI - SQLite persistence layer (port of the original core.py DB helpers).
 * Uses Node's built-in node:sqlite driver - no native modules required.
 */

import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/**
 * Default database location:
 *   - local:     backend/data/aura.db (overridable via AURA_DB)
 *   - serverless: /tmp/aura.db (the deployment filesystem is read-only)
 */
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
export const DEFAULT_DB_PATH =
  process.env.AURA_DB ||
  (IS_SERVERLESS ? "/tmp/aura.db" : path.join(HERE, "..", "data", "aura.db"));

/** Availability options (matches the original acceptance checks). */
export const AVAILABILITY_OPTIONS = ["Available", "Busy", "Do Not Disturb"];
export const DEFAULT_AVAILABILITY = "Busy";

/** Contact categories. */
export const CONTACT_CATEGORIES = ["trusted", "known", "unknown", "blocked"];

const connections = new Map();

/**
 * Open (or reuse) a SQLite connection for the given path.
 * @param {string} [dbPath]
 * @returns {DatabaseSync}
 */
export function getDb(dbPath = DEFAULT_DB_PATH) {
  const target = path.resolve(dbPath);
  const existing = connections.get(target);
  if (existing) return existing;

  fs.mkdirSync(path.dirname(target), { recursive: true });
  const db = new DatabaseSync(target);
  db.exec("PRAGMA journal_mode = WAL");
  connections.set(target, db);
  return db;
}

/** Close and forget a connection (used by tests). */
export function closeDb(dbPath = DEFAULT_DB_PATH) {
  const target = path.resolve(dbPath);
  const db = connections.get(target);
  if (db) {
    db.close();
    connections.delete(target);
  }
}

/** Initialize tables and default settings (idempotent). */
export function initDb(dbPath = DEFAULT_DB_PATH) {
  const db = getDb(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      time TEXT NOT NULL,
      caller_id TEXT,
      caller TEXT,
      purpose TEXT,
      message TEXT,
      priority TEXT,
      score INTEGER,
      risk TEXT,
      signals TEXT,
      explanation TEXT,
      category TEXT,
      action TEXT,
      transcript TEXT,
      engine TEXT
    );
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE COLLATE NOCASE,
      category TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      k TEXT PRIMARY KEY,
      v TEXT NOT NULL
    );
  `);
  // Default availability status (db.exec cannot bind parameters)
  db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('status', ?)").run(
    DEFAULT_AVAILABILITY
  );
}

/** Read a setting value (falls back to `fallback`). */
export function getSetting(key, fallback = null, dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  const row = db.prepare("SELECT v FROM settings WHERE k = ?").get(key);
  return row ? row.v : fallback;
}

/** Insert or update a setting. */
export function setSetting(key, value, dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  db.prepare(
    `INSERT INTO settings (k, v) VALUES (?, ?)
     ON CONFLICT(k) DO UPDATE SET v = excluded.v`
  ).run(key, String(value));
}

/** Look up a contact category by name (case-insensitive). Unknown when absent. */
export function getContactCategory(name, dbPath = DEFAULT_DB_PATH) {
  if (!name || !String(name).trim()) return "unknown";
  initDb(dbPath);
  const db = getDb(dbPath);
  const row = db
    .prepare("SELECT category FROM contacts WHERE LOWER(name) = LOWER(?) LIMIT 1")
    .get(String(name).trim());
  if (!row || !row.category) return "unknown";
  const cat = String(row.category).trim().toLowerCase();
  return CONTACT_CATEGORIES.includes(cat) ? cat : "unknown";
}

/** Insert or update a contact (trusted, known, unknown, blocked). */
export function upsertContact(name, category, dbPath = DEFAULT_DB_PATH) {
  const cleanName = String(name).trim();
  let cleanCat = String(category || "").trim().toLowerCase();
  if (!cleanName) throw new Error("Contact name cannot be empty.");
  if (!CONTACT_CATEGORIES.includes(cleanCat)) cleanCat = "unknown";

  initDb(dbPath);
  const db = getDb(dbPath);
  db.prepare(
    `INSERT INTO contacts (name, category) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET category = excluded.category`
  ).run(cleanName, cleanCat);
  return { name: cleanName, category: cleanCat };
}

/** List all contacts ordered by name. */
export function listContacts(dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  const rows = db
    .prepare("SELECT id, name, category FROM contacts ORDER BY name ASC")
    .all();
  return rows.map((r) => ({ ...r }));
}

/** Delete a contact by id. */
export function deleteContact(contactId, dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  db.prepare("DELETE FROM contacts WHERE id = ?").run(Number(contactId));
}

/** Persist a call record; returns the new row id. */
export function saveCall(callData, dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  const result = db
    .prepare(
      `INSERT INTO calls (
        time, caller_id, caller, purpose, message, priority,
        score, risk, signals, explanation, category, action,
        transcript, engine
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      callData.time,
      callData.caller_id || "",
      callData.caller || "Unknown",
      callData.purpose || "",
      callData.message || "",
      callData.priority || "Medium",
      Number(callData.score || 0),
      callData.risk || "Low",
      JSON.stringify(callData.signals || []),
      callData.explanation || "",
      callData.category || "unknown",
      callData.action || "",
      callData.transcript || "",
      callData.engine || "offline-fallback"
    );
  return Number(result.lastInsertRowid);
}

function rowToCall(row) {
  const item = { ...row };
  try {
    item.signals_parsed = JSON.parse(item.signals || "[]");
  } catch {
    item.signals_parsed = [];
  }
  return item;
}

/** Retrieve call history with optional risk filter (newest first). */
export function getCalls({ limit = 100, riskFilter = null, dbPath = DEFAULT_DB_PATH } = {}) {
  initDb(dbPath);
  const db = getDb(dbPath);
  let rows;
  if (Array.isArray(riskFilter) && riskFilter.length > 0) {
    const placeholders = riskFilter.map(() => "?").join(",");
    rows = db
      .prepare(
        `SELECT * FROM calls WHERE risk IN (${placeholders})
         ORDER BY id DESC LIMIT ?`
      )
      .all(...riskFilter, Number(limit));
  } else {
    rows = db
      .prepare("SELECT * FROM calls ORDER BY id DESC LIMIT ?")
      .all(Number(limit));
  }
  return rows.map(rowToCall);
}

/** Medium and High risk calls only (the Security Centre feed). */
export function getSecurityCalls(dbPath = DEFAULT_DB_PATH) {
  return getCalls({ limit: 100, riskFilter: ["Medium", "High"], dbPath });
}

/** Get a single call by id. */
export function getCallById(id, dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  const row = db.prepare("SELECT * FROM calls WHERE id = ?").get(Number(id));
  return row ? rowToCall(row) : null;
}

/** Delete all call records (user-invoked "Clear Log"). */
export function clearCalls(dbPath = DEFAULT_DB_PATH) {
  initDb(dbPath);
  const db = getDb(dbPath);
  const result = db.prepare("DELETE FROM calls").run();
  return Number(result.changes);
}
