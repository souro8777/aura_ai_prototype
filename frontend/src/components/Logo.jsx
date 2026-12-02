/** AURA AI shield logo (SVG). */
export default function Logo({ size = 34, idSuffix = "main" }) {
  const gradId = `auraGrad-${idSuffix}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ verticalAlign: "middle" }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <path
        d="M50 10 L84 26 C84 60 50 88 50 88 C50 88 16 60 16 26 Z"
        fill="rgba(139, 92, 246, 0.16)"
        stroke={`url(#${gradId})`}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <circle
        cx="50"
        cy="46"
        r="16"
        stroke={`url(#${gradId})`}
        strokeWidth="3.5"
        strokeDasharray="4 3"
      />
      <circle cx="50" cy="46" r="6" fill={`url(#${gradId})`} />
      <line x1="32" y1="41" x2="32" y2="51" stroke={`url(#${gradId})`} strokeWidth="3" strokeLinecap="round" />
      <line x1="26" y1="44" x2="26" y2="48" stroke={`url(#${gradId})`} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="68" y1="41" x2="68" y2="51" stroke={`url(#${gradId})`} strokeWidth="3" strokeLinecap="round" />
      <line x1="74" y1="44" x2="74" y2="48" stroke={`url(#${gradId})`} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
