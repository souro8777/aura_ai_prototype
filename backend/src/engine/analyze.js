/**
 * AURA AI - Full analysis pipeline (port of core.py: analyze_call).
 * Input -> Conversation Engine -> Security Engine -> Contact Rules -> Database.
 */

import {
  DEFAULT_AVAILABILITY,
  getSetting,
  getContactCategory,
  saveCall,
} from "../db.js";
import { callConversationEngine } from "./ai.js";
import {
  scanSecuritySignals,
  determineRiskLevel,
  determineHandlingAction,
} from "./rules.js";

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/**
 * Run the full screening pipeline and persist the result.
 * @param {{ transcript: string, callerId?: string, availability?: string, dbPath?: string }} input
 */
export async function analyzeCall({ transcript, callerId = "", availability, dbPath } = {}) {
  if (!transcript || !String(transcript).trim()) {
    const err = new Error("Transcript cannot be empty or whitespace only.");
    err.status = 400;
    throw err;
  }

  const timestamp = nowTimestamp();
  const cleanCallerId = String(callerId || "").trim();

  const resolvedAvailability =
    availability || getSetting("status", DEFAULT_AVAILABILITY, dbPath) || DEFAULT_AVAILABILITY;

  // 1. Conversation engine (AI or offline fallback)
  const aiResult = await callConversationEngine(transcript, resolvedAvailability);

  const extractedCaller = aiResult.caller || "Unknown";
  const resolvedCaller = cleanCallerId || extractedCaller;

  const purpose = aiResult.purpose || "General inquiry";
  const message = aiResult.message || transcript.slice(0, 150);
  let priority = aiResult.priority || "Medium";
  const engine = aiResult.engine || "offline-fallback";
  const aiSuspicious = Boolean(aiResult.ai_suspicious);

  // 2. Security engine (rule scoring + AI assist)
  const { signals, score: baseScore } = scanSecuritySignals(transcript);
  let score = baseScore;
  let risk = determineRiskLevel(score);

  // AI assist: rules say Low but the model flagged manipulation -> raise to Medium
  if (risk === "Low" && aiSuspicious) {
    risk = "Medium";
    score += 1;
    signals.push({
      signal: "AI-detected manipulation",
      points: 1,
      evidence: "Pattern indicates potential deception or pressure tactics.",
    });
  }

  // Risk explanation
  let explanation = String(aiResult.risk_explanation || "").trim();
  if (!explanation) {
    explanation = signals.length
      ? "Scam signals detected: " + signals.map((s) => s.signal).join(", ") + "."
      : "No scam signals found.";
  }

  // Non-negotiable rule: a High-risk call has its priority forced to Low
  if (risk === "High") priority = "Low";

  // 3. Contact rules module
  const lookupName = cleanCallerId || resolvedCaller;
  const category = getContactCategory(lookupName, dbPath);
  const action = determineHandlingAction({
    category,
    risk,
    priority,
    availability: resolvedAvailability,
  });

  // 4. Persist
  const callRecord = {
    time: timestamp,
    caller_id: cleanCallerId,
    caller: resolvedCaller,
    purpose,
    message,
    priority,
    score,
    risk,
    signals,
    explanation,
    category,
    action,
    transcript,
    engine,
  };

  const id = saveCall(callRecord, dbPath);
  return { ...callRecord, id };
}
