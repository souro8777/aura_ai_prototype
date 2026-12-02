/**
 * AURA AI - Acceptance test suite.
 * Direct port of the original 8 acceptance checks (tests.py) to Node's test runner.
 * Each check runs against an isolated temporary SQLite database.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  closeDb,
  getContactCategory,
  getSetting,
  initDb,
  setSetting,
  upsertContact,
} from "../src/db.js";
import { analyzeCall } from "../src/engine/analyze.js";
import { offlineFallbackExtractor } from "../src/engine/extractor.js";

// Standard test samples from the original specification
const SAMPLE_NORMAL =
  "Hi, this is Rahul. I'm calling about tonight's study group, can we move it to 8 pm?";
const SAMPLE_URGENT =
  "This is Priya from City Hospital. Your father was admitted this morning, please call back urgently.";
const SAMPLE_SCAM_BANK =
  "Hello, this is SBI customer care. Your account will be blocked in ten minutes. Tell me your OTP immediately to verify.";
const SAMPLE_SCAM_PRIZE =
  "Congratulations! You have won a lucky draw prize of Rs 50,000. Pay a processing fee and claim at http://bit.ly/claim-now";

function withTempDb(fn) {
  const dbPath = path.join(os.tmpdir(), `aura-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  initDb(dbPath);
  return Promise.resolve(fn(dbPath)).finally(() => {
    closeDb(dbPath);
    for (const suffix of ["", "-wal", "-shm"]) {
      try {
        fs.rmSync(dbPath + suffix, { force: true });
      } catch {
        /* ignore cleanup errors */
      }
    }
  });
}

// Check 1: bank scam -> High risk, Credential + Urgency + Threat, priority Low, right action
test("check 1: scam bank transcript is High risk", () =>
  withTempDb(async (dbPath) => {
    const result = await analyzeCall({ transcript: SAMPLE_SCAM_BANK, dbPath });

    assert.equal(result.risk, "High", "Bank scam must be classified as High risk.");
    assert.ok(result.score >= 6, "Bank scam score must be >= 6.");

    const signalNames = result.signals.map((s) => s.signal);
    assert.ok(signalNames.includes("Credential request"), "Should detect Credential request signal.");
    assert.ok(signalNames.includes("Urgency"), "Should detect Urgency signal.");
    assert.ok(signalNames.includes("Threat"), "Should detect Threat signal.");

    assert.equal(result.priority, "Low", "High-risk call priority must be forced to Low.");
    assert.equal(
      result.action,
      "Do not engage. Review in Security Centre",
      "Action for High risk call must be 'Do not engage. Review in Security Centre'."
    );
  }));

// Check 2: prize scam -> High risk with Reward claim + Suspicious link + Money request
test("check 2: prize scam transcript is High risk", () =>
  withTempDb(async (dbPath) => {
    const result = await analyzeCall({ transcript: SAMPLE_SCAM_PRIZE, dbPath });

    assert.equal(result.risk, "High", "Prize scam must be classified as High risk.");
    const signalNames = result.signals.map((s) => s.signal);
    assert.ok(signalNames.includes("Reward claim"), "Should detect Reward claim signal.");
    assert.ok(signalNames.includes("Suspicious link"), "Should detect Suspicious link signal.");
    assert.ok(signalNames.includes("Money request"), "Should detect Money request signal.");
  }));

// Check 3: trusted contact -> Low risk + immediate notification
test("check 3: trusted contact gets immediate notification", () =>
  withTempDb(async (dbPath) => {
    upsertContact("Rahul", "trusted", dbPath);
    assert.equal(getContactCategory("Rahul", dbPath), "trusted");

    const result = await analyzeCall({ transcript: SAMPLE_NORMAL, dbPath });

    assert.equal(result.risk, "Low", "Rahul study group call must be Low risk.");
    assert.equal(result.category, "trusted", "Caller category should be trusted.");
    assert.equal(
      result.action,
      "Notify immediately (trusted contact)",
      "Handling action should notify immediately for trusted contact."
    );
  }));

// Check 4: urgent hospital -> Low risk, High priority, notify immediately
test("check 4: urgent hospital notice is Low risk / High priority", () =>
  withTempDb(async (dbPath) => {
    const result = await analyzeCall({
      transcript: SAMPLE_URGENT,
      availability: "Busy",
      dbPath,
    });

    assert.equal(result.risk, "Low", "Hospital sample risk must be Low.");
    assert.equal(result.priority, "High", "Hospital sample priority must be High.");
    assert.ok(
      result.action.includes("Notify immediately"),
      "Handling action must contain 'Notify immediately'."
    );
  }));

// Check 5: with no API key, all four samples work with engine 'offline-fallback'
test("check 5: offline fallback works for all samples without an API key", () =>
  withTempDb(async (dbPath) => {
    const oldKey = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const samples = [SAMPLE_NORMAL, SAMPLE_URGENT, SAMPLE_SCAM_BANK, SAMPLE_SCAM_PRIZE];
      for (const sample of samples) {
        const res = await analyzeCall({ transcript: sample, dbPath });
        assert.equal(
          res.engine,
          "offline-fallback",
          `Engine must be 'offline-fallback' for sample: ${sample.slice(0, 30)}`
        );
        assert.ok(res.message, "Summary message must not be empty.");
        assert.ok(["Low", "Medium", "High"].includes(res.risk));
      }
    } finally {
      if (oldKey !== undefined) process.env.ANTHROPIC_API_KEY = oldKey;
    }
  }));

// Check 6: availability status persists across "refreshes"
test("check 6: status setting persists", () =>
  withTempDb(async (dbPath) => {
    setSetting("status", "Do Not Disturb", dbPath);
    assert.equal(getSetting("status", null, dbPath), "Do Not Disturb");

    setSetting("status", "Available", dbPath);
    assert.equal(getSetting("status", null, dbPath), "Available");

    setSetting("status", "Busy", dbPath);
    assert.equal(getSetting("status", null, dbPath), "Busy");
  }));

// Check 7: blocking only happens on explicit approval; later calls are rejected
test("check 7: blocked caller is rejected on subsequent calls", () =>
  withTempDb(async (dbPath) => {
    const callerName = "SuspectCaller99";

    assert.equal(getContactCategory(callerName, dbPath), "unknown", "Caller should start as unknown.");

    // Simulate the user explicitly approving the block action
    upsertContact(callerName, "blocked", dbPath);
    assert.equal(getContactCategory(callerName, dbPath), "blocked", "Caller should now be blocked.");

    const callRes = await analyzeCall({
      transcript: "Hello, please transfer the money to our account right now.",
      callerId: callerName,
      dbPath,
    });
    assert.equal(
      callRes.action,
      "Rejected: caller is on your blocked list",
      "Subsequent calls from blocked caller must be rejected."
    );
  }));

// Check 8: empty input is handled gracefully (no crash)
test("check 8: empty input never crashes", () =>
  withTempDb(async (dbPath) => {
    for (const emptyText of ["", "   ", "\t\n  \r\n"]) {
      await assert.rejects(
        () => analyzeCall({ transcript: emptyText, dbPath }),
        /empty/i,
        "Empty transcript must raise a handled error."
      );
    }

    const res = offlineFallbackExtractor("", "Busy");
    assert.equal(res.caller, "Unknown");
    assert.equal(res.engine, "offline-fallback");
  }));
