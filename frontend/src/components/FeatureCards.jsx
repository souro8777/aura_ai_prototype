const CARDS = [
  {
    number: "01",
    title: "Smart Reception",
    accent: "border-t-violet-500",
    numberColor: "text-violet-accent",
    delay: "0s",
    body: "Automated caller triage with contextual availability responses when you are occupied.",
  },
  {
    number: "02",
    title: "Heuristic Fraud Shield",
    accent: "border-t-sky-400",
    numberColor: "text-electric-blue",
    delay: "1.5s",
    body: "Deterministic 6-vector analysis flags OTP theft, urgency, bank impersonation, and malicious links.",
  },
  {
    number: "03",
    title: "Emergency Pass-Through",
    accent: "border-t-emerald-400",
    numberColor: "text-emerald-400",
    delay: "3s",
    body: "Trusted hospital, medical, and family urgent notices bypass restrictions instantly.",
  },
];

/** Floating capability showcase cards above the tabs. */
export default function FeatureCards() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {CARDS.map((card) => (
        <div
          key={card.number}
          className={`floating-card bg-surface border border-custom rounded-xl p-4 shadow-lg border-t-2 ${card.accent}`}
          style={{ animationDelay: card.delay }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-sub">{card.title}</span>
            <span className={`text-xs font-black ${card.numberColor}`}>{card.number}</span>
          </div>
          <p className="text-xs text-main leading-relaxed">{card.body}</p>
        </div>
      ))}
    </div>
  );
}
