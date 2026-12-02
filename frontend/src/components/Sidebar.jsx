import Logo from "./Logo.jsx";

function Chevron() {
  return (
    <svg
      className="chevron w-4 h-4 text-sub"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
    </svg>
  );
}

/**
 * Left sidebar: brand header + collapsible settings panels.
 * Theme and availability are persisted server-side via /api/settings.
 */
export default function Sidebar({ settings, config, onThemeChange, onStatusChange }) {
  const availabilityOptions = config?.availabilityOptions || ["Available", "Busy", "Do Not Disturb"];
  const status = settings.status || "Busy";

  return (
    <aside className="w-full md:w-80 bg-sidebar border-b md:border-b-0 md:border-r border-custom flex flex-col p-5 shrink-0 z-20">
      {/* Brand header */}
      <div className="mb-5 pb-4 border-b border-custom">
        <div className="flex items-center gap-3">
          <Logo size={34} idSuffix="sidebar" />
          <span className="text-2xl font-black tracking-tight brand-gradient-text">AURA AI</span>
        </div>
        <div className="text-[0.68rem] font-bold uppercase tracking-wider text-sub mt-1">
          Automated User Reception &amp; Assistance
        </div>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto pr-1">
        {/* Interface theme */}
        <details className="bg-surface border border-custom rounded-lg overflow-hidden group">
          <summary className="flex items-center justify-between p-3 font-bold text-sm text-main transition">
            <span>Interface Theme</span>
            <Chevron />
          </summary>
          <div className="p-3 pt-0 border-t border-custom/40 space-y-2 mt-2">
            {["Dark Mode", "Light Mode"].map((theme) => (
              <label
                key={theme}
                className="flex items-center gap-3 cursor-pointer py-1.5 px-2 rounded hover:bg-white/5 transition"
              >
                <input
                  type="radio"
                  name="themeRadio"
                  value={theme}
                  checked={(settings.theme || "Dark Mode") === theme}
                  onChange={() => onThemeChange(theme)}
                  className="accent-violet-500"
                />
                <span className="text-sm font-semibold text-main">{theme}</span>
              </label>
            ))}
          </div>
        </details>

        {/* Availability */}
        <details className="bg-surface border border-custom rounded-lg overflow-hidden group">
          <summary className="flex items-center justify-between p-3 font-bold text-sm text-main transition">
            <span>
              Your Availability (<span>{status}</span>)
            </span>
            <Chevron />
          </summary>
          <div className="p-3 pt-0 border-t border-custom/40 space-y-1.5 mt-2">
            {availabilityOptions.map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-3 cursor-pointer py-1.5 px-2 rounded hover:bg-white/5 transition"
              >
                <input
                  type="radio"
                  name="statusRadio"
                  value={opt}
                  checked={status === opt}
                  onChange={() => onStatusChange(opt)}
                  className="accent-violet-500"
                />
                <span className="text-xs font-semibold text-main">{opt}</span>
              </label>
            ))}
          </div>
        </details>

        {/* Risk scoring protocol */}
        <details className="bg-surface border border-custom rounded-lg overflow-hidden group">
          <summary className="flex items-center justify-between p-3 font-bold text-sm text-main transition">
            <span>Risk Scoring Protocol</span>
            <Chevron />
          </summary>
          <div className="p-3 pt-0 border-t border-custom/40 text-xs leading-relaxed text-sub space-y-1 mt-2">
            <p>
              <strong className="text-emerald-400">Low (0 - 2 pts):</strong> Standard / Verified Call
            </p>
            <p>
              <strong className="text-amber-400">Medium (3 - 5 pts):</strong> Suspicious Trigger Signals
            </p>
            <p>
              <strong className="text-rose-400">High (6+ pts):</strong> Severe Fraud / Threat Vector
            </p>
          </div>
        </details>

        {/* Engine details */}
        <details className="bg-surface border border-custom rounded-lg overflow-hidden group">
          <summary className="flex items-center justify-between p-3 font-bold text-sm text-main transition">
            <span>Settings &amp; Engine Details</span>
            <Chevron />
          </summary>
          <div className="p-3 pt-0 border-t border-custom/40 text-xs text-sub space-y-1.5 mt-2">
            <p>
              <strong>Screening Engine:</strong> {config?.engine?.name || "AURA Security Core"}
            </p>
            <p>
              <strong>Status:</strong> Active &amp; Monitoring
            </p>
            <p>
              <strong>Protocol:</strong> {config?.engine?.protocol || "Deterministic 6-Vector Heuristics"}
            </p>
            <hr className="border-custom/50 my-2" />
            <p>
              <strong>AI Assistant:</strong>{" "}
              {config?.aiConfigured ? "Claude connected" : "Offline heuristic mode"}
            </p>
            <p>
              <strong>Storage:</strong> Server SQLite database
            </p>
            <p>
              <strong>Active Theme:</strong> {settings.theme || "Dark Mode"}
            </p>
          </div>
        </details>
      </div>

      <div className="mt-4 pt-3 border-t border-custom text-[0.7rem] text-sub text-center">
        Advisory protection system &bull; User confirms all blocks
      </div>
    </aside>
  );
}
