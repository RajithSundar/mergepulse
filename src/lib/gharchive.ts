import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";
import readline from "node:readline";
import { isBotAuthor } from "./metrics";

export interface CandidateTally {
  fullName: string;
  prEventCount: number;
  uniqueActors: number;
  lastSeenAt: number;
}

interface RawGhArchiveEvent {
  type?: string;
  actor?: { login?: string };
  repo?: { name?: string };
  created_at?: string;
  payload?: {
    action?: string;
    pull_request?: {
      merged?: boolean;
      merged_at?: string | null;
      user?: { login?: string; type?: string };
    };
  };
}

/**
 * Formats a UTC Date into GH Archive's hourly file URL:
 * https://data.gharchive.org/YYYY-MM-DD-H.json.gz (hour is unpadded 0..23)
 */
export function ghArchiveHourUrl(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const h = date.getUTCHours();
  return `https://data.gharchive.org/${yyyy}-${mm}-${dd}-${h}.json.gz`;
}

/**
 * Defensively evaluates whether a GH Archive JSON line represents a human
 * PR merge/close event. Handles both full payloads (pre-late-2025) and
 * trimmed payloads where `pull_request.merged` may be omitted.
 */
export function parseGhArchiveLine(
  line: string
): { repoName: string; actor: string; timestampMs: number } | null {
  if (!line || !line.includes('"PullRequestEvent"')) return null;

  let ev: RawGhArchiveEvent;
  try {
    ev = JSON.parse(line) as RawGhArchiveEvent;
  } catch {
    return null;
  }

  if (ev.type !== "PullRequestEvent") return null;

  const action = ev.payload?.action;
  if (action !== "closed" && action !== "merged") return null;

  // If `merged` is explicitly false, skip unmerged closes
  const pr = ev.payload?.pull_request;
  if (pr && pr.merged === false) return null;

  const repoName = ev.repo?.name;
  if (!repoName || !repoName.includes("/")) return null;

  const actor = pr?.user?.login ?? ev.actor?.login ?? null;
  const actorType = pr?.user?.type ?? null;
  if (isBotAuthor(actor, actorType)) return null;

  const timestampMs = ev.created_at ? Date.parse(ev.created_at) : Date.now();
  return {
    repoName,
    actor: actor!.toLowerCase(),
    timestampMs: Number.isNaN(timestampMs) ? Date.now() : timestampMs,
  };
}

/**
 * Streams a gzipped NDJSON GH Archive stream and tallies active candidate repos.
 */
export async function parseGhArchiveGzipStream(
  gzipStream: Readable,
  accumulator?: Map<string, { count: number; actors: Set<string>; lastSeenAt: number }>
): Promise<Map<string, { count: number; actors: Set<string>; lastSeenAt: number }>> {
  const map =
    accumulator ??
    new Map<string, { count: number; actors: Set<string>; lastSeenAt: number }>();

  const gunzip = createGunzip();
  const rl = readline.createInterface({
    input: gzipStream.pipe(gunzip),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    const parsed = parseGhArchiveLine(line);
    if (!parsed) continue;

    const existing = map.get(parsed.repoName);
    if (existing) {
      existing.count += 1;
      existing.actors.add(parsed.actor);
      if (parsed.timestampMs > existing.lastSeenAt) {
        existing.lastSeenAt = parsed.timestampMs;
      }
    } else {
      map.set(parsed.repoName, {
        count: 1,
        actors: new Set([parsed.actor]),
        lastSeenAt: parsed.timestampMs,
      });
    }
  }

  return map;
}

export function finalizeTallies(
  map: Map<string, { count: number; actors: Set<string>; lastSeenAt: number }>,
  minEvents = 2
): CandidateTally[] {
  const out: CandidateTally[] = [];
  for (const [fullName, info] of map.entries()) {
    if (info.count >= minEvents) {
      out.push({
        fullName,
        prEventCount: info.count,
        uniqueActors: info.actors.size,
        lastSeenAt: info.lastSeenAt,
      });
    }
  }
  out.sort((a, b) => b.prEventCount - a.prEventCount);
  return out;
}
