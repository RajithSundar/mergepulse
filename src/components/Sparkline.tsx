interface SparklineProps {
  values: number[];
  label?: string;
}

export function Sparkline({ values, label = "14-day merged PRs" }: SparklineProps) {
  const data = values.length > 0 ? values : Array(14).fill(0);
  const max = Math.max(1, ...data);
  const width = 96;
  const height = 28;
  const gap = 2;
  const barWidth = Math.max(2, (width - gap * (data.length - 1)) / data.length);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="block shrink-0"
    >
      {data.map((val, idx) => {
        const barHeight = val === 0 ? 2 : Math.max(4, Math.round((val / max) * (height - 2)));
        const x = idx * (barWidth + gap);
        const y = height - barHeight;
        const isPeak = val > 0 && val === max;
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={barWidth}
            height={barHeight}
            rx={1.5}
            fill={
              val === 0
                ? "var(--bg-subtle)"
                : isPeak
                ? "var(--accent-violet-ink)"
                : "var(--ink-primary)"
            }
          />
        );
      })}
    </svg>
  );
}
