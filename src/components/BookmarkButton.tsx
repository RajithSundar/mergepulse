"use client";

import { useState, useEffect } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { invalidateClientCache } from "@/lib/client-cache";

interface BookmarkButtonProps {
  repoId: string;
  initialSaved?: boolean;
  compact?: boolean;
  onToggle?: (saved: boolean) => void;
}

export function BookmarkButton({
  repoId,
  initialSaved = false,
  compact = false,
  onToggle,
}: BookmarkButtonProps) {
  const [saved, setSaved] = useState(initialSaved);
  const [pulsing, setPulsing] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setSaved(initialSaved);
  }, [initialSaved]);

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending) return;

    const next = !saved;
    // Optimistic update on the same frame (Doherty Threshold < 400ms)
    setSaved(next);
    if (next) {
      setPulsing(true);
      setTimeout(() => setPulsing(false), 360);
    }
    setPending(true);

    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoId }),
      });

      if (res.status === 401) {
        setSaved(!next);
        window.dispatchEvent(new Event("mergetank:open-auth"));
        return;
      }

      if (!res.ok) {
        setSaved(!next);
        return;
      }

      const data = (await res.json()) as { saved?: boolean };
      const confirmed = Boolean(data.saved);
      setSaved(confirmed);
      invalidateClientCache("/api/bookmarks");
      onToggle?.(confirmed);
    } catch {
      setSaved(!next);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${repoId} from saved repos` : `Save ${repoId} to bookmarks`}
      title={saved ? "Saved in bookmarks" : "Bookmark repository"}
      className={`btn-press hit-area-expand inline-flex items-center justify-center gap-1.5 cursor-pointer ${
        compact ? "p-1.5" : "btn-secondary px-3 py-1.5 text-xs font-semibold"
      } ${pulsing ? "confirm-pulse" : ""}`}
      style={{
        color: saved ? "var(--accent-gold)" : "var(--ink-secondary)",
        backgroundColor: compact ? "transparent" : undefined,
        borderColor: !compact && saved ? "var(--accent-gold)" : undefined,
      }}
    >
      <span className="icon-morph-stack h-4 w-4" aria-hidden="true">
        <Bookmark
          className={`h-4 w-4 ${saved ? "icon-morph-out" : "icon-morph-in"}`}
          strokeWidth={1.75}
        />
        <BookmarkCheck
          className={`h-4 w-4 ${saved ? "icon-morph-in" : "icon-morph-out"}`}
          strokeWidth={2}
        />
      </span>
      {!compact && <span>{saved ? "Saved" : "Save"}</span>}
    </button>
  );
}
