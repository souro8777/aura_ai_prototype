/**
 * AURA AI - Express API server.
 *
 * Dev:   npm run dev        (API on http://localhost:3001, Vite on 5173)
 * Prod:  npm run build && npm start   (serves API + built frontend on 3001)
 */

import "./env.js"; // must be first: loads backend/.env before other modules read it
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ensureDb, router } from "./routes.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_DIST = path.join(HERE, "..", "..", "frontend", "dist");

ensureDb();

const app = express();
app.use(express.json({ limit: "1mb" }));

// Permissive CORS for local development (Vite dev server proxies /api anyway).
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "aura-ai", time: new Date().toISOString() });
});

app.use("/api", router);

// API 404
app.use("/api", (req, res) => {
  res.status(404).json({ error: `Unknown API route: ${req.method} ${req.path}` });
});

// Central error handler - never crash the process on a bad request.
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error("[aura-api]", err);
  res.status(status).json({ error: err.message || "Internal server error" });
});

// Serve the built React frontend when it exists (single-server production mode).
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, "index.html"));
  });
}

app.listen(PORT, () => {
  const mode = fs.existsSync(FRONTEND_DIST) ? "API + frontend" : "API only";
  console.log(`AURA AI ${mode} listening on http://localhost:${PORT}`);
});
