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

  // Show month label only when the month changes AND at least 2 columns away from the previous label
  let lastMonth = "";
  let lastLabeledWeek = -3;
  const weekLabels = weeks.map((week, idx) => {
    const firstDate = week[0]?.date ?? "";
    const monthPart = firstDate.slice(5, 7);
    if (monthPart && monthPart !== lastMonth) {
      lastMonth = monthPart;
      if (idx - lastLabeledWeek >= 2) {
        lastLabeledWeek = idx;
        const mIdx = Number(monthPart) - 1;
        return MONTH_NAMES[mIdx] ?? "";
      }
    }
    return "";
  });

  return (
    <div className="surface-card flex h-full flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            className="font-display text-sm font-semibold"
            style={{ color: "var(--ink-primary)" }}
          >
            Contribution bar (16 weeks)
          </h2>
          <p
            className="mt-0.5 truncate font-mono-num text-xs"
            style={{ color: "var(--ink-muted)" }}
          >
            {selectedDay
              ? `${formatShortDate(selectedDay.date)}: ${selectedDay.count} ${
                  selectedDay.count === 1 ? "PR" : "PRs"
                }`
              : `${totalContributions} verified ${
                  totalContributions === 1 ? "PR" : "PRs"
                } in 16 weeks`}
          </p>
        </div>

        <div
          className="flex shrink-0 items-center gap-1 text-[11px]"
          style={{ color: "var(--ink-muted)" }}
          aria-label="Contribution intensity legend"
        >
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-2.5 w-2.5 rounded-[2px]"
              style={{
                backgroundColor: LEVEL_BG[lvl],
                border:
                  lvl === 0
                    ? "1px solid var(--border-hairline)"
                    : "1px solid rgba(11, 11, 13, 0.14)",
              }}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Crisp GitHub/LeetCode-sized fixed 14px cells (never stretched across viewport) */}
      <div className="mt-4 overflow-x-auto pb-0.5">
        <div className="inline-flex flex-col">
          {/* Month headers aligned to 16 fixed-width columns */}
          <div className="mb-1.5 flex gap-1">
            {weekLabels.map((label, idx) => (
              <span
                key={idx}
                className="w-4 shrink-0 font-mono-num text-[10px] leading-none"
                style={{ color: "var(--ink-muted)" }}
              >
                {label}
              </span>
            ))}
          </div>

          {/* 16 columns x 7 rows */}
          <div
            className="flex gap-1"
            role="grid"
            aria-label="16-week contribution activity heatmap"
          >
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1" role="row">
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
                      className="h-4 w-4 shrink-0 rounded-[3px] cursor-pointer"
                      style={{
                        backgroundColor: LEVEL_BG[day.level],
                        border: isSelected
                          ? "1.5px solid var(--ink-primary)"
                          : day.level === 0
                            ? "1px solid var(--border-hairline)"
                            : "1px solid rgba(11, 11, 13, 0.16)",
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
