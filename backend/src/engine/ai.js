/**
 * AURA AI - Conversation / AI layer.
 * Anthropic Claude when ANTHROPIC_API_KEY is set, deterministic heuristics
 * otherwise (graceful degradation, exactly like the original core.py).
 */

import { offlineFallbackExtractor } from "./extractor.js";
import { scanSecuritySignals, determineRiskLevel } from "./rules.js";

const DEFAULT_MODEL = process.env.AURA_MODEL || "claude-sonnet-5-5";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const TIMEOUT_MS = 30000;

export function isApiAvailable() {
  return Boolean((process.env.ANTHROPIC_API_KEY || "").trim());
}

/** Strip markdown code fences and parse a JSON object. */
function parseJsonResponse(content) {
  let text = String(content || "").trim();
  if (text.startsWith("```")) {
    const lines = text.split("\n");
    if (lines[0].startsWith("```")) lines.shift();
    if (lines.length && lines[lines.length - 1].startsWith("```")) lines.pop();
    text = lines.join("\n").trim();
  }
  return JSON.parse(text);
}

/** Low-level Anthropic messages call. Throws on any failure. */
async function callAnthropic({ system, messages, maxTokens = 600 }) {
  const apiKey = (process.env.ANTHROPIC_API_KEY || "").trim();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured");

  const response = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Anthropic API error: ${response.status}`);
  }

  const data = await response.json();
  return (data.content || [])
    .filter((block) => block && typeof block.text === "string")
    .map((block) => block.text)
    .join("");
}

/**
 * Extract reception fields from a transcript via Claude, falling back to the
 * offline heuristic extractor on missing key / network / parse errors.
 */
export async function callConversationEngine(transcript, availability = "Busy") {
  if (!isApiAvailable()) {
    return offlineFallbackExtractor(transcript, availability);
  }

  try {
    const prompt = `You are AURA AI, an intelligent personal receptionist.
Analyze the following phone transcript or SMS message.
User availability status: ${availability}

Transcript:
"""${transcript}"""

Return ONLY a raw, valid JSON object with no markdown fences, no explanatory text, and exactly these keys:
- "caller": name of the caller or organization (or "Unknown")
- "purpose": short phrase explaining why they contacted
- "message": 1-2 sentence clear summary
- "priority": "Low", "Medium", or "High" (mark High for true emergencies, medical, critical deadlines)
- "suggested_action": short recommended action for the user
- "risk_explanation": one plain-language line evaluating safety or risk
- "ai_suspicious": boolean (true if language suggests manipulation, coercion, deception, or a scam even if standard keywords are avoided; otherwise false)`;

    const content = await callAnthropic({
      messages: [{ role: "user", content: prompt }],
      maxTokens: 600,
    });

    const data = parseJsonResponse(content);

    return {
      caller: String(data.caller || "Unknown").trim() || "Unknown",
      purpose: String(data.purpose || "General notification").trim(),
      message: String(data.message || transcript.slice(0, 150)).trim(),
      priority: String(data.priority || "Medium").trim().toLowerCase().replace(/^./, (c) => c.toUpperCase()),
      suggested_action: String(data.suggested_action || "Review details").trim(),
      risk_explanation: String(data.risk_explanation || "").trim(),
      ai_suspicious: Boolean(data.ai_suspicious),
      engine: `anthropic (${DEFAULT_MODEL})`,
    };
  } catch {
    // Graceful fallback on timeout, auth failure, network error, JSON parse error
    const fallback = offlineFallbackExtractor(transcript, availability);
    fallback.engine = "offline-fallback";
    return fallback;
  }
}

/**
 * AI Assistant chat. Uses Claude when configured; otherwise returns a
 * deterministic heuristic threat analysis so the feature always works.
 * @param {{role: "user"|"assistant", content: string}[]} messages
 */
export async function chatCompletion(messages) {
  const lastUser = [...messages]
    .reverse()
    .find((m) => m.role === "user");
  const userText = lastUser ? String(lastUser.content || "") : "";

  if (!isApiAvailable()) {
    const { signals, score } = scanSecuritySignals(userText);
    const risk = determineRiskLevel(score);
    const lines = [
      `Offline heuristic analysis (no AI key configured):`,
      `Risk level: ${risk} (${score} points).`,
      signals.length > 0
        ? `Detected signals: ${signals.map((s) => `${s.signal} (+${s.points}, "${s.evidence}")`).join("; ")}.`
        : "No scam signals found in this message.",
      risk === "High"
        ? "Recommended: do not engage, do not share OTP/PIN/CVV, and never click links from this sender."
        : risk === "Medium"
          ? "Recommended: verify the sender through an official channel before responding."
          : "Recommended: stay cautious with unexpected requests for money or credentials.",
    ];
    return { reply: lines.join("\n"), engine: "offline-fallback" };
  }

  try {
    const content = await callAnthropic({
      system:
        "You are AURA AI, a personal security assistant. Help the user analyze messages, calls and SMS for scam signals, phishing and social engineering. Be concise, practical and advisory (never claim certainty about fraud).",
      messages: messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || ""),
      })),
      maxTokens: 800,
    });
    return { reply: content.trim(), engine: `anthropic (${DEFAULT_MODEL})` };
  } catch {
    const { signals, score } = scanSecuritySignals(userText);
    return {
      reply: `I could not reach the AI service right now, so here is a deterministic analysis:\nRisk score ${score} points (${determineRiskLevel(score)}). Signals: ${
        signals.map((s) => s.signal).join(", ") || "none"
      }.`,
      engine: "offline-fallback",
    };
  }
}
