import { useEffect, useState } from "react";
import { api } from "../api.js";

const RISK_BADGE = {
  High: "bg-rose-500/20 text-rose-300",
  Medium: "bg-amber-500/20 text-amber-300",
  Low: "bg-emerald-500/20 text-emerald-300",
};

/** Tab 1: run a transcript through the screening engine. */
export default function SimulateTab({ status, onBlocked }) {
  const [samples, setSamples] = useState([]);
  const [sampleKey, setSampleKey] = useState("");
  const [caller, setCaller] = useState("");
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Lazily load samples from the backend config
  async function ensureSamples() {
    if (samples.length > 0) return samples;
    try {
      const cfg = await api.config();
      setSamples(cfg.samples || []);
      return cfg.samples || [];
    } catch {
      return [];
    }
  }

  // Load sample transcripts once on mount
  useEffect(() => {
    api
      .config()
      .then((cfg) => setSamples(cfg.samples || []))
      .catch(() => setSamples([]));
  }, []);

  async function handleSampleChange(key) {
    setSampleKey(key);
    const list = samples.length > 0 ? samples : await ensureSamples();
    const sample = list.find((s) => s.key === key);
    if (sample) {
      setCaller(sample.caller || "");
      setTranscript(sample.text || "");
    }
    if (key === "custom") {
      setCaller("");
      setTranscript("");
    }
  }

  async function handleAnalyze() {
    if (!transcript.trim()) {
      setError("Please enter message content or select a sample transcript.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const res = await api.analyze({ transcript, caller });
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBlock() {
    if (!result?.id) return;
    try {
      const res = await api.blockCall(result.id);
      setNotice(res.message);
      setResult({ ...result, category: "blocked" });
      onBlocked?.();
    } catch (err) {
      setError(err.message);
    }
  }

  const canBlock =
    result && result.category !== "blocked" && result.risk === "High";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left column: inputs */}
        <div className="bg-surface border border-custom rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-custom pb-2">
            <h2 className="font-bold text-base text-main">Incoming Communication Input</h2>
            <span className="text-xs text-sub">Live Heuristic Evaluation</span>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-sub mb-1.5">
              Load Sample Transcript:
            </label>
            <select
              value={sampleKey}
              onChange={(e) => handleSampleChange(e.target.value)}
              className="w-full bg-sidebar border border-custom text-main text-sm rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
            >
              <option value="">-- Select a sample transcript --</option>
              {samples
                .filter((s) => s.key !== "custom")
                .map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              <option value="custom">Other (Write your own transcript)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-sub mb-1.5">
              Caller / Sender Identity:
            </label>
            <input
              type="text"
              value={caller}
              onChange={(e) => setCaller(e.target.value)}
              placeholder="e.g. Rahul, SBI Customer Care, Unknown"
              className="w-full bg-sidebar border border-custom text-main text-sm rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-sub mb-1.5">
              Conversation / Message Content:
            </label>
            <textarea
              rows="5"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Enter transcript or paste caller conversation..."
              className="w-full bg-sidebar border border-custom text-main text-sm rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="brand-btn-primary flex-1 py-2.5 px-4 rounded-lg font-bold text-sm shadow"
            >
              {loading ? "Screening..." : "Analyze & Process Reception"}
            </button>
            <button
              onClick={() => {
                setSampleKey("");
                setCaller("");
                setTranscript("");
                setResult(null);
                setError("");
                setNotice("");
              }}
              className="bg-surface border border-custom hover:border-electric-blue text-main px-4 py-2.5 rounded-lg text-sm font-semibold transition"
            >
              Clear
            </button>
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-400">{error}</p>
          )}
        </div>

        {/* Right column: results */}
        <div className="bg-surface border border-custom rounded-xl p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-custom pb-2">
              <h2 className="font-bold text-base text-main">AURA Screening Results</h2>
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                  result ? RISK_BADGE[result.risk] || RISK_BADGE.Low : "bg-surface text-sub"
                }`}
              >
                {result ? `${result.risk} Risk` : "Ready for Input"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-sidebar border border-custom p-3 rounded-lg text-center">
                <span className="text-[0.68rem] font-bold uppercase text-sub block">Risk Score</span>
                <span className="text-xl font-black text-main">
                  {result ? `${result.score} pts` : "0 pts"}
                </span>
              </div>
              <div className="bg-sidebar border border-custom p-3 rounded-lg text-center">
                <span className="text-[0.68rem] font-bold uppercase text-sub block">Risk Level</span>
                <span
                  className={`text-sm font-black ${
                    result
                      ? result.risk === "High"
                        ? "text-rose-400"
                        : result.risk === "Medium"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      : "text-emerald-400"
                  }`}
                >
                  {result ? result.risk : "Low"}
                </span>
              </div>
              <div className="bg-sidebar border border-custom p-3 rounded-lg text-center">
                <span className="text-[0.68rem] font-bold uppercase text-sub block">Contact Rule</span>
                <span className="text-sm font-black text-main">
                  {result ? result.category.charAt(0).toUpperCase() + result.category.slice(1) : "Unknown"}
                </span>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sub block mb-1">
                Detected Risk Vectors:
              </span>
              <div className="text-xs text-sub bg-sidebar border border-custom p-2.5 rounded-lg min-h-[48px] flex flex-wrap gap-1.5 items-center">
                {result && result.signals?.length > 0 ? (
                  result.signals.map((s) => (
                    <span
                      key={s.signal}
                      title={`Evidence: "${s.evidence}"`}
                      className="bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded text-[0.7rem] font-medium"
                    >
                      {s.signal} (+{s.points})
                    </span>
                  ))
                ) : (
                  <span className="text-emerald-400 font-semibold">
                    {result
                      ? "No scam or threat vectors detected. Communication verified clean."
                      : "Run analysis to identify threat signals"}
                  </span>
                )}
              </div>
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sub block mb-1">
                Summary &amp; Reception Response:
              </span>
              <div className="text-xs text-main bg-sidebar border border-custom p-3 rounded-lg leading-relaxed space-y-1">
                {result ? (
                  <>
                    <p>
                      <strong>Caller:</strong> {result.caller}
                    </p>
                    <p>
                      <strong>Purpose:</strong> {result.purpose}
                    </p>
                    <p>{result.message}</p>
                    <p className="italic text-sub">{result.explanation}</p>
                  </>
                ) : (
                  <p className="italic text-sub">
                    "Awaiting caller input to compose appropriate response based on your
                    availability..."
                  </p>
                )}
              </div>
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sub block mb-1">
                Recommendation &amp; Routing:
              </span>
              <div className="text-xs font-semibold text-main bg-sidebar border border-custom p-2.5 rounded-lg">
                {result
                  ? `Status: ${status} • Action: ${result.action} • Priority: ${result.priority}`
                  : "Standard routing ready."}
              </div>
            </div>

            {notice && (
              <p className="text-xs font-semibold text-emerald-400">{notice}</p>
            )}
          </div>

          <div className="flex gap-2 pt-4 border-t border-custom mt-4">
            <button
              onClick={handleBlock}
              disabled={!canBlock}
              className={
                canBlock
                  ? "bg-rose-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow hover:bg-rose-600 transition"
                  : "opacity-50 cursor-not-allowed bg-rose-500/20 text-rose-300 border border-rose-500/40 px-3 py-2 rounded-lg text-xs font-bold"
              }
              title="Blocking always requires explicit approval - it is never automatic."
            >
              {result?.category === "blocked" ? "Caller Blocked" : "Approve: Block Caller"}
            </button>
          </div>
        </div>
      </div>

      {/* Original transcript audit view */}
      {result && (
        <div className="bg-surface border border-custom rounded-xl p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-sub mb-2">
            Original Transcript (preserved unaltered)
          </h3>
          <pre className="text-xs text-main bg-sidebar border border-custom p-3 rounded-lg whitespace-pre-wrap">
            {result.transcript}
          </pre>
          <p className="text-[0.7rem] text-sub mt-2">
            Engine: {result.engine} &bull; Recorded at {result.time}
          </p>
        </div>
      )}
    </div>
  );
}
