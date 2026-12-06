"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, GraduationCap, GitPullRequest } from "lucide-react";
import type { UniversitySummary } from "@/lib/universities";
import { AddUniversityModal } from "./AddUniversityModal";

interface UniversitiesDirectoryProps {
  initialUniversities: UniversitySummary[];
}

export function UniversitiesDirectory({
  initialUniversities,
}: UniversitiesDirectoryProps) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<"all" | "NIRF India" | "Global">("all");
  const [addUniOpen, setAddUniOpen] = useState(false);

  const counts = useMemo(() => {
    const nirf = initialUniversities.filter(
      (u) => u.rankingCategory === "NIRF India"
    ).length;
    const global = initialUniversities.filter(
      (u) => u.rankingCategory === "Global"
    ).length;
    return { all: initialUniversities.length, nirf, global };
  }, [initialUniversities]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return initialUniversities.filter((u) => {
      if (category !== "all" && u.rankingCategory !== category) return false;
      if (!needle) return true;
      return (
        u.name.toLowerCase().includes(needle) ||
        u.shortName.toLowerCase().includes(needle) ||
        u.country.toLowerCase().includes(needle) ||
        u.domain.toLowerCase().includes(needle) ||
        u.githubOrgs.some((o) => o.toLowerCase().includes(needle))
      );
    });
  }, [initialUniversities, q, category]);

  return (
    <div>
      {/* Search + Ranking tabs */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--ink-muted)" }}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search universities"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search IIT, NIT, BITS, MIT, Waterloo, country..."
            className="control-input w-full py-2.5 pl-10 pr-4 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Ranking filter">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "NIRF India", label: `NIRF India (${counts.nirf})` },
              { id: "Global", label: `Global (${counts.global})` },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className="btn-press rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: "var(--ink-primary)",
                        color: "var(--bg-surface)",
                      }
                    : {
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--ink-primary)",
                        border: "1px solid var(--border-strong)",
                      }
                }
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAddUniOpen(true)}
            className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer"
          >
            <GitPullRequest className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Add university via PR
          </button>
        </div>
      </div>

      {/* Grid of universities */}
      {filtered.length === 0 ? (
        <div className="surface-card mt-6 p-10 text-center">
          <p className="font-display text-lg font-medium">No universities found</p>
          <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
            Try searching by acronym (IIT, NIT, CMU, NUS) or country name.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((uni) => {
            const isNirf = uni.rankingCategory === "NIRF India";
            return (
              <Link
                key={uni.slug}
                href={`/universities/${uni.slug}`}
                className="surface-card surface-card-interactive btn-press flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={
                        isNirf
                          ? {
                              backgroundColor: "var(--accent-lime)",
                              color: "var(--ink-primary)",
                              border: "1px solid var(--ink-primary)",
                            }
                          : {
                              backgroundColor: "var(--accent-violet-soft)",
                              color: "var(--accent-violet-ink)",
                            }
                      }
                    >
                      {isNirf ? `NIRF #${uni.rankingPosition}` : `Global #${uni.rankingPosition}`}
                    </span>
                    <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                      {uni.country}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <GraduationCap
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--ink-muted)" }}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h2
                      className="font-display truncate text-lg font-semibold"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {uni.shortName}
                    </h2>
                  </div>

                  <p
                    className="mt-1 line-clamp-1 text-xs"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {uni.name}
                  </p>

                  {uni.githubOrgs.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {uni.githubOrgs.slice(0, 3).map((org) => (
                        <span
                          key={org}
                          className="font-mono-num rounded-md px-2 py-0.5 text-xs"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          @{org}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className="mt-4 flex items-center justify-between border-t pt-3 font-mono-num text-xs"
                  style={{
                    borderColor: "var(--border-hairline)",
                    color: "var(--ink-muted)",
                  }}
                >
                  <span>{uni.repoCount} indexed repos</span>
                  <span>{uni.mergedPrs30d} PRs (30d)</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {addUniOpen && <AddUniversityModal onClose={() => setAddUniOpen(false)} />}
    </div>
  );
}
