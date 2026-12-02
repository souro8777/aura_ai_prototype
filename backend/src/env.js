/**
 * Loads backend/.env into process.env using Node's built-in env loader.
 * Import this FIRST (before any module that reads env vars at load time).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(HERE, "..", ".env");

if (fs.existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn(`[aura] Could not load .env: ${err.message}`);
  }
}
