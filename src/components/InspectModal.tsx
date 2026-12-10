"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2, Check } from "lucide-react";

interface InspectModalProps {
  onClose: () => void;
}

/** Postel's Law: accept messy GitHub URLs, SSH paths, or spaced slugs and output clean owner/name */
function normalizeRepoInput(raw: string): string {
  let s = raw.trim();
  if (!s) return "";
  s = s.replace(/^git@github\.com:/i, "");
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, "");
  s = s.replace(/^github\.com\//i, "");
  s = s.replace(/\.git$/i, "");
  s = s.replace(/^@/, "");
  const parts = s
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return s;
}

export function InspectModal({ onClose }: InspectModalProps) {
  const router = useRouter();
  const [repoInput, setRepoInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedSlug = normalizeRepoInput(repoInput);
  const showNormalizedHint =
    Boolean(normalizedSlug) &&
    normalizedSlug !== repoInput.trim() &&
    normalizedSlug.includes("/");

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function triggerError(message: string) {
    setError(message);
    setShakeKey((k) => k + 1);
    inputRef.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const target = normalizedSlug || repoInput.trim();
    if (!target || loading) return;
    if (!target.includes("/")) {
      triggerError("Enter an owner/repo slug or paste any GitHub repository URL.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/repos/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: target }),
      });
      const data = (await res.json()) as {
        owner?: string;
        name?: string;
        error?: string;
      };
      if (!res.ok) {
        triggerError(data.error ?? "Unable to inspect repository");
        setLoading(false);
        return;
      }
      setSucceeded(true);
      setTimeout(() => {
        onClose();
        router.push(`/repo/${data.owner}/${data.name}`);
      }, 240);
    } catch {
      triggerError("Network error while inspecting repository");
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
        className="modal-backdrop fixed inset-0 cursor-default"
      />
      <div
        className="modal-panel surface-card relative z-10 w-full max-w-md p-6"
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
            className="btn-press hit-area-expand p-1.5 cursor-pointer"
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
          <div key={shakeKey} className={error ? "animate-error-shake" : ""}>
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
              onChange={(e) => {
                setRepoInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="astral-sh/ruff or paste any GitHub URL"
              className="control-input w-full px-3.5 py-2.5 text-sm font-mono-num"
              disabled={loading || succeeded}
            />
            {showNormalizedHint && (
              <p
                className="mt-1.5 text-xs font-mono-num"
                style={{ color: "var(--semantic-good)" }}
              >
                Parsed as {normalizedSlug}
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--semantic-bad-bg)",
                color: "var(--semantic-bad)",
                border: "2px solid var(--accent-coral)",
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
              disabled={loading || succeeded || !repoInput.trim()}
              className={`btn-press btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50 ${succeeded ? "confirm-pulse" : ""}`}
            >
              <span className="icon-morph-stack h-4 w-4" aria-hidden="true">
                <Loader2
                  className={`h-4 w-4 animate-spin ${loading && !succeeded ? "icon-morph-in" : "icon-morph-out"}`}
                  strokeWidth={1.75}
                />
                <Check
                  className={`h-4 w-4 ${succeeded ? "icon-morph-in" : "icon-morph-out"}`}
                  strokeWidth={2.5}
                />
              </span>
              <span>
                {succeeded ? "Scored" : loading ? "Scoring…" : "Analyze repo"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
