"use client";

import { useState, useMemo, useEffect } from "react";
import { X, Copy, Check, GitPullRequest, Send, Loader2, ArrowUpRight } from "lucide-react";

interface AddUniversityModalProps {
  onClose: () => void;
}

const REPO_EDIT_URL =
  "https://github.com/RajithSundar/mergetank/edit/main/data-catalog/universities.json";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function AddUniversityModal({ onClose }: AddUniversityModalProps) {
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [country, setCountry] = useState("India");
  const [domain, setDomain] = useState("");
  const [orgsText, setOrgsText] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsedOrgs = useMemo(
    () =>
      orgsText
        .split(",")
        .map((s) => s.trim().replace(/^@/, ""))
        .filter((s) => /^[A-Za-z0-9-]+$/.test(s)),
    [orgsText]
  );

  const generatedEntry = useMemo(
    () => ({
      slug: slugify(shortName || name) || "your-university",
      name: name.trim() || "National Institute of Technology Calicut",
      shortName: shortName.trim() || "NIT Calicut",
      country: country.trim() || "India",
      rankingCategory: "Community" as const,
      rankingPosition: 99,
      domain: domain.trim().toLowerCase() || "nitc.ac.in",
      githubOrgs: parsedOrgs.length > 0 ? parsedOrgs : ["fosscell"],
    }),
    [name, shortName, country, domain, parsedOrgs]
  );

  const jsonSnippet = useMemo(
    () => JSON.stringify(generatedEntry, null, 2),
    [generatedEntry]
  );

  async function handleCopy() {
    await navigator.clipboard.writeText(jsonSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSaveRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !shortName.trim() || !domain.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/universities/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slugify(shortName || name),
          name: name.trim(),
          shortName: shortName.trim(),
          country: country.trim(),
          rankingCategory: "Community",
          domain: domain.trim().toLowerCase(),
          githubOrgs: parsedOrgs,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not submit university request");
        return;
      }
      setSavedMsg(
        `Request saved for ${shortName.trim()}. You can also open a PR directly with the JSON below.`
      );
    } catch {
      setError("Network error while submitting request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-uni-title"
    >
      <button
        type="button"
        aria-label="Close add university dialog"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(4, 14, 24, 0.62)" }}
      />
      <div
        className="sheet-panel sm:modal-panel relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl p-6 sm:rounded-2xl"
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
              id="add-uni-title"
              className="font-display text-xl font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              Add your university
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
              Generate a ready-to-merge JSON entry for a GitHub PR or send a request directly.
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

        <form onSubmit={handleSaveRequest} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="uni-name" className="mb-1 block text-xs font-medium">
                Full university name
              </label>
              <input
                id="uni-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="NIT Calicut"
                className="control-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="uni-short" className="mb-1 block text-xs font-medium">
                Short display name
              </label>
              <input
                id="uni-short"
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="NIT Calicut"
                className="control-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="uni-country" className="mb-1 block text-xs font-medium">
                Country
              </label>
              <input
                id="uni-country"
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
                className="control-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="uni-domain" className="mb-1 block text-xs font-medium">
                Official email domain
              </label>
              <input
                id="uni-domain"
                type="text"
                required
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="nitc.ac.in"
                autoCapitalize="none"
                autoCorrect="off"
                className="control-input w-full px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="uni-orgs" className="mb-1 block text-xs font-medium">
              Campus GitHub orgs or clubs (comma separated)
            </label>
            <input
              id="uni-orgs"
              type="text"
              value={orgsText}
              onChange={(e) => setOrgsText(e.target.value)}
              placeholder="fosscell, nitc-dev"
              autoCapitalize="none"
              autoCorrect="off"
              className="control-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>

          {/* Generated PR JSON preview */}
          <div
            className="rounded-xl p-3.5"
            style={{
              backgroundColor: "var(--bg-canvas)",
              border: "1px solid var(--border-strong)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>
                data-catalog/universities.json
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="btn-press inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-strong)",
                  color: "var(--ink-primary)",
                }}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre
              className="font-mono-num mt-2 overflow-x-auto text-xs leading-relaxed"
              style={{ color: "var(--ink-primary)" }}
            >
              {jsonSnippet}
            </pre>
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

          {savedMsg && (
            <p
              role="status"
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--accent-lime-soft)",
                border: "1px solid var(--ink-primary)",
                color: "var(--ink-primary)",
              }}
            >
              {savedMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <a
              href={REPO_EDIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
            >
              <GitPullRequest className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Open GitHub PR
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </a>

            <button
              type="submit"
              disabled={submitting || !name.trim() || !shortName.trim() || !domain.trim()}
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              {submitting ? "Sending" : "Submit request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
