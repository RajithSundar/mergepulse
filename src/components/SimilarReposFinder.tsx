"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  GitBranch,
  GitCompareArrows,
  Search,
  Users,
} from "lucide-react";
import type { SimilarMatch } from "@/lib/similarity";
import { formatCompactNumber, formatMergeDuration } from "@/lib/metrics";
import { trackRepoClick } from "@/lib/track-client";

interface UserRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  primaryLanguage: string | null;
  topics: string[];
  stars: number;
  isFork: boolean;
  htmlUrl: string;
  updatedAt: string;
}

export function SimilarReposFinder({ userLogin }: { userLogin: string }) {
  const [myRepos, setMyRepos] = useState<UserRepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [reposError, setReposError] = useState<string | null>(null);
  const [filterText, setFilterText] = useState("");

  const [selectedRepo, setSelectedRepo] = useState<UserRepoItem | null>(null);
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<SimilarMatch[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/similar/my-repos", { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Could not load your repos");
        return data as { repos: UserRepoItem[] };
      })
      .then((data) => {
        if (!active) return;
        setMyRepos(data.repos ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setReposError(
          err instanceof Error ? err.message : "Failed to load repositories"
        );
      })
      .finally(() => {
        if (active) setLoadingRepos(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectRepo(repo: UserRepoItem) {
    setSelectedRepo(repo);
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch("/api/similar/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: repo.fullName,
          name: repo.name,
          description: repo.description,
          primaryLanguage: repo.primaryLanguage,
          topics: repo.topics,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error ?? "Failed to search for similar repos.");
        setMatches([]);
        return;
      }
      setMatches(data.matches ?? []);
    } catch {
      setSearchError("Network error while finding similar repositories.");
      setMatches([]);
    } finally {
      setSearching(false);
    }
  }

  const filteredMyRepos = myRepos.filter((r) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      (r.description ?? "").toLowerCase().includes(q) ||
      (r.primaryLanguage ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-full"
            style={{
              backgroundColor: "var(--accent-cyan-soft)",
              color: "var(--accent-cyan)",
            }}
            aria-hidden="true"
          >
            <Users className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <span
            className="font-mono-num rounded-full px-3 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--ink-secondary)",
            }}
          >
            @{userLogin}
          </span>
        </div>
        <h1
          className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{ color: "var(--ink-primary)" }}
        >
          Find similar repos &amp; collaborators
        </h1>
        <p
          className="mt-2 text-base leading-relaxed"
          style={{ color: "var(--ink-secondary)" }}
        >
          Pick one of your own GitHub repositories below. MergeTank matches your
          language, topics, and problem space against active repos so you can
          collaborate with like-minded builders.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: User's GitHub Repos selector */}
        <section
          aria-label="Select one of your GitHub repositories"
          className="surface-card flex flex-col p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">
              1. Pick your repository
            </h2>
            <span
              className="font-mono-num text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              {myRepos.length} public
            </span>
          </div>

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--ink-muted)" }}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter your repos..."
              aria-label="Filter your GitHub repositories"
              className="control-input w-full py-2 pl-9 pr-3 text-sm"
            />
          </div>

          {loadingRepos ? (
            <p className="mt-5 text-sm" style={{ color: "var(--ink-muted)" }}>
              Loading your public GitHub repositories...
            </p>
          ) : reposError ? (
            <p
              className="mt-5 text-sm"
              style={{ color: "var(--semantic-bad)" }}
            >
              {reposError}
            </p>
          ) : filteredMyRepos.length === 0 ? (
            <p className="mt-5 text-sm" style={{ color: "var(--ink-secondary)" }}>
              No matching public repositories found on @{userLogin}.
            </p>
          ) : (
            <ul className="mt-4 max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {filteredMyRepos.map((repo) => {
                const isSelected = selectedRepo?.id === repo.id;
                return (
                  <li key={repo.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectRepo(repo)}
                      className="btn-press w-full rounded-xl p-3.5 text-left cursor-pointer"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--accent-sun-soft)"
                          : "var(--bg-inset)",
                        border: isSelected
                          ? "1.5px solid var(--accent-sun)"
                          : "1px solid var(--border-hairline)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-display truncate text-sm font-semibold"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          {repo.name}
                        </span>
                        {repo.primaryLanguage && (
                          <span
                            className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--accent-cyan)",
                            }}
                          >
                            {repo.primaryLanguage}
                          </span>
                        )}
                      </div>

                      {repo.description && (
                        <p
                          className="mt-1 line-clamp-2 text-xs"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {repo.description}
                        </p>
                      )}

                      <div
                        className="mt-2 flex flex-wrap items-center gap-2 font-mono-num text-[11px]"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        <span>{formatCompactNumber(repo.stars)} stars</span>
                        {repo.topics.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded px-1.5 py-0.5"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              color: "var(--ink-secondary)",
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Matched Collaborator Repos */}
        <section
          aria-label="Similar active repositories"
          className="surface-card p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">
              {selectedRepo
                ? `Similar to ${selectedRepo.name}`
                : "2. Matching collaborator repos"}
            </h2>
            {matches.length > 0 && !searching && (
              <span
                className="font-mono-num text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                {matches.length} active matches
              </span>
            )}
          </div>

          {!selectedRepo ? (
            <div className="mt-10 flex flex-col items-center justify-center py-8 text-center">
              <span
                className="inline-flex h-12 w-12 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-sun-soft)",
                  color: "var(--accent-sun)",
                }}
                aria-hidden="true"
              >
                <GitCompareArrows className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <p
                className="font-display mt-4 text-lg font-semibold"
                style={{ color: "var(--ink-primary)" }}
              >
                Select any of your repos on the left
              </p>
              <p
                className="mt-1.5 max-w-md text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                We&apos;ll scan MergeTank&apos;s active PR-merging index and live
                GitHub repositories to find projects working on similar ideas.
              </p>
            </div>
          ) : searching ? (
            <p className="mt-8 text-sm" style={{ color: "var(--ink-secondary)" }}>
              Scanning active repositories similar to{" "}
              <strong style={{ color: "var(--ink-primary)" }}>
                {selectedRepo.fullName}
              </strong>
              ...
            </p>
          ) : searchError ? (
            <p
              className="mt-6 text-sm"
              style={{ color: "var(--semantic-bad)" }}
            >
              {searchError}
            </p>
          ) : matches.length === 0 ? (
            <p className="mt-6 text-sm" style={{ color: "var(--ink-secondary)" }}>
              No strong matches found yet. Adding GitHub topics or a description
              to <code className="font-mono-num">{selectedRepo.name}</code>{" "}
              helps us match you with similar builders!
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {matches.map((m) => {
                const [owner, name] = m.fullName.split("/");
                return (
                  <li
                    key={m.fullName}
                    className="rounded-xl p-4"
                    style={{
                      backgroundColor: "var(--bg-inset)",
                      border: "1px solid var(--border-hairline)",
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {m.source === "mergetank" && owner && name ? (
                            <Link
                              href={`/repo/${owner}/${name}`}
                              className="font-display truncate text-base font-semibold hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              {m.fullName}
                            </Link>
                          ) : (
                            <a
                              href={m.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackRepoClick(m.fullName)}
                              className="font-display truncate text-base font-semibold hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              {m.fullName}
                            </a>
                          )}

                          <span
                            className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor:
                                m.source === "mergetank"
                                  ? "var(--accent-sun)"
                                  : "var(--accent-cyan-soft)",
                              color:
                                m.source === "mergetank"
                                  ? "var(--ink-on-accent)"
                                  : "var(--accent-cyan)",
                            }}
                          >
                            {m.matchScore}% match
                          </span>

                          {m.source === "mergetank" &&
                            m.velocityScore !== null && (
                              <span
                                className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-medium"
                                style={{
                                  backgroundColor: "var(--semantic-good-bg)",
                                  color: "var(--semantic-good)",
                                }}
                              >
                                Velocity {m.velocityScore}
                              </span>
                            )}
                        </div>

                        {m.description && (
                          <p
                            className="mt-1.5 line-clamp-2 text-xs leading-relaxed sm:text-sm"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {m.description}
                          </p>
                        )}

                        {/* Why it matches chips */}
                        {m.reasons.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {m.reasons.map((reason) => (
                              <span
                                key={reason}
                                className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                                style={{
                                  backgroundColor: "var(--bg-subtle)",
                                  color: "var(--ink-secondary)",
                                }}
                              >
                                {reason}
                              </span>
                            ))}
                          </div>
                        )}

                        <div
                          className="mt-2.5 flex flex-wrap items-center gap-4 font-mono-num text-xs"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          <span>{formatCompactNumber(m.stars)} stars</span>
                          {m.mergedPrs30d !== null && (
                            <span>{m.mergedPrs30d} human PRs (30d)</span>
                          )}
                          {m.medianMergeHours !== null && (
                            <span>
                              Median {formatMergeDuration(m.medianMergeHours)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <a
                          href={`${m.htmlUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackRepoClick(m.fullName)}
                          className="btn-press btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
                        >
                          <GitBranch className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Issues
                        </a>
                        <a
                          href={m.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackRepoClick(m.fullName)}
                          className="btn-press btn-primary inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold"
                        >
                          Collaborate
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
