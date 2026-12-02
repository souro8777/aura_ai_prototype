/**
 * AURA AI - Node entry point.
 *
 * Dev:   npm run dev        (API on http://localhost:3001, Vite on 5173)
 * Prod:  npm run build && npm start   (serves API + built frontend on 3001)
 */

import app from "./app.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_DIST = path.join(HERE, "..", "..", "frontend", "dist");

app.listen(PORT, () => {
  const mode = fs.existsSync(FRONTEND_DIST) ? "API + frontend" : "API only";
  console.log(`AURA AI ${mode} listening on http://localhost:${PORT}`);
});
