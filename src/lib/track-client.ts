"use client";

/**
 * Records that the signed-in user clicked through to contribute to a repository
 * discovered on MergePulse. Fails silently if signed out or offline.
 */
export function trackRepoClick(fullName: string): void {
  if (!fullName || typeof window === "undefined") return;
  try {
    void fetch("/api/activity/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore network errors on outbound navigation
  }
}
