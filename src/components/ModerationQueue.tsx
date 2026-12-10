"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, ArrowUpRight, Loader2 } from "lucide-react";

export interface PendingRepoSubmission {
  id: string;
  fullName: string;
  universitySlug: string | null;
  note: string | null;
  submittedBy: string;
  status: string;
  createdAt: number;
}

export interface PendingUniversityRequest {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: string;
  domain: string;
  githubOrgs: string;
  submittedBy: string;
  status: string;
  createdAt: number;
}

interface ModerationQueueProps {
  initialRepos: PendingRepoSubmission[];
  initialUniversities: PendingUniversityRequest[];
}

export function ModerationQueue({
  initialRepos,
  initialUniversities,
}: ModerationQueueProps) {
  const router = useRouter();
  const [repos, setRepos] = useState(initialRepos);
  const [unis, setUnis] = useState(initialUniversities);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(
    kind: "repo" | "university",
    id: string,
    action: "approve" | "reject"
  ) {
    setBusyId(id);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, action }),
      });
      const data = (await res.json()) as {
        status?: string;
        fullName?: string;
        slug?: string;
        velocityScore?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Moderation action failed");
        return;
      }

      if (kind === "repo") {
        setRepos((prev) =>
          prev.map((r) =>
            r.id === id ? { ...r, status: data.status ?? action } : r
          )
        );
        setNotice(
          action === "approve"
            ? `Approved and indexed ${data.fullName ?? "repository"} (score ${data.velocityScore ?? "—"})`
            : "Rejected repository submission"
        );
      } else {
        setUnis((prev) =>
          prev.map((u) =>
            u.id === id ? { ...u, status: data.status ?? action } : u
          )
        );
        setNotice(
          action === "approve"
            ? `Approved university ${data.slug ?? ""}`
            : "Rejected university request"
        );
      }
      router.refresh();
    } catch {
      setError("Network error while performing moderation action");
    } finally {
      setBusyId(null);
    }
  }

  const pendingRepos = repos.filter((r) => r.status === "pending");
  const reviewedRepos = repos.filter((r) => r.status !== "pending");
  const pendingUnis = unis.filter((u) => u.status === "pending");

  return (
    <div className="mt-8 space-y-10">
      {notice && (
        <p
          role="status"
          className="rounded-xl px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--accent-lime-soft)",
            border: "1px solid var(--ink-primary)",
            color: "var(--ink-primary)",
          }}
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--semantic-bad-bg)",
            color: "var(--semantic-bad)",
          }}
        >
          {error}
        </p>
      )}

      {/* Pending Repo Submissions */}
      <section>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold">
            Pending repositories ({pendingRepos.length})
          </h2>
        </div>

        {pendingRepos.length === 0 ? (
          <div className="surface-card mt-4 p-8 text-center">
            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              No repositories waiting for review.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingRepos.map((item) => {
              const busy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className="surface-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://github.com/${item.fullName}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display inline-flex items-center gap-1 text-base font-semibold hover:underline"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        {item.fullName}
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                      {item.universitySlug && (
                        <span
                          className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: "var(--accent-violet-soft)",
                            color: "var(--accent-violet-ink)",
                          }}
                        >
                          {item.universitySlug}
                        </span>
                      )}
                    </div>
                    {item.note && (
                      <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
                        {item.note}
                      </p>
                    )}
                    <p className="font-mono-num mt-1.5 text-xs" style={{ color: "var(--ink-muted)" }}>
                      Submitted by @{item.submittedBy}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("repo", item.id, "reject")}
                      className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("repo", item.id, "approve")}
                      className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      Approve & index
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Pending University Requests */}
      <section>
        <h2 className="font-display text-2xl font-semibold">
          Pending university requests ({pendingUnis.length})
        </h2>

        {pendingUnis.length === 0 ? (
          <div className="surface-card mt-4 p-8 text-center">
            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              No university requests waiting for review.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingUnis.map((u) => {
              const busy = busyId === u.id;
              return (
                <article
                  key={u.id}
                  className="surface-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold">
                      {u.shortName} — {u.name}
                    </p>
                    <div
                      className="font-mono-num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      <span>slug: {u.slug}</span>
                      <span>{u.country}</span>
                      <span>{u.domain}</span>
                      <span>orgs: {u.githubOrgs}</span>
                    </div>
                    <p className="font-mono-num mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                      Requested by @{u.submittedBy}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("university", u.id, "reject")}
                      className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("university", u.id, "approve")}
                      className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      Approve live
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent history */}
      {reviewedRepos.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-semibold" style={{ color: "var(--ink-secondary)" }}>
            Recently reviewed ({reviewedRepos.length})
          </h2>
          <div className="surface-card mt-3 divide-y" style={{ borderColor: "var(--border-hairline)" }}>
            {reviewedRepos.slice(0, 15).map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                style={{ borderColor: "var(--border-hairline)" }}
              >
                <span className="font-mono-num truncate">{r.fullName}</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor:
                      r.status === "approved" || r.status === "indexed"
                        ? "var(--semantic-good-bg)"
                        : "var(--semantic-bad-bg)",
                    color:
                      r.status === "approved" || r.status === "indexed"
                        ? "var(--semantic-good)"
                        : "var(--semantic-bad)",
                  }}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
