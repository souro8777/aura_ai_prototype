/**
 * AURA AI - Offline heuristic extraction engine.
 * Used when no Anthropic API key is configured, or when an API call fails.
 * (Port of core.py: offline_fallback_extractor)
 */

const URGENT_KEYWORDS =
  /\b(?:emergency|hospital|accident|urgent|urgently|deadline|interview|exam|admitted)\b/i;

/**
 * Extract caller, purpose, summary and priority from a transcript using
 * deterministic regex heuristics only.
 * @param {string} transcript
 * @param {string} [availability]
 */
export function offlineFallbackExtractor(transcript, availability = "Busy") {
  const text = String(transcript || "").trim();

  // 1. Caller extraction
  let caller = "Unknown";
  const callerMatch =
    /(?:(?:this\s+is|my\s+name\s+is|i\s+am|i'm)\s+([A-Za-z0-9\s&'-]+?)(?:[.,\n]|(?:\s+calling\b)|\s*$))/i.exec(
      text
    );
  if (callerMatch) {
    const extracted = callerMatch[1].trim();
    if (extracted && extracted.length < 50) caller = extracted;
  } else {
    const callingFromMatch =
      /(?:calling\s+from\s+([A-Za-z0-9\s&'-]+?)(?:[.,\n]|\s*$))/i.exec(text);
    if (callingFromMatch) {
      const extracted = callingFromMatch[1].trim();
      if (extracted && extracted.length < 50) caller = extracted;
    }
  }

  // Strip greeting filler
  caller = caller.replace(/^(?:hello|hi|hey)\s*,?\s*/i, "").trim() || "Unknown";

  // 2. Purpose extraction
  let purpose = "General inquiry or notification";
  const purposeMatch = /calling\s+(?:about|regarding|because)\s+([^.\n?!]+)/i.exec(text);
  if (purposeMatch) {
    purpose = purposeMatch[1].trim();
    if (purpose.length > 80) purpose = purpose.slice(0, 77) + "...";
  } else if (/\b(?:hospital|admitted|father|mother|emergency|accident)\b/i.test(text)) {
    purpose = "Urgent medical update / Hospital notice";
  } else if (/\b(?:otp|pin|verify|account\s*blocked)\b/i.test(text)) {
    purpose = "Account security verification inquiry";
  } else if (/\b(?:won|lottery|prize|lucky\s*draw)\b/i.test(text)) {
    purpose = "Prize claim / Reward announcement";
  } else {
    const firstSentence = text.split(/[.?!]\s*/)[0].trim();
    if (firstSentence) purpose = firstSentence.slice(0, 60);
  }

  // 3. Message summary (1-2 sentences)
  const sentences = text
    .split(/[.?!]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  let message;
  if (sentences.length > 0) {
    message = sentences.slice(0, 2).join(". ");
    if (!message.endsWith(".")) message += ".";
  } else {
    message = text.slice(0, 150);
  }

  // 4. Priority
  const priority = URGENT_KEYWORDS.test(text) ? "High" : "Medium";
  const suggestedAction =
    priority === "High" ? "Call back immediately" : "Review summary when available";

  return {
    caller,
    purpose,
    message,
    priority,
    suggested_action: suggestedAction,
    risk_explanation: "",
    ai_suspicious: false,
    engine: "offline-fallback",
    availability,
  };
}
