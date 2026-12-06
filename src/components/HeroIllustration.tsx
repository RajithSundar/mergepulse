export function HeroIllustration() {
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        backgroundColor: "var(--accent-violet)",
        borderRadius: "var(--radius-panel)",
        border: "1.5px solid var(--ink-primary)",
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 560 480"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-auto w-full"
      >
        <defs>
          <pattern
            id="isoDotGrid"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="14" cy="14" r="1.4" fill="#0B0B0D" opacity="0.16" />
          </pattern>
        </defs>

        {/* Subtle architectural dot matrix */}
        <rect width="560" height="480" fill="url(#isoDotGrid)" />

        {/* Corner registration marks */}
        <g stroke="#0B0B0D" strokeWidth="1.5" opacity="0.45">
          <path d="M22 22h10M27 17v10" />
          <path d="M528 22h10M533 17v10" />
          <path d="M22 458h10M27 453v10" />
          <path d="M528 458h10M533 453v10" />
        </g>

        {/* Incoming left human PR branch rail */}
        <path
          d="M 88 122 L 194 182"
          stroke="#0B0B0D"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Incoming right human PR branch rail */}
        <path
          d="M 472 122 L 366 182"
          stroke="#0B0B0D"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Bot-rejection side rail (dashed, deflected away from merge cube) */}
        <path
          d="M 146 155 L 88 188 L 88 260"
          stroke="#0B0B0D"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Deflected bot node */}
        <g transform="translate(88 274)">
          <circle cx="0" cy="0" r="18" fill="#0B0B0D" />
          <circle cx="0" cy="0" r="12" fill="#A578FF" stroke="#FCFCFA" strokeWidth="1.5" />
          <path
            d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5"
            stroke="#0B0B0D"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* Incoming left human PR token */}
        <g transform="translate(122 141)">
          <circle cx="3" cy="4" r="17" fill="#0B0B0D" />
          <circle cx="0" cy="0" r="17" fill="#FCFCFA" stroke="#0B0B0D" strokeWidth="2.5" />
          <path
            d="M -5.5 0.5 L -1.5 4.5 L 6.5 -4.5"
            stroke="#0B0B0D"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Incoming right external PR token */}
        <g transform="translate(438 141)">
          <circle cx="3" cy="4" r="17" fill="#0B0B0D" />
          <circle cx="0" cy="0" r="17" fill="#D2FF28" stroke="#0B0B0D" strokeWidth="2.5" />
          <path
            d="M -5.5 0.5 L -1.5 4.5 L 6.5 -4.5"
            stroke="#0B0B0D"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Outgoing merged stream to main */}
        <path
          d="M 280 330 L 280 404"
          stroke="#0B0B0D"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <polygon points="280,410 272,396 288,396" fill="#0B0B0D" />

        {/* Hard offset ink shadow under isometric cube */}
        <polygon
          points="292,150 375,198 375,294 292,342 209,294 209,198"
          fill="#0B0B0D"
        />

        {/* True 30-degree Isometric Merge Cube (center 280,232 | dx=83, dy=48) */}
        <g>
          {/* Top face: crisp alabaster white */}
          <polygon
            points="280,136 363,184 280,232 197,184"
            fill="#FCFCFA"
            stroke="#0B0B0D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Inner recessed isometric portal on top face */}
          <polygon
            points="280,154 333,184 280,214 227,184"
            fill="#0B0B0D"
          />
          {/* Acid-lime merge ring floating in portal */}
          <ellipse
            cx="280"
            cy="184"
            rx="22"
            ry="12.5"
            fill="none"
            stroke="#D2FF28"
            strokeWidth="4.5"
          />
          <circle cx="280" cy="184" r="4.5" fill="#FCFCFA" />

          {/* Left face: acid lime */}
          <polygon
            points="197,184 280,232 280,328 197,280"
            fill="#D2FF28"
            stroke="#0B0B0D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Isometric velocity bars on left face */}
          <g fill="#0B0B0D">
            <polygon points="212,216 265,247 265,257 212,226" />
            <polygon points="212,238 250,260 250,270 212,248" />
            <polygon points="212,260 265,291 265,301 212,270" />
          </g>

          {/* Right face: jet ink black */}
          <polygon
            points="280,232 363,184 363,280 280,328"
            fill="#0B0B0D"
            stroke="#0B0B0D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Clean git-merge symbol projected onto right face */}
          <g transform="translate(300 226) skewY(-29)">
            <circle cx="8" cy="12" r="5.5" fill="#D2FF28" />
            <circle cx="38" cy="12" r="5.5" fill="#A578FF" />
            <circle cx="23" cy="48" r="6" fill="#FCFCFA" />
            <path
              d="M 8 18 L 8 28 C 8 36 23 34 23 42 M 38 18 L 38 28 C 38 36 23 34 23 42"
              stroke="#D2FF28"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* Floating top-left badge: external PR */}
        <g transform="translate(36 42)">
          <rect x="4" y="4" width="136" height="36" rx="18" fill="#0B0B0D" />
          <rect
            x="0"
            y="0"
            width="136"
            height="36"
            rx="18"
            fill="#FCFCFA"
            stroke="#0B0B0D"
            strokeWidth="2"
          />
          <circle cx="20" cy="18" r="7" fill="#D2FF28" stroke="#0B0B0D" strokeWidth="1.75" />
          <text
            x="36"
            y="22.5"
            fill="#0B0B0D"
            fontSize="13"
            fontWeight="600"
            fontFamily="var(--font-body), sans-serif"
          >
            external PR
          </text>
        </g>

        {/* Floating top-right badge: bots filtered */}
        <g transform="translate(390 42)">
          <rect x="4" y="4" width="134" height="36" rx="18" fill="#0B0B0D" />
          <rect
            x="0"
            y="0"
            width="134"
            height="36"
            rx="18"
            fill="#0B0B0D"
            stroke="#FCFCFA"
            strokeWidth="1.5"
          />
          <circle cx="20" cy="18" r="6" fill="#A578FF" />
          <text
            x="35"
            y="22.5"
            fill="#FCFCFA"
            fontSize="13"
            fontWeight="500"
            fontFamily="var(--font-body), sans-serif"
          >
            bots filtered
          </text>
        </g>

        {/* Bottom-left metric card: turnaround speed */}
        <g transform="translate(36 364)">
          <rect x="4" y="4" width="136" height="78" rx="14" fill="#0B0B0D" />
          <rect
            x="0"
            y="0"
            width="136"
            height="78"
            rx="14"
            fill="#D2FF28"
            stroke="#0B0B0D"
            strokeWidth="2"
          />
          <text
            x="16"
            y="26"
            fill="#0B0B0D"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="var(--font-body), sans-serif"
          >
            median merge
          </text>
          <text
            x="16"
            y="58"
            fill="#0B0B0D"
            fontSize="26"
            fontWeight="700"
            fontFamily="var(--font-mono), monospace"
          >
            3.2h
          </text>
        </g>

        {/* Bottom-center merged pill */}
        <g transform="translate(212 414)">
          <rect x="3" y="3" width="136" height="32" rx="16" fill="#0B0B0D" />
          <rect
            x="0"
            y="0"
            width="136"
            height="32"
            rx="16"
            fill="#FCFCFA"
            stroke="#0B0B0D"
            strokeWidth="2"
          />
          <text
            x="68"
            y="20.5"
            textAnchor="middle"
            fill="#0B0B0D"
            fontSize="12.5"
            fontWeight="600"
            fontFamily="var(--font-mono), monospace"
          >
            merged → main
          </text>
        </g>

        {/* Bottom-right metric card: cadence bars */}
        <g transform="translate(388 364)">
          <rect x="4" y="4" width="136" height="78" rx="14" fill="#0B0B0D" />
          <rect
            x="0"
            y="0"
            width="136"
            height="78"
            rx="14"
            fill="#FCFCFA"
            stroke="#0B0B0D"
            strokeWidth="2"
          />
          <text
            x="16"
            y="25"
            fill="#0B0B0D"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="var(--font-body), sans-serif"
          >
            30d cadence
          </text>
          <g transform="translate(16 36)">
            <rect x="0" y="16" width="12" height="14" rx="2" fill="#0B0B0D" />
            <rect x="18" y="10" width="12" height="20" rx="2" fill="#0B0B0D" />
            <rect x="36" y="13" width="12" height="17" rx="2" fill="#0B0B0D" />
            <rect x="54" y="4" width="12" height="26" rx="2" fill="#A578FF" stroke="#0B0B0D" strokeWidth="1.5" />
            <rect x="72" y="8" width="12" height="22" rx="2" fill="#0B0B0D" />
            <rect x="90" y="0" width="12" height="30" rx="2" fill="#D2FF28" stroke="#0B0B0D" strokeWidth="1.5" />
          </g>
        </g>
      </svg>
    </div>
  );
}
