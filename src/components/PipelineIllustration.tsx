export function PipelineIllustration() {
  return (
    <div
      className="mt-6 overflow-hidden"
      style={{
        backgroundColor: "var(--bg-surface)",
        border: "1.5px solid var(--ink-primary)",
        borderRadius: "var(--radius-card)",
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 800 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-auto w-full"
      >
        <defs>
          <pattern
            id="pipeDots"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="10" cy="10" r="1" fill="#0B0B0D" opacity="0.1" />
          </pattern>
        </defs>
        <rect width="800" height="220" fill="url(#pipeDots)" />

        {/* Connectors */}
        <path d="M 210 110 L 284 110" stroke="#0B0B0D" strokeWidth="2.5" />
        <polygon points="290,110 278,103 278,117" fill="#0B0B0D" />

        <path d="M 480 110 L 554 110" stroke="#0B0B0D" strokeWidth="2.5" />
        <polygon points="560,110 548,103 548,117" fill="#0B0B0D" />

        {/* Stage 1: GH Archive */}
        <g transform="translate(36 52)">
          <rect x="4" y="4" width="174" height="116" rx="14" fill="#0B0B0D" />
          <rect x="0" y="0" width="174" height="116" rx="14" fill="#FCFCFA" stroke="#0B0B0D" strokeWidth="2" />
          <rect x="16" y="16" width="44" height="20" rx="10" fill="#A578FF" stroke="#0B0B0D" strokeWidth="1.5" />
          <text x="38" y="30" textAnchor="middle" fill="#0B0B0D" fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono), monospace">01</text>
          <text x="16" y="64" fill="#0B0B0D" fontSize="16" fontWeight="700" fontFamily="var(--font-display), sans-serif">GH Archive</text>
          <text x="16" y="86" fill="#43434A" fontSize="12" fontFamily="var(--font-body), sans-serif">Hourly .json.gz stream</text>
          <text x="16" y="102" fill="#43434A" fontSize="12" fontFamily="var(--font-body), sans-serif">Global PR discovery</text>
        </g>

        {/* Stage 2: Bot Filter + GraphQL */}
        <g transform="translate(292 52)">
          <rect x="4" y="4" width="188" height="116" rx="14" fill="#0B0B0D" />
          <rect x="0" y="0" width="188" height="116" rx="14" fill="#D2FF28" stroke="#0B0B0D" strokeWidth="2" />
          <rect x="16" y="16" width="44" height="20" rx="10" fill="#0B0B0D" />
          <text x="38" y="30" textAnchor="middle" fill="#FCFCFA" fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono), monospace">02</text>
          <text x="16" y="64" fill="#0B0B0D" fontSize="16" fontWeight="700" fontFamily="var(--font-display), sans-serif">GraphQL + Filter</text>
          <text x="16" y="86" fill="#0B0B0D" fontSize="12" fontFamily="var(--font-body), sans-serif">Strips [bot] &amp; core PRs</text>
          <text x="16" y="102" fill="#0B0B0D" fontSize="12" fontFamily="var(--font-body), sans-serif">P50 / P90 merge times</text>
        </g>

        {/* Stage 3: Velocity Index */}
        <g transform="translate(562 52)">
          <rect x="4" y="4" width="202" height="116" rx="14" fill="#0B0B0D" />
          <rect x="0" y="0" width="202" height="116" rx="14" fill="#A578FF" stroke="#0B0B0D" strokeWidth="2" />
          <rect x="16" y="16" width="44" height="20" rx="10" fill="#FCFCFA" stroke="#0B0B0D" strokeWidth="1.5" />
          <text x="38" y="30" textAnchor="middle" fill="#0B0B0D" fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono), monospace">03</text>
          <text x="16" y="64" fill="#0B0B0D" fontSize="16" fontWeight="700" fontFamily="var(--font-display), sans-serif">Velocity Index</text>
          <text x="16" y="86" fill="#0B0B0D" fontSize="12" fontFamily="var(--font-body), sans-serif">0–100 contributor score</text>
          <text x="16" y="102" fill="#0B0B0D" fontSize="12" fontFamily="var(--font-body), sans-serif">Searchable SQLite / Turso</text>
        </g>
      </svg>
    </div>
  );
}
