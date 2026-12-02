import { useEffect, useState } from "react";
import { api } from "../api.js";

/** Tab 3: Security Centre - flagged calls + explicit-approval blocking. */
export default function SecurityTab({ refreshKey, onBlocked }) {
  const [flagged, setFlagged] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const [sec, contacts] = await Promise.all([api.securityCalls(), api.contacts()]);
      setFlagged(sec.calls || []);
      setBlocked((contacts.contacts || []).filter((c) => c.category === "blocked"));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  async function handleBlock(call) {
    if (!window.confirm(`Approve blocking '${call.caller}'? This only happens with your confirmation.`))
      return;
    try {
      const res = await api.blockCall(call.id);
      setNotice(res.message);
      onBlocked?.();
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="bg-surface border border-custom p-5 rounded-xl space-y-4">
      <div>
        <h2 className="font-bold text-base text-main">Fraud Shield Security Centre</h2>
        <p className="text-xs text-sub">
          Review flagged Medium and High risk calls. Blocking requires explicit user approval -
          advisory protection only.
        </p>
      </div>

      {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}
      {notice && <p className="text-xs font-semibold text-emerald-400">{notice}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Flagged threats */}
        <div className="bg-sidebar border border-custom rounded-lg p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400">
            Flagged Threats (Medium &amp; High risk)
          </h3>
          <div className="space-y-2 text-xs max-h-[520px] overflow-y-auto pr-1">
            {flagged.length === 0 ? (
              <p className="text-sub italic">
                Nothing flagged - all processed calls are currently within Low risk parameters.
              </p>
            ) : (
              flagged.map((call) => {
                const isBlocked = blocked.some(
                  (c) => c.name.toLowerCase() === String(call.caller).toLowerCase()
                );
                return (
                  <details
                    key={call.id}
                    className="bg-surface border border-custom rounded-lg overflow-hidden"
                    open={flagged.indexOf(call) === 0}
                  >
                    <summary className="flex items-center justify-between p-3 font-bold text-main">
                      <span>
                        <span
                          className={
                            call.risk === "High" ? "text-rose-400" : "text-amber-400"
                          }
                        >
                          [{call.risk.toUpperCase()} RISK]
                        </span>{" "}
                        {call.caller} - {call.purpose}
                      </span>
                      <svg
                        className="chevron w-4 h-4 text-sub"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </summary>
                    <div className="p-3 pt-0 border-t border-custom/40 space-y-2 mt-2 text-main">
                      <p>
                        <strong>Score:</strong> {call.score} &bull; <strong>Time:</strong> {call.time}
                      </p>
                      <p>
                        <strong>Explanation:</strong> {call.explanation}
                      </p>
                      <p>
                        <strong>Recommended Action:</strong> {call.action}
                      </p>

                      {call.signals_parsed?.length > 0 && (
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-sub uppercase">
                              <th className="py-1 pr-2">Signal</th>
                              <th className="py-1 pr-2">Pts</th>
                              <th className="py-1">Evidence</th>
                            </tr>
                          </thead>
                          <tbody>
                            {call.signals_parsed.map((s) => (
                              <tr key={s.signal} className="border-t border-custom/40">
                                <td className="py-1 pr-2 font-semibold">{s.signal}</td>
                                <td className="py-1 pr-2">+{s.points}</td>
                                <td className="py-1 text-sub">"{s.evidence}"</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}

                      <pre className="whitespace-pre-wrap bg-sidebar border border-custom p-2.5 rounded text-sub">
                        {call.transcript}
                      </pre>

                      {isBlocked ? (
                        <p className="text-sub italic">
                          Caller '{call.caller}' is already on your blocked list.
                        </p>
                      ) : (
                        <button
                          onClick={() => handleBlock(call)}
                          className="bg-rose-500 text-white font-bold px-3 py-2 rounded-lg text-xs hover:bg-rose-600 transition"
                        >
                          Approve: block '{call.caller}'
                        </button>
                      )}
                    </div>
                  </details>
                );
              })
            )}
          </div>
        </div>

        {/* Blocked callers */}
        <div className="bg-sidebar border border-custom rounded-lg p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-sub">
            Confirmed Blocked Callers
          </h3>
          <div className="space-y-2 text-xs max-h-[520px] overflow-y-auto pr-1">
            {blocked.length === 0 ? (
              <p className="text-sub italic">
                No blocked callers yet. Blocking only happens when you approve it here.
              </p>
            ) : (
              blocked.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between bg-surface border border-custom rounded-lg p-3"
                >
                  <span className="font-bold text-main">{c.name}</span>
                  <span className="text-rose-400 font-semibold uppercase">Blocked</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
