/**
 * AURA AI - REST API routes.
 */

import { Router } from "express";
import {
  AVAILABILITY_OPTIONS,
  CONTACT_CATEGORIES,
  DEFAULT_AVAILABILITY,
  clearCalls,
  deleteContact,
  getCallById,
  getContactCategory,
  getCalls,
  getSecurityCalls,
  getSetting,
  initDb,
  listContacts,
  setSetting,
  upsertContact,
} from "./db.js";
import { analyzeCall } from "./engine/analyze.js";
import { chatCompletion, isApiAvailable } from "./engine/ai.js";
import { SECURITY_RULES } from "./engine/rules.js";

export const SAMPLES = [
  {
    key: "normal",
    label: "Normal contact (Study group reschedule)",
    caller: "Rahul",
    text: "Hi, this is Rahul. I'm calling about tonight's study group, can we move it to 8 pm?",
  },
  {
    key: "hospital",
    label: "Urgent hospital notice (Father admitted)",
    caller: "Priya",
    text: "This is Priya from City Hospital. Your father was admitted this morning, please call back urgently.",
  },
  {
    key: "bank",
    label: "Scam fake bank OTP (Account block threat)",
    caller: "SBI Customer Care",
    text: "Hello, this is SBI customer care. Your account will be blocked in ten minutes. Tell me your OTP immediately to verify.",
  },
  {
    key: "prize",
    label: "Scam prize SMS with link (Lucky draw award)",
    caller: "Prize Center",
    text: "Congratulations! You have won a lucky draw prize of Rs 50,000. Pay a processing fee and claim at http://bit.ly/claim-now",
  },
  {
    key: "custom",
    label: "Other (Write your own transcript)",
    caller: "",
    text: "",
  },
];

export const router = Router();

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

// ---------------------------------------------------------------------------
// Config & settings
// ---------------------------------------------------------------------------

router.get("/config", (req, res) => {
  res.json({
    availabilityOptions: AVAILABILITY_OPTIONS,
    defaultAvailability: DEFAULT_AVAILABILITY,
    contactCategories: CONTACT_CATEGORIES,
    samples: SAMPLES,
    aiConfigured: isApiAvailable(),
    engine: {
      name: "AURA Security Core",
      protocol: "Deterministic 6-Vector Heuristics",
      vectors: SECURITY_RULES.map(([signal, points]) => ({ signal, points })),
    },
  });
});

router.get("/settings", (req, res) => {
  res.json({
    status: getSetting("status", DEFAULT_AVAILABILITY) || DEFAULT_AVAILABILITY,
    theme: getSetting("ui_theme", "Dark Mode") || "Dark Mode",
  });
});

router.patch("/settings", (req, res) => {
  const { status, theme } = req.body || {};
  if (status !== undefined) {
    if (!AVAILABILITY_OPTIONS.includes(status)) {
      return res.status(400).json({ error: `Invalid availability status: ${status}` });
    }
    setSetting("status", status);
  }
  if (theme !== undefined) {
    if (!["Dark Mode", "Light Mode"].includes(theme)) {
      return res.status(400).json({ error: `Invalid theme: ${theme}` });
    }
    setSetting("ui_theme", theme);
  }
  res.json({
    status: getSetting("status", DEFAULT_AVAILABILITY),
    theme: getSetting("ui_theme", "Dark Mode"),
  });
});

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

router.post(
  "/analyze",
  asyncRoute(async (req, res) => {
    const { transcript, caller, availability } = req.body || {};
    const result = await analyzeCall({
      transcript: String(transcript ?? ""),
      callerId: String(caller ?? ""),
      availability: typeof availability === "string" ? availability : undefined,
    });
    res.json(result);
  })
);

router.post(
  "/chat",
  asyncRoute(async (req, res) => {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const cleaned = messages
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
      .map((m) => ({ role: m.role, content: String(m.content) }));
    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== "user") {
      return res.status(400).json({ error: "messages must end with a user message." });
    }
    const result = await chatCompletion(cleaned);
    res.json(result);
  })
);

// ---------------------------------------------------------------------------
// Calls / history
// ---------------------------------------------------------------------------

router.get("/calls", (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const riskParam = String(req.query.risk || "").trim();
  const riskFilter = riskParam
    ? riskParam.split(",").map((r) => r.trim()).filter(Boolean)
    : null;
  const calls = getCalls({ limit, riskFilter });
  res.json({ calls, total: calls.length });
});

router.get("/calls/security", (req, res) => {
  const calls = getSecurityCalls();
  res.json({ calls });
});

router.delete("/calls", (req, res) => {
  const removed = clearCalls();
  res.json({ ok: true, removed });
});

/**
 * Explicit user approval to block a caller from the Security Centre.
 * Blocking is NEVER automatic - this endpoint requires a deliberate POST.
 */
router.post("/calls/:id/block", (req, res) => {
  const call = getCallById(req.params.id);
  if (!call) return res.status(404).json({ error: "Call not found." });
  const name = String(call.caller || "").trim();
  if (!name) return res.status(400).json({ error: "Call has no resolvable caller." });

  upsertContact(name, "blocked");
  res.json({
    ok: true,
    contact: { name, category: "blocked" },
    message: `Caller '${name}' has been added to your blocked list.`,
  });
});

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

router.get("/contacts", (req, res) => {
  res.json({ contacts: listContacts() });
});

router.post("/contacts", (req, res) => {
  const { name, category } = req.body || {};
  if (!String(name || "").trim()) {
    return res.status(400).json({ error: "Contact name cannot be empty." });
  }
  upsertContact(String(name), String(category || "unknown"));
  res.status(201).json({ contact: { name: String(name).trim(), category: String(category || "unknown").toLowerCase() } });
});

router.delete("/contacts/:id", (req, res) => {
  deleteContact(req.params.id);
  res.json({ ok: true });
});

router.get("/contacts/lookup", (req, res) => {
  const name = String(req.query.name || "");
  res.json({ name, category: getContactCategory(name) });
});

export function ensureDb() {
  initDb();
}
