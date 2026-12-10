"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "lucide-react";

interface InspectModalProps {
  onClose: () => void;
}

export function InspectModal({ onClose }: InspectModalProps) {
  const router = useRouter();
  const [repoInput, setRepoInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!repoInput.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/repos/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: repoInput.trim() }),
      });
      const data = (await res.json()) as {
        owner?: string;
        name?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to inspect repository");
        setLoading(false);
        return;
      }
      onClose();
      router.push(`/repo/${data.owner}/${data.name}`);
    } catch {
      setError("Network error while inspecting repository");
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspect-modal-title"
    >
      <button
        type="button"
        aria-label="Close inspect dialog"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(4, 14, 24, 0.62)" }}
      />
      <div
        className="modal-panel relative z-10 w-full max-w-md p-6"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderRadius: "var(--radius-panel)",
          border: "1px solid var(--border-strong)",
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <h2
            id="inspect-modal-title"
            className="font-display text-xl font-semibold"
            style={{ color: "var(--ink-primary)" }}
          >
            Inspect a GitHub repository
          </h2>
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

        <p
          className="mt-2 text-sm"
          style={{ color: "var(--ink-secondary)" }}
        >
          Score any public repo on external PR merge rate, median review turnaround, and bot ratio.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="inspect-repo-input"
              className="mb-1.5 block text-sm font-medium"
              style={{ color: "var(--ink-primary)" }}
            >
              Repository slug or URL
            </label>
            <input
              ref={inputRef}
              id="inspect-repo-input"
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="astral-sh/ruff"
              className="control-input w-full px-3.5 py-2.5 text-sm font-mono-num"
              disabled={loading}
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

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-press btn-secondary px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !repoInput.trim()}
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
              {loading ? "Scoring" : "Analyze repo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
