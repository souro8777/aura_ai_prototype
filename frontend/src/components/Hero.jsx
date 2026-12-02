import Logo from "./Logo.jsx";

/** Top hero header: full-form brand title + live status pill. */
export default function Hero({ status }) {
  return (
    <header className="flex flex-col md:flex-row md:items-center justify-between pb-4 mb-6 border-b border-custom gap-4">
      <div className="flex items-center gap-4">
        <Logo size={44} idSuffix="hero" />
        <div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight brand-gradient-text leading-tight">
            Automated User Reception &amp; Assistance
          </h1>
          <div className="text-[0.75rem] font-bold uppercase tracking-wider text-sub mt-0.5">
            AURA AI
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 self-start md:self-auto bg-surface border border-custom px-3 py-1.5 rounded-full">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-xs font-bold text-main">
          {status} &bull; Shield Active
        </span>
      </div>
    </header>
  );
}
