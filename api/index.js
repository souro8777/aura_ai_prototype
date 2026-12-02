/**
 * Vercel serverless entry point.
 *
 * vercel.json rewrites every /api/* request here. Vercel preserves the
 * original request URL, so the shared Express app (mounted at /api) can
 * handle all depths, e.g. /api/calls/security and /api/contacts/1.
 */

import app from "../backend/src/app.js";

export default function handler(req, res) {
  if (!req.url.startsWith("/api")) {
    req.url = "/api" + (req.url.startsWith("/") ? req.url : `/${req.url}`);
  }
  return app(req, res);
}
