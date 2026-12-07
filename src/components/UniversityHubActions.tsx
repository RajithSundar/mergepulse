"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Plus, Loader2 } from "lucide-react";

interface UniversityHubActionsProps {
  slug: string;
  shortName: string;
}

export function UniversityHubActions({
  slug,
  shortName,
}: UniversityHubActionsProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [repoInput, setRepoInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSyncCampus() {
    if (syncing) return;
    setSyncing(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/universities/${slug}/sync`, {
        method: "POST",
      });
      const data = (await res.json()) as { synced?: number; error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          window.dispatchEvent(new Event("mergepulse:open-auth"));
        }
        setError(data.error ?? "Failed to sync campus repos");
        return;
      }
      setNotice(`Synced ${data.synced ?? 0} active ${shortName} repositories`);
      router.refresh();
    } catch {
      setError("Network error while syncing campus repositories");
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddRepo(e: React.FormEvent) {
    e.preventDefault();
    if (!repoInput.trim() || submitting) return;
    setSubmitting(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/universities/${slug}/repos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: repoInput.trim() }),
      });
      const data = (await res.json()) as {
        repo?: { fullName: string };
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Failed to add repository");
        return;
      }
      setNotice(`Added ${data.repo?.fullName ?? repoInput} to ${shortName}`);
      setRepoInput("");
      setShowAdd(false);
      router.refresh();
    } catch {
      setError("Network error while submitting repository");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSyncCampus}
          disabled={syncing}
          className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {syncing ? `Syncing ${shortName}` : "Sync campus repos"}
        </button>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="btn-press btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Add a campus repo
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddRepo}
          className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            aria-label="Campus repository slug or GitHub URL"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="control-input flex-1 px-3.5 py-2 text-sm font-mono-num"
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={submitting || !repoInput.trim()}
            className="btn-press btn-primary inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
            {submitting ? "Scoring" : "Submit repo"}
          </button>
        </form>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-xl px-4 py-2.5 text-sm"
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
          className="rounded-xl px-4 py-2.5 text-sm"
          style={{
            backgroundColor: "var(--semantic-bad-bg)",
            color: "var(--semantic-bad)",
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
