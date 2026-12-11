"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  RotateCcw,
  X,
  RefreshCw,
  Flag,
  Check,
} from "lucide-react";
import type { RepoListItem, RepoSort } from "@/lib/queries";
import {
  formatCompactNumber,
  formatMergeDuration,
  formatRelativeTime,
} from "@/lib/metrics";
import { Sparkline } from "./Sparkline";
import { SubmitRepoModal } from "./SubmitRepoModal";
import { BookmarkButton } from "./BookmarkButton";
import { trackRepoClick } from "@/lib/track-client";
import { fetchCachedJson } from "@/lib/client-cache";

interface DirectoryExplorerProps {
  initialItems: RepoListItem[];
  initialTotal: number;
  languages: Array<{ language: string; count: number }>;
  topics: Array<{ topic: string; count: number }>;
}

const SORT_OPTIONS: Array<{ value: RepoSort; label: string }> = [
  { value: "velocity", label: "Velocity score" },
  { value: "recently_merged", label: "Most recently merged" },
  { value: "merged_30d", label: "Most frequent merges" },
  { value: "external_merged_30d", label: "External PRs merged" },
  { value: "fastest_merge", label: "Fastest median merge" },
  { value: "external_rate", label: "External merge rate" },
  { value: "stars", label: "Stars" },
];

const RECENCY_OPTIONS = [
  { value: "", label: "Any recency" },
  { value: "1", label: "Merged last 24h" },
  { value: "3", label: "Merged last 3 days" },
  { value: "7", label: "Merged last 7 days" },
];

const MAX_HOURS_OPTIONS = [
  { value: "", label: "Any turnaround" },
  { value: "6", label: "Under 6 hours" },
  { value: "24", label: "Under 24 hours" },
  { value: "72", label: "Under 3 days" },
];

function scoreStyle(score: number) {
  if (score >= 80) {
    return {
      backgroundColor: "var(--accent-sun)",
      color: "var(--ink-on-accent)",
      borderColor: "var(--ink-on-accent)",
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

export function DirectoryExplorer({
  initialItems,
  initialTotal,
  languages,
}: DirectoryExplorerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [language, setLanguage] = useState(searchParams.get("language") ?? "");
  const [topic, setTopic] = useState(searchParams.get("topic") ?? "");
  const [maxMergeHours, setMaxMergeHours] = useState(
    searchParams.get("maxMergeHours") ?? ""
  );
  const [mergedWithinDays, setMergedWithinDays] = useState(
    searchParams.get("mergedWithinDays") ?? ""
  );
  const [goodFirstIssuesOnly, setGoodFirstIssuesOnly] = useState(
    searchParams.get("goodFirstIssuesOnly") === "true"
  );
  const [hideBotHeavy, setHideBotHeavy] = useState(
    searchParams.get("hideBotHeavy") !== "false"
  );
  const [sort, setSort] = useState<RepoSort>(
    (searchParams.get("sort") as RepoSort) || "velocity"
  );
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1) || 1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [items, setItems] = useState<RepoListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / 24))
  );
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [flagOpen, setFlagOpen] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const isFirstMount = useRef(true);

  useEffect(() => {
    let active = true;
    fetchCachedJson<{ ids?: string[] }>("/api/bookmarks?mode=ids", 15_000)
      .then((data) => {
        if (!active || !data?.ids) return;
        setBookmarkedIds(new Set(data.ids));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
    setLanguage(searchParams.get("language") ?? "");
    setTopic(searchParams.get("topic") ?? "");
    setMaxMergeHours(searchParams.get("maxMergeHours") ?? "");
    setMergedWithinDays(searchParams.get("mergedWithinDays") ?? "");
    setGoodFirstIssuesOnly(searchParams.get("goodFirstIssuesOnly") === "true");
    setHideBotHeavy(searchParams.get("hideBotHeavy") !== "false");
    setSort((searchParams.get("sort") as RepoSort) || "velocity");
    setPage(Number(searchParams.get("page") ?? 1) || 1);
  }, [searchParams]);

  const fetchResults = useCallback(async (params: URLSearchParams) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/repos?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: RepoListItem[];
        total: number;
        totalPages: number;
      };
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (language) params.set("language", language);
    if (topic) params.set("topic", topic);
    if (maxMergeHours) params.set("maxMergeHours", maxMergeHours);
    if (mergedWithinDays) params.set("mergedWithinDays", mergedWithinDays);
    if (goodFirstIssuesOnly) params.set("goodFirstIssuesOnly", "true");
    if (hideBotHeavy) params.set("hideBotHeavy", "true");
    if (sort !== "velocity") params.set("sort", sort);
    if (page > 1) params.set("page", String(page));

    // Skip redundant fetch on initial mount when showing default SSR results
    if (isFirstMount.current) {
      isFirstMount.current = false;
      const isDefaultView =
        !q.trim() &&
        !language &&
        !topic &&
        !maxMergeHours &&
        !mergedWithinDays &&
        !goodFirstIssuesOnly &&
        hideBotHeavy &&
        sort === "velocity" &&
        page === 1;
      if (isDefaultView) return;
    }

    const timer = setTimeout(() => {
      const qs = params.toString();
      router.replace(qs ? `/?${qs}#directory` : "/#directory", { scroll: false });
      fetchResults(params);
    }, 180);

    return () => clearTimeout(timer);
  }, [
    q,
    language,
    topic,
    maxMergeHours,
    mergedWithinDays,
    goodFirstIssuesOnly,
    hideBotHeavy,
    sort,
    page,
    router,
    fetchResults,
  ]);

  const activeFilterCount =
    (language ? 1 : 0) +
    (topic ? 1 : 0) +
    (maxMergeHours ? 1 : 0) +
    (mergedWithinDays ? 1 : 0) +
    (goodFirstIssuesOnly ? 1 : 0) +
    (sort !== "velocity" ? 1 : 0);

  const hasActiveFilters = Boolean(q.trim() || activeFilterCount > 0);

  function resetFilters() {
    setQ("");
    setLanguage("");
    setTopic("");
    setMaxMergeHours("");
    setMergedWithinDays("");
    setGoodFirstIssuesOnly(false);
    setHideBotHeavy(true);
    setSort("velocity");
    setPage(1);
  }

  const autoSyncTriggered = useRef(false);

  const runLiveSync = useCallback(
    async (mode: "manual" | "auto") => {
      if (syncing) return;
      setSyncing(true);
      if (mode === "manual") setSyncNotice(null);
      try {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ limit: 20, mode }),
          signal: AbortSignal.timeout(50_000),
        });
        let data: {
          enriched?: number;
          skipped?: boolean;
          source?: string;
          error?: string;
        } = {};
        try {
          data = await res.json();
        } catch {
          data = { error: `Sync returned HTTP ${res.status}` };
        }
        if (!res.ok) {
          if (res.status === 401) {
            window.dispatchEvent(new Event("mergetank:open-auth"));
          }
          if (mode === "manual") {
            setSyncNotice(data.error ?? "Sync failed — please try again.");
          }
          return;
        }
        if (data.skipped) {
          if (mode === "manual") {
            setSyncNotice(
              "Index was just refreshed minutes ago — already up to date."
            );
          }
          return;
        }
        const added = data.enriched ?? 0;
        if (added > 0 || mode === "manual") {
          setSyncNotice(
            `Synced ${added} live GitHub repositories for everyone (${data.source ?? "github-search"})`
          );
          setSyncSuccess(true);
          setTimeout(() => setSyncSuccess(false), 2200);
          router.refresh();
          const params = new URLSearchParams();
          if (q.trim()) params.set("q", q.trim());
          if (language) params.set("language", language);
          if (topic) params.set("topic", topic);
          if (maxMergeHours) params.set("maxMergeHours", maxMergeHours);
          if (goodFirstIssuesOnly) params.set("goodFirstIssuesOnly", "true");
          if (hideBotHeavy) params.set("hideBotHeavy", "true");
          if (sort !== "velocity") params.set("sort", sort);
          await fetchResults(params);
        }
      } catch {
        if (mode === "manual") {
          setSyncNotice("Sync timed out or hit a network error — please retry.");
        }
      } finally {
        setSyncing(false);
      }
    },
    [
      syncing,
      router,
      q,
      language,
      topic,
      maxMergeHours,
      goodFirstIssuesOnly,
      hideBotHeavy,
      sort,
      fetchResults,
    ]
  );

  async function handleLiveSync() {
    await runLiveSync("manual");
  }

  return (
    <section
      id="directory"
      data-tour="directory-section"
      aria-label="Repository velocity directory"
      className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
        <div>
          <h2
            className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{ color: "var(--ink-primary)" }}
          >
            Active repositories
          </h2>
          <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
            Ranked on 30-day human PR merges, external acceptance, and median turnaround
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p
            className="font-mono-num text-sm"
            style={{ color: "var(--ink-muted)" }}
          >
            {loading ? "Updating" : `${total} repositories`}
          </p>
          <button
            type="button"
            onClick={() => setFlagOpen(true)}
            className="btn-press btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Flag your repo
          </button>
          <button
            type="button"
            onClick={handleLiveSync}
            disabled={syncing}
            className={`btn-press btn-secondary inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 ${syncSuccess ? "confirm-pulse" : ""}`}
          >
            <span className="icon-morph-stack h-3.5 w-3.5" aria-hidden="true">
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""} ${syncSuccess ? "icon-morph-out" : "icon-morph-in"}`}
                strokeWidth={1.75}
              />
              <Check
                className={`h-3.5 w-3.5 ${syncSuccess ? "icon-morph-in" : "icon-morph-out"}`}
                strokeWidth={2.5}
              />
            </span>
            <span>
              {syncSuccess
                ? "Synced"
                : syncing
                  ? "Syncing live repos"
                  : "Sync live repos"}
            </span>
          </button>
        </div>
      </div>

      {syncNotice && (
        <p
          role="status"
          className="mask-wipe-in mb-4 px-4 py-2.5 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-strong)",
            color: "var(--ink-primary)",
          }}
        >
          {syncNotice}
        </p>
      )}

      {/* Mobile compact search + Filters sheet trigger (< md) */}
      <div className="flex items-center gap-2.5 md:hidden">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--ink-muted)" }}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search repositories"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search repos"
            className="control-input w-full py-2.5 pl-9 pr-3 text-base"
          />
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="btn-press btn-secondary inline-flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span
              className="font-mono-num inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--accent-lime)",
                color: "var(--ink-primary)",
              }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Desktop full filter bar (md+) */}
      <div
        className="hidden p-4 md:block"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-hairline)",
          borderRadius: "var(--radius-card)",
        }}
      >
        <div className="grid grid-cols-12 gap-3">
          <div className="relative col-span-3">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--ink-muted)" }}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search repositories"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or description"
              className="control-input w-full py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="col-span-2">
            <select
              aria-label="Filter by language"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setPage(1);
              }}
              className="control-input w-full px-3 py-2 text-sm"
            >
              <option value="">All languages</option>
              {languages.map((l) => (
                <option key={l.language} value={l.language}>
                  {l.language} ({l.count})
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-3">
            <select
              aria-label="Filter by merge recency"
              value={mergedWithinDays}
              onChange={(e) => {
                setMergedWithinDays(e.target.value);
                setPage(1);
              }}
              className="control-input w-full px-3 py-2 text-sm"
            >
              {RECENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2">
            <select
              aria-label="Maximum median merge time"
              value={maxMergeHours}
              onChange={(e) => {
                setMaxMergeHours(e.target.value);
                setPage(1);
              }}
              className="control-input w-full px-3 py-2 text-sm"
            >
              {MAX_HOURS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2">
            <select
              aria-label="Sort repositories"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as RepoSort);
                setPage(1);
              }}
              className="control-input w-full px-3 py-2 text-sm"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <span
              className="inline-flex items-center gap-1.5 text-sm"
              style={{ color: "var(--ink-muted)" }}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Filters
            </span>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={goodFirstIssuesOnly}
                onChange={(e) => {
                  setGoodFirstIssuesOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-[#0B0B0D]"
              />
              <span style={{ color: "var(--ink-primary)" }}>
                Has good first issues
              </span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={hideBotHeavy}
                onChange={(e) => {
                  setHideBotHeavy(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-[#0B0B0D]"
              />
              <span style={{ color: "var(--ink-primary)" }}>
                Hide bot-heavy repos
              </span>
            </label>

            {topic && (
              <button
                type="button"
                onClick={() => {
                  setTopic("");
                  setPage(1);
                }}
                className="btn-press inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-violet-soft)",
                  color: "var(--accent-violet-ink)",
                }}
              >
                Topic: {topic} ×
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-press inline-flex items-center gap-1.5 text-sm font-medium cursor-pointer"
              style={{ color: "var(--ink-secondary)" }}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results list */}
      {items.length === 0 ? (
        <div
          className="mt-5 p-10 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-hairline)",
            borderRadius: "var(--radius-card)",
          }}
        >
          <p className="font-display text-lg font-medium" style={{ color: "var(--ink-primary)" }}>
            No repositories match these filters
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
            Loosen the merge turnaround or language filter to see more active projects.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn-press btn-primary mt-5 px-5 py-2.5 text-sm font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {/* Desktop column headers */}
          <div
            className="hidden items-center gap-4 px-5 py-2 text-xs font-medium lg:grid lg:grid-cols-12"
            style={{ color: "var(--ink-muted)" }}
          >
            <div className="col-span-4">Repository</div>
            <div className="col-span-1 text-right">Score</div>
            <div className="col-span-2 text-right">Human / external (30d)</div>
            <div className="col-span-1 text-right">Ext. rate</div>
            <div className="col-span-1 text-right">Median</div>
            <div className="col-span-2 text-right">14d cadence</div>
            <div className="col-span-1 text-right">Issues</div>
          </div>

          {items.map((repo) => {
            const badge = scoreStyle(repo.velocityScore);
            return (
              <article
                key={repo.id}
                className="surface-card surface-card-interactive row-instant p-4 sm:p-5"
              >
                {/* Mobile card layout (< lg) */}
                <div className="lg:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/repo/${repo.owner}/${repo.name}`}
                        className="font-display block truncate text-base font-semibold"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        {repo.fullName}
                      </Link>
                      {repo.description && (
                        <p
                          className="mt-1 line-clamp-2 text-sm"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {repo.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <BookmarkButton
                        compact
                        repoId={repo.id}
                        initialSaved={bookmarkedIds.has(repo.id)}
                        onToggle={(saved) =>
                          setBookmarkedIds((prev) => {
                            const next = new Set(prev);
                            if (saved) next.add(repo.id);
                            else next.delete(repo.id);
                            return next;
                          })
                        }
                      />
                      <span
                        className="font-mono-num inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border text-sm font-medium"
                        style={badge}
                      >
                        {repo.velocityScore}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {repo.primaryLanguage && (
                      <span
                        className="rounded-md px-2 py-0.5 font-medium"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--ink-primary)",
                        }}
                      >
                        {repo.primaryLanguage}
                      </span>
                    )}
                    <span className="font-mono-num" style={{ color: "var(--ink-muted)" }}>
                      {formatCompactNumber(repo.stars)} stars
                    </span>
                    <span className="font-mono-num" style={{ color: "var(--ink-secondary)" }}>
                      Merged {formatRelativeTime(repo.lastPrMergedAt)}
                    </span>
                  </div>

                  <div
                    className="mt-3.5 grid grid-cols-2 gap-3 border-t pt-3"
                    style={{ borderColor: "var(--border-hairline)" }}
                  >
                    <div>
                      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        Human / external
                      </p>
                      <p className="font-mono-num mt-0.5 text-sm font-medium">
                        {repo.mergedPrs30d}
                        <span
                          className="ml-1.5 text-xs"
                          style={{ color: "var(--accent-violet-ink)" }}
                        >
                          {repo.externalMergedPrs30d} ext
                        </span>
                      </p>
                    </div>

                    <div>
                      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        Median merge
                      </p>
                      <p className="font-mono-num mt-0.5 text-sm font-medium">
                        {formatMergeDuration(repo.medianMergeHours)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        External rate
                      </p>
                      <p className="font-mono-num mt-0.5 text-sm font-medium">
                        {Math.round(repo.externalMergeRate * 100)}%
                      </p>
                    </div>

                    <div>
                      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        Good first issues
                      </p>
                      <div className="mt-0.5">
                        {repo.goodFirstIssueCount > 0 ? (
                          <a
                            href={`${repo.htmlUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackRepoClick(repo.fullName)}
                            className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                            style={{
                              backgroundColor: "var(--accent-lime-soft)",
                              color: "var(--ink-primary)",
                            }}
                          >
                            {repo.goodFirstIssueCount}
                            <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="font-mono-num text-sm" style={{ color: "var(--ink-muted)" }}>
                            0
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Desktop row layout (lg+) */}
                <div className="hidden items-center gap-4 lg:grid lg:grid-cols-12">
                  <div className="min-w-0 col-span-4">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/repo/${repo.owner}/${repo.name}`}
                        className="font-display truncate text-base font-semibold hover:underline"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        {repo.fullName}
                      </Link>
                      <a
                        href={repo.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackRepoClick(repo.fullName)}
                        aria-label={`Open ${repo.fullName} on GitHub`}
                        className="shrink-0 p-1"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                      </a>
                      <BookmarkButton
                        compact
                        repoId={repo.id}
                        initialSaved={bookmarkedIds.has(repo.id)}
                        onToggle={(saved) =>
                          setBookmarkedIds((prev) => {
                            const next = new Set(prev);
                            if (saved) next.add(repo.id);
                            else next.delete(repo.id);
                            return next;
                          })
                        }
                      />
                    </div>
                    {repo.description && (
                      <p
                        className="mt-1 line-clamp-1 text-sm"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {repo.description}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      {repo.primaryLanguage && (
                        <button
                          type="button"
                          onClick={() => {
                            setLanguage(repo.primaryLanguage!);
                            setPage(1);
                          }}
                          className="rounded-md px-2 py-0.5 font-medium cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--ink-primary)",
                          }}
                        >
                          {repo.primaryLanguage}
                        </button>
                      )}
                      <span
                        className="font-mono-num"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {formatCompactNumber(repo.stars)} stars
                      </span>
                      <span
                        className="font-mono-num"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        Merged {formatRelativeTime(repo.lastPrMergedAt)}
                      </span>
                      {repo.topics.slice(0, 2).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setTopic(t);
                            setPage(1);
                          }}
                          className="rounded-md px-2 py-0.5 cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <span
                      className="font-mono-num inline-flex h-9 w-11 items-center justify-center rounded-lg border text-sm font-medium"
                      style={badge}
                    >
                      {repo.velocityScore}
                    </span>
                  </div>

                  <div className="col-span-2 text-right">
                    <span
                      className="font-mono-num text-sm font-medium"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {repo.mergedPrs30d}
                    </span>
                    <span
                      className="font-mono-num ml-2 text-xs"
                      style={{ color: "var(--accent-violet-ink)" }}
                    >
                      {repo.externalMergedPrs30d} ext
                    </span>
                  </div>

                  <div className="col-span-1 text-right">
                    <span
                      className="font-mono-num text-sm font-medium"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {Math.round(repo.externalMergeRate * 100)}%
                    </span>
                  </div>

                  <div className="col-span-1 text-right">
                    <span
                      className="font-mono-num text-sm font-medium"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {formatMergeDuration(repo.medianMergeHours)}
                    </span>
                  </div>

                  <div className="col-span-2 flex justify-end">
                    <Sparkline
                      values={repo.sparkline}
                      label={`14-day merged PR cadence for ${repo.fullName}`}
                    />
                  </div>

                  <div className="col-span-1 flex justify-end">
                    {repo.goodFirstIssueCount > 0 ? (
                      <a
                        href={`${repo.htmlUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackRepoClick(repo.fullName)}
                        className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: "var(--accent-lime-soft)",
                          color: "var(--ink-primary)",
                        }}
                      >
                        {repo.goodFirstIssueCount}
                        <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        className="font-mono-num text-xs"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        0
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-press btn-secondary px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-40"
          >
            Previous
          </button>
          <span className="font-mono-num text-sm" style={{ color: "var(--ink-secondary)" }}>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn-press btn-secondary px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Mobile slide-up filter sheet */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-filters-title"
        >
          <button
            type="button"
            aria-label="Close filters sheet"
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 cursor-default"
            style={{ backgroundColor: "rgba(4, 14, 24, 0.62)" }}
          />
          <div
            className="sheet-panel relative z-10 max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl p-6"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderTop: "1px solid var(--border-strong)",
            }}
          >
            <div
              className="mx-auto mb-4 h-1 w-10 rounded-full"
              style={{ backgroundColor: "var(--border-strong)" }}
              aria-hidden="true"
            />
            <div className="flex items-center justify-between">
              <h3 id="mobile-filters-title" className="font-display text-lg font-semibold">
                Filter repositories
              </h3>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-press rounded-lg p-1.5 cursor-pointer"
                style={{ color: "var(--ink-secondary)" }}
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="m-lang" className="mb-1.5 block text-sm font-medium">
                  Language
                </label>
                <select
                  id="m-lang"
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value);
                    setPage(1);
                  }}
                  className="control-input w-full px-3.5 py-2.5 text-base"
                >
                  <option value="">All languages</option>
                  {languages.map((l) => (
                    <option key={l.language} value={l.language}>
                      {l.language} ({l.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="m-recency" className="mb-1.5 block text-sm font-medium">
                  Merge recency
                </label>
                <select
                  id="m-recency"
                  value={mergedWithinDays}
                  onChange={(e) => {
                    setMergedWithinDays(e.target.value);
                    setPage(1);
                  }}
                  className="control-input w-full px-3.5 py-2.5 text-base"
                >
                  {RECENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="m-hours" className="mb-1.5 block text-sm font-medium">
                  Median turnaround
                </label>
                <select
                  id="m-hours"
                  value={maxMergeHours}
                  onChange={(e) => {
                    setMaxMergeHours(e.target.value);
                    setPage(1);
                  }}
                  className="control-input w-full px-3.5 py-2.5 text-base"
                >
                  {MAX_HOURS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="m-sort" className="mb-1.5 block text-sm font-medium">
                  Sort by
                </label>
                <select
                  id="m-sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as RepoSort);
                    setPage(1);
                  }}
                  className="control-input w-full px-3.5 py-2.5 text-base"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">
                <span>Has good first issues</span>
                <input
                  type="checkbox"
                  checked={goodFirstIssuesOnly}
                  onChange={(e) => {
                    setGoodFirstIssuesOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-5 w-5 accent-[#0B0B0D]"
                />
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">
                <span>Hide bot-heavy repos</span>
                <input
                  type="checkbox"
                  checked={hideBotHeavy}
                  onChange={(e) => {
                    setHideBotHeavy(e.target.checked);
                    setPage(1);
                  }}
                  className="h-5 w-5 accent-[#0B0B0D]"
                />
              </label>
            </div>

            <div className="mt-6 flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-press btn-secondary flex-1 py-3 text-sm font-medium cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-press btn-primary flex-1 py-3 text-sm font-medium cursor-pointer"
              >
                Show {total} repos
              </button>
            </div>
          </div>
        </div>
      )}

      {flagOpen && <SubmitRepoModal onClose={() => setFlagOpen(false)} />}
    </section>
  );
}
