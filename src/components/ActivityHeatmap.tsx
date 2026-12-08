"use client";

import { useState } from "react";
import type { HeatmapDay } from "@/lib/activity";

interface ActivityHeatmapProps {
  days: HeatmapDay[];
  totalContributions: number;
}

const LEVEL_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "var(--heat-0)",
  1: "var(--heat-1)",
  2: "var(--heat-2)",
  3: "var(--heat-3)",
  4: "var(--heat-4)",
};

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${MONTH_NAMES[monthIdx] ?? parts[1]} ${day}, ${parts[0]}`;
}

export function ActivityHeatmap({
  days,
  totalContributions,
}: ActivityHeatmapProps) {
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

  // Group 112 sequential days into 16 columns of 7 days each
  const weeks: HeatmapDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  // Determine month label for each week column when the month changes
  let lastMonth = "";
  const weekLabels = weeks.map((week) => {
    const firstDate = week[0]?.date ?? "";
    const monthPart = firstDate.slice(5, 7);
    if (monthPart && monthPart !== lastMonth) {
      lastMonth = monthPart;
      const idx = Number(monthPart) - 1;
      return MONTH_NAMES[idx] ?? "";
    }
    return "";
  });

  return (
    <div className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            className="font-display text-lg font-semibold"
            style={{ color: "var(--ink-primary)" }}
          >
            Contribution bar (16 weeks)
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
            {selectedDay
              ? `${formatShortDate(selectedDay.date)}: ${selectedDay.count} ${
                  selectedDay.count === 1 ? "PR" : "PRs"
                }`
              : `${totalContributions} verified public ${
                  totalContributions === 1 ? "PR" : "PRs"
                } in the last 16 weeks`}
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 text-xs"
          style={{ color: "var(--ink-muted)" }}
          aria-label="Contribution intensity legend"
        >
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-3 w-3 rounded-[3px]"
              style={{
                backgroundColor: LEVEL_BG[lvl],
                border:
                  lvl === 0
                    ? "1px solid var(--border-hairline)"
                    : "1px solid rgba(11, 11, 13, 0.12)",
              }}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Scrollable on very narrow screens so cells stay crisp and tappable */}
      <div className="mt-5 overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* Month headers */}
          <div className="mb-1.5 grid grid-cols-16 gap-1.5 pl-0">
            {weekLabels.map((label, idx) => (
              <span
                key={idx}
                className="font-mono-num text-[11px]"
                style={{ color: "var(--ink-muted)" }}
              >
                {label}
              </span>
            ))}
          </div>

          {/* 16 columns x 7 rows green activity bar */}
          <div
            className="grid grid-cols-16 gap-1.5"
            role="grid"
            aria-label="16-week contribution activity heatmap"
          >
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5" role="row">
                {week.map((day) => {
                  const isSelected = selectedDay?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      onMouseEnter={() => setSelectedDay(day)}
                      title={`${formatShortDate(day.date)}: ${day.count} ${
                        day.count === 1 ? "PR" : "PRs"
                      }`}
                      aria-label={`${formatShortDate(day.date)}: ${day.count} ${
                        day.count === 1 ? "PR" : "PRs"
                      }`}
                      className="aspect-square w-full min-w-[14px] rounded-[4px] cursor-pointer"
                      style={{
                        backgroundColor: LEVEL_BG[day.level],
                        border: isSelected
                          ? "1.5px solid var(--ink-primary)"
                          : day.level === 0
                            ? "1px solid var(--border-hairline)"
                            : "1px solid rgba(11, 11, 13, 0.14)",
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
