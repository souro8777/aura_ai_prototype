import { useEffect, useState } from "react";
import { api } from "../api.js";

const ALL_RISKS = ["Low", "Medium", "High"];

/** Tab 2: full call history with risk filter + transcript audit trail. */
export default function HistoryTab({ refreshKey }) {
  const [risks, setRisks] = useState(ALL_RISKS);
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .calls(risks)
      .then((data) => {
        if (!cancelled) {
          setCalls(data.calls || []);
          setError("");
        }
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [risks, refreshKey]);

  function toggleRisk(risk) {
    setRisks((prev) =>
      prev.includes(risk) ? prev.filter((r) => r !== risk) : [...prev, risk]
    );
  }

  async function clearLog() {
    if (!window.confirm("Clear all call logs?")) return;
    try {
      await api.clearCalls();
      setCalls([]);
    } catch (err) {
      setError(err.message);
    }
  }

  const riskColor = (risk) =>
    risk === "High" ? "text-rose-400" : risk === "Medium" ? "text-amber-400" : "text-emerald-400";

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-surface border border-custom p-4 rounded-xl gap-3">
        <div>
          <h2 className="font-bold text-base text-main">Screened Calls &amp; Records</h2>
          <p className="text-xs text-sub">Complete audit trail of all processed communications</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            {ALL_RISKS.map((risk) => (
              <label
                key={risk}
                className="flex items-center gap-1.5 text-xs font-semibold text-main cursor-pointer bg-sidebar border border-custom px-2 py-1.5 rounded-lg"
              >
                <input
                  type="checkbox"
                  checked={risks.includes(risk)}
                  onChange={() => toggleRisk(risk)}
                  className="accent-violet-500"
                />
                {risk}
              </label>
            ))}
          </div>
          <span className="text-xs font-bold text-sub">{calls.length} found</span>
          <button
            onClick={clearLog}
            className="text-xs bg-sidebar border border-custom hover:border-rose-400 text-rose-400 px-3 py-1.5 rounded-lg font-semibold transition"
          >
            Clear Log
          </button>
        </div>
      </div>

      {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

      <div className="bg-surface border border-custom rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-sidebar border-b border-custom uppercase text-sub font-bold">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Caller</th>
                <th className="p-3">Risk</th>
                <th className="p-3">Score</th>
                <th className="p-3">Summary / Content</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-custom/40 text-main">
              {loading ? (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-sub italic">
                    Loading records...
                  </td>
                </tr>
              ) : calls.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-sub italic">
                    No call records match this filter. Run a simulation first.
                  </td>
                </tr>
              ) : (
                calls.map((call) => (
                  <tr key={call.id} className="hover:bg-white/5">
                    <td className="p-3 text-sub whitespace-nowrap">{call.time}</td>
                    <td className="p-3 font-bold">{call.caller}</td>
                    <td className={`p-3 font-bold ${riskColor(call.risk)}`}>{call.risk}</td>
                    <td className="p-3">{call.score} pts</td>
                    <td className="p-3 text-sub max-w-[320px] truncate" title={call.message}>
                      {call.message}
                    </td>
                    <td className="p-3 font-semibold">{call.action}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-sub">
          Original Transcripts (latest 20 calls)
        </h3>
        {calls.slice(0, 20).map((call) => (
          <details key={call.id} className="bg-surface border border-custom rounded-lg overflow-hidden">
            <summary className="flex items-center justify-between p-3 text-xs font-bold text-main">
              <span>
                {call.time} | {call.caller} | Risk: {call.risk} | {call.purpose}
              </span>
              <svg
                className="chevron w-4 h-4 text-sub"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            <div className="p-3 pt-0 border-t border-custom/40 text-xs text-main space-y-2 mt-2">
              <p>
                <strong>Action:</strong> {call.action} &bull; <strong>Priority:</strong>{" "}
                {call.priority} &bull; <strong>Engine:</strong> {call.engine}
              </p>
              <pre className="whitespace-pre-wrap bg-sidebar border border-custom p-2.5 rounded text-sub">
                {call.transcript}
              </pre>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
