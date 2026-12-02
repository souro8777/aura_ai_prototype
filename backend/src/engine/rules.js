/**
 * AURA AI - Security engine (port of core.py's 6-vector deterministic rules).
 * Each signal adds points once and records matched evidence.
 */

/** @typedef {{ signal: string, points: number, evidence: string }} Signal */

/**
 * Scam detection signals & regex rules.
 * Format: [signalName, points, RegExp]
 */
export const SECURITY_RULES = [
  [
    "Credential request",
    3,
    /\b(?:otp|pin|cvv|passwords?|card\s*numbers?|aadhaar(?:\s*card|\s*number)?|verification\s*codes?)\b/i,
  ],
  [
    "Urgency",
    2,
    /\b(?:immediately|right\s*now|urgently?|in\s+(?:ten|\d+)\s+minutes?|within\s+(?:thirty|\d+)\s+minutes?|last\s*chance|expires?\s*today|hurry(?:\s*up)?)\b/i,
  ],
  [
    "Threat",
    2,
    /\b(?:account\s*will\s*be\s*(?:blocked|suspended|frozen)|legal\s*actions?|arrest(?:ed)?|penalt(?:y|ies)|sim\s*will\s*be\s*(?:blocked|suspended|deactivated)|case\s*filed)\b/i,
  ],
  [
    "Suspicious link",
    2,
    /(?:https?:\/\/\S+|www\.\S+|bit\.ly\/\S+|tinyurl\.com\/\S+|cutt\.ly\/\S+|\b[a-zA-Z0-9.-]+\.(?:xyz|top|click|info)(?:\/\S*)?)/i,
  ],
  [
    "Reward claim",
    2,
    /\b(?:you(?:\s*have|\s*'ve)?\s*won|lotter(?:y|ies)|prizes?|cashbacks?|gift\s*cards?|congratulations?|lucky\s*draw)\b/i,
  ],
  [
    "Money request",
    3,
    /\b(?:send|transfer|pay|deposit)\b.*?\b(?:money|rs\.?|inr|amounts?|fees?)\b|\b(?:processing|registration)\s*fees?\b/i,
  ],
];

/**
 * Scan a transcript against the deterministic rules.
 * @param {string} transcript
 * @returns {{ signals: Signal[], score: number }}
 */
export function scanSecuritySignals(transcript) {
  const signals = [];
  let totalScore = 0;

  for (const [signalName, points, pattern] of SECURITY_RULES) {
    const match = pattern.exec(transcript || "");
    if (match) {
      signals.push({
        signal: signalName,
        points,
        evidence: String(match[0]).trim(),
      });
      totalScore += points;
    }
  }

  return { signals, score: totalScore };
}

/** Map rule score to risk level: 0-2 = Low, 3-5 = Medium, 6+ = High. */
export function determineRiskLevel(score) {
  if (score >= 6) return "High";
  if (score >= 3) return "Medium";
  return "Low";
}

/**
 * Determine the handling action. Evaluated top to bottom, first match wins:
 * 1. category blocked  -> "Rejected: caller is on your blocked list"
 * 2. risk High         -> "Do not engage. Review in Security Centre"
 * 3. category trusted  -> "Notify immediately (trusted contact)"
 * 4. Available + Low   -> "Ring through (you are available)"
 * 5. DND + priority!=H -> "Hold: summary saved for later"
 * 6. priority High + L -> "Notify immediately (urgent)"
 * 7. risk Medium       -> "Caution: verify caller before replying"
 * 8. else              -> "Save summary for review"
 */
export function determineHandlingAction({ category, risk, priority, availability }) {
  const cat = String(category || "unknown").toLowerCase().trim();
  const r = cap(risk, "Low");
  const p = cap(priority, "Medium");
  const av = String(availability || "Busy").trim();

  if (cat === "blocked") return "Rejected: caller is on your blocked list";
  if (r === "High") return "Do not engage. Review in Security Centre";
  if (cat === "trusted") return "Notify immediately (trusted contact)";
  if (av === "Available" && r === "Low") return "Ring through (you are available)";
  if (av === "Do Not Disturb" && p !== "High") return "Hold: summary saved for later";
  if (p === "High" && r === "Low") return "Notify immediately (urgent)";
  if (r === "Medium") return "Caution: verify caller before replying";
  return "Save summary for review";
}

function cap(value, fallback) {
  const v = String(value || fallback).trim();
  return v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : fallback;
}
