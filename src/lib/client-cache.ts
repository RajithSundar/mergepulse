"use client";

/**
 * Client-side single-flight deduplication + short TTL cache for shared UI state
 * (/api/auth/me and /api/bookmarks?mode=ids) so multiple mounted components
 * (Navbar, LivingTankHero, DirectoryExplorer) share one network call.
 */

interface Entry<T> {
  data: T;
  expiresAt: number;
}

const mem = new Map<string, Entry<unknown>>();
const pending = new Map<string, Promise<unknown>>();

export async function fetchCachedJson<T>(
  url: string,
  ttlMs = 15_000
): Promise<T | null> {
  const now = Date.now();
  const hit = mem.get(url);
  if (hit && hit.expiresAt > now) {
    return hit.data as T;
  }

  const existing = pending.get(url);
  if (existing) {
    return existing as Promise<T | null>;
  }

  const req = fetch(url)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as T;
      mem.set(url, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .catch(() => null)
    .finally(() => {
      pending.delete(url);
    });

  pending.set(url, req);
  return req;
}

export function invalidateClientCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    mem.clear();
    return;
  }
  for (const k of mem.keys()) {
    if (k.startsWith(urlPrefix)) {
      mem.delete(k);
    }
  }
}
