"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Flag, Loader2, Tag } from "lucide-react";
import catalogJson from "../../data-catalog/universities.json";

const UNIVERSITY_CATALOG = catalogJson as Array<{
  slug: string;
  shortName: string;
  country: string;
}>;

interface SubmitRepoModalProps {
  onClose: () => void;
  defaultUniversitySlug?: string;
}

export function SubmitRepoModal({
  onClose,
  defaultUniversitySlug = "",
}: SubmitRepoModalProps) {
  const router = useRouter();
  const [repo, setRepo] = useState("");
  const [universitySlug, setUniversitySlug] = useState(defaultUniversitySlug);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!repo.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    setResultMsg(null);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repo.trim(),
          universitySlug: universitySlug || null,
          note: note.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        status?: "approved" | "pending";
        fullName?: string;
        owner?: string;
        name?: string;
        velocityScore?: number | null;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to submit repository");
        return;
      }

      if (data.status === "approved" && data.owner && data.name) {
        onClose();
        router.push(`/repo/${data.owner}/${data.name}`);
        router.refresh();
        return;
      }

      setResultMsg(
        `Submitted ${data.fullName} to the moderation queue. Once a moderator approves it, it will appear live${universitySlug ? ` under ${universitySlug}` : ""}.`
      );
      setRepo("");
      setNote("");
    } catch {
      setError("Network error while submitting repository");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flag-repo-title"
    >
      <button
        type="button"
        aria-label="Close flag repository dialog"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(4, 14, 24, 0.62)" }}
      />
      <div
        className="sheet-panel sm:modal-panel relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl p-6 sm:rounded-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
        }}
      >
        <div
          className="mx-auto mb-4 h-1 w-10 rounded-full sm:hidden"
          style={{ backgroundColor: "var(--border-strong)" }}
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="flag-repo-title"
              className="font-display text-xl font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              Flag a repo for MergeTank
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
              Submit your project or campus club repo so contributors can find and merge PRs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-press rounded-lg p-1.5 cursor-pointer"
            style={{ color: "var(--ink-secondary)" }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Auto-indexing tip via GitHub topic */}
        <div
          className="mt-4 flex items-start gap-2.5 rounded-xl p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--accent-lime-soft)",
            border: "1px solid var(--ink-primary)",
            color: "var(--ink-primary)",
          }}
        >
          <Tag className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p>
            Or tag your GitHub repo with{" "}
            <code className="font-mono-num font-semibold">mergetank</code>{" "}
            {universitySlug ? (
              <>
                and{" "}
                <code className="font-mono-num font-semibold">
                  mergetank-{universitySlug}
                </code>
              </>
            ) : (
              <>
                +{" "}
                <code className="font-mono-num font-semibold">
                  mergetank-&lt;uni-slug&gt;
                </code>
              </>
            )}{" "}
            in GitHub Topics. Official campus orgs auto-approve; individual repos go to human review.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="flag-repo-input" className="mb-1 block text-xs font-medium">
              GitHub repository
            </label>
            <input
              id="flag-repo-input"
              type="text"
              required
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="owner/repo or https://github.com/owner/repo"
              autoCapitalize="none"
              autoCorrect="off"
              className="control-input w-full px-3.5 py-2.5 text-sm font-mono-num"
              disabled={submitting}
            />
          </div>

          <div>
            <label htmlFor="flag-uni-select" className="mb-1 block text-xs font-medium">
              University (optional)
            </label>
            <select
              id="flag-uni-select"
              value={universitySlug}
              onChange={(e) => setUniversitySlug(e.target.value)}
              className="control-input w-full px-3 py-2.5 text-sm"
              disabled={submitting}
            >
              <option value="">General open source (no university)</option>
              {UNIVERSITY_CATALOG.map((u) => (
                <option key={u.slug} value={u.slug}>
                  {u.shortName} ({u.country})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flag-note-input" className="mb-1 block text-xs font-medium">
              What kind of PRs are you welcoming? (optional)
            </label>
            <input
              id="flag-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Good first issues in TypeScript, docs, tests..."
              className="control-input w-full px-3.5 py-2.5 text-sm"
              disabled={submitting}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--semantic-bad-bg)",
                color: "var(--semantic-bad)",
              }}
            >
              {error}
            </p>
          )}

          {resultMsg && (
            <p
              role="status"
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                border: "1px solid var(--border-strong)",
                color: "var(--ink-primary)",
              }}
            >
              {resultMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-press btn-secondary px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !repo.trim()}
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              {submitting ? "Submitting" : "Flag repo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
