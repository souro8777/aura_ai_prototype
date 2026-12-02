/**
 * Vercel serverless entry point.
 *
 * All /api/* requests are routed to this function by file-based routing,
 * and handled by the same Express app used by the Node server.
 */

import app from "../backend/src/app.js";

export default app;
