import { describe, it, expect } from "vitest";
import { gzipSync } from "node:zlib";
import { Readable } from "node:stream";
import {
  ghArchiveHourUrl,
  parseGhArchiveLine,
  parseGhArchiveGzipStream,
  finalizeTallies,
} from "../gharchive";

describe("gharchive parser", () => {
  it("builds unpadded UTC hour URLs", () => {
    const d = new Date("2026-12-06T07:45:00Z");
    expect(ghArchiveHourUrl(d)).toBe(
      "https://data.gharchive.org/2026-12-06-7.json.gz"
    );
  });

  it("handles both full and trimmed PullRequestEvent payloads and skips bots", () => {
    const fullMerged = JSON.stringify({
      type: "PullRequestEvent",
      actor: { login: "alice" },
      repo: { name: "astral-sh/ruff" },
      created_at: "2026-12-06T10:00:00Z",
      payload: {
        action: "closed",
        pull_request: { merged: true, user: { login: "alice", type: "User" } },
      },
    });
    const fullUnmerged = JSON.stringify({
      type: "PullRequestEvent",
      actor: { login: "bob" },
      repo: { name: "astral-sh/ruff" },
      created_at: "2026-12-06T10:05:00Z",
      payload: {
        action: "closed",
        pull_request: { merged: false, user: { login: "bob", type: "User" } },
      },
    });
    const trimmedEvent = JSON.stringify({
      type: "PullRequestEvent",
      actor: { login: "carol" },
      repo: { name: "astral-sh/ruff" },
      created_at: "2026-12-06T10:10:00Z",
      payload: { action: "merged" },
    });
    const botEvent = JSON.stringify({
      type: "PullRequestEvent",
      actor: { login: "dependabot[bot]" },
      repo: { name: "astral-sh/ruff" },
      created_at: "2026-12-06T10:15:00Z",
      payload: { action: "closed", pull_request: { merged: true } },
    });

    expect(parseGhArchiveLine(fullMerged)?.actor).toBe("alice");
    expect(parseGhArchiveLine(fullUnmerged)).toBeNull();
    expect(parseGhArchiveLine(trimmedEvent)?.actor).toBe("carol");
    expect(parseGhArchiveLine(botEvent)).toBeNull();
  });

  it("streams gzipped NDJSON and tallies active repos", async () => {
    const lines = [
      JSON.stringify({
        type: "PullRequestEvent",
        actor: { login: "alice" },
        repo: { name: "honojs/hono" },
        created_at: "2026-12-06T10:00:00Z",
        payload: { action: "closed", pull_request: { merged: true } },
      }),
      JSON.stringify({
        type: "PullRequestEvent",
        actor: { login: "bob" },
        repo: { name: "honojs/hono" },
        created_at: "2026-12-06T10:10:00Z",
        payload: { action: "closed", pull_request: { merged: true } },
      }),
      JSON.stringify({
        type: "PushEvent",
        actor: { login: "alice" },
        repo: { name: "other/repo" },
        created_at: "2026-12-06T10:15:00Z",
        payload: {},
      }),
    ].join("\n");

    const gz = gzipSync(Buffer.from(lines, "utf8"));
    const map = await parseGhArchiveGzipStream(Readable.from([gz]));
    const tallies = finalizeTallies(map, 2);

    expect(tallies).toHaveLength(1);
    expect(tallies[0].fullName).toBe("honojs/hono");
    expect(tallies[0].prEventCount).toBe(2);
    expect(tallies[0].uniqueActors).toBe(2);
  });
});
