"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}#directory`);
    } else {
      router.push("/#directory");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 w-full max-w-2xl"
      role="search"
      aria-label="Search repositories"
    >
      <div
        className="flex items-center gap-2 p-2"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1.5px solid var(--ink-primary)",
          borderRadius: "var(--radius-pill)",
          boxShadow: "4px 4px 0 var(--ink-primary)",
        }}
      >
        <Search
          className="ml-3 h-5 w-5 shrink-0"
          style={{ color: "var(--ink-muted)" }}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          aria-label="Search repositories by name, language, or topic"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search repos, languages, or topics (e.g. rust, cli, react)"
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base focus:outline-none sm:text-sm"
          style={{ color: "var(--ink-primary)" }}
        />
        <kbd
          className="font-mono-num hidden h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs sm:inline-flex"
          style={{
            backgroundColor: "var(--bg-subtle)",
            color: "var(--ink-secondary)",
            border: "1px solid var(--border-strong)",
          }}
          aria-hidden="true"
        >
          /
        </kbd>
        <button
          type="submit"
          className="btn-press btn-primary shrink-0 px-5 py-2.5 text-sm font-medium cursor-pointer"
        >
          Search
        </button>
      </div>
    </form>
  );
}
