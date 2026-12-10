"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark, Compass } from "lucide-react";
import type { RepoListItem } from "@/lib/queries";
import {
  formatCompactNumber,
  formatMergeDuration,
  formatRelativeTime,
} from "@/lib/metrics";
import { Sparkline } from "./Sparkline";
import { BookmarkButton } from "./BookmarkButton";
import { trackRepoClick } from "@/lib/track-client";

interface SavedReposListProps {
  initialItems: Array<RepoListItem & { savedAt: number }>;
}

function scoreStyle(score: number) {
  if (score >= 80) {
    return {
      backgroundColor: "var(--accent-sun)",
      color: "var(--ink-on-accent)",
      borderColor: "var(--ink-outline)",
    };
  }
  if (score >= 60) {
    return {
      backgroundColor: "var(--accent-violet-soft)",
      color: "var(--accent-violet-ink)",
      borderColor: "var(--accent-violet)",
    };
  }
  return {
    backgroundColor: "var(--bg-subtle)",
    color: "var(--ink-secondary)",
    borderColor: "var(--border-strong)",
  };
}

export function SavedReposList({ initialItems }: SavedReposListProps) {
  const [items, setItems] = useState(initialItems);

  if (items.length === 0) {
    return (
      <div className="surface-card mt-8 p-10 text-center">
        <div
          className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center"
          style={{
            backgroundColor: "var(--accent-coral-soft)",
            color: "var(--accent-coral)",
            border: "2px solid var(--ink-outline)",
          }}
        >
          <Bookmark className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </div>
        <h2
          className="font-display text-xl font-semibold"
          style={{ color: "var(--ink-primary)" }}
        >
          No saved repositories yet
        </h2>
        <p
          className="mx-auto mt-2 max-w-md text-sm"
          style={{ color: "var(--ink-secondary)" }}
        >
          Bookmark fast-merging repositories from the Tank or Directory to keep a
          personal shortlist ready for your next pull request.
        </p>
        <Link
          href="/#directory"
          className="btn-press btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold"
        >
          <Compass className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Explore the Tank
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center justify-between">
        <p
          className="font-mono-num text-sm"
          style={{ color: "var(--ink-muted)" }}
        >
          {items.length} saved {items.length === 1 ? "repository" : "repositories"}
        </p>
      </div>

      {items.map((repo) => {
        const badge = scoreStyle(repo.velocityScore);
        return (
          <article
            key={repo.id}
            className="surface-card surface-card-interactive row-instant p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="font-mono-num inline-flex h-8 w-10 shrink-0 items-center justify-center border-2 text-xs font-bold"
                    style={badge}
                  >
                    {repo.velocityScore}
                  </span>
                  <Link
                    href={`/repo/${repo.owner}/${repo.name}`}
                    className="font-display truncate text-base font-bold hover:underline sm:text-lg"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    {repo.fullName}
                  </Link>
                  {repo.primaryLanguage && (
                    <span
                      className="px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--ink-primary)",
                        border: "2px solid var(--ink-outline)",
                      }}
                    >
                      {repo.primaryLanguage}
                    </span>
                  )}
                </div>

                {repo.description && (
                  <p
                    className="mt-2 line-clamp-2 text-sm"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {repo.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono-num text-xs">
                  <span style={{ color: "var(--ink-primary)" }}>
                    <strong>{repo.mergedPrs30d}</strong> human PRs (30d)
                  </span>
                  <span style={{ color: "var(--accent-violet-ink)" }}>
                    {repo.externalMergedPrs30d} external (
                    {Math.round(repo.externalMergeRate * 100)}%)
                  </span>
                  <span style={{ color: "var(--ink-secondary)" }}>
                    Median {formatMergeDuration(repo.medianMergeHours)}
                  </span>
                  <span style={{ color: "var(--ink-muted)" }}>
                    {formatCompactNumber(repo.stars)} stars · Merged{" "}
                    {formatRelativeTime(repo.lastPrMergedAt)}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <div className="hidden sm:block">
                  <Sparkline values={repo.sparkline} />
                </div>
                <BookmarkButton
                  repoId={repo.id}
                  initialSaved={true}
                  onToggle={(saved) => {
                    if (!saved) {
                      setItems((prev) => prev.filter((r) => r.id !== repo.id));
                    }
                  }}
                />
                <a
                  href={repo.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackRepoClick(repo.fullName)}
                  className="btn-press btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                >
                  GitHub
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
