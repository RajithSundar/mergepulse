import { describe, it, expect } from "vitest";
import { selectQualifyingFounders } from "../hall-of-fame";

describe("Hall of Fame founding 10 selection", () => {
  it("inducts only users who clicked a repo on MergeTank and opened/merged a PR there, ordered earliest first", () => {
    const tracked = [
      { login: "alice", repoId: "astral-sh/ruff" },
      { login: "bob", repoId: "honojs/hono" },
      { login: "charlie", repoId: "clickhouse/loom" },
    ];

    const contributions = [
      // Alice opened a PR to a DIFFERENT repo (not clicked) -> excluded
      {
        login: "alice",
        repoFullName: "facebook/react",
        prNumber: 1,
        title: "Unrelated PR",
        url: "https://github.com/facebook/react/pull/1",
        state: "MERGED",
        occurredAt: 1000,
      },
      // Bob opened a PR to his clicked repo at t=3000
      {
        login: "bob",
        repoFullName: "honojs/hono",
        prNumber: 42,
        title: "Fix router edge case",
        url: "https://github.com/honojs/hono/pull/42",
        state: "MERGED",
        occurredAt: 3000,
      },
      // Charlie opened a PR to his clicked repo earlier at t=2000 -> should be #1
      {
        login: "charlie",
        repoFullName: "ClickHouse/loom",
        prNumber: 99,
        title: "Handle cancel cleanly",
        url: "https://github.com/ClickHouse/loom/pull/99",
        state: "OPEN",
        occurredAt: 2000,
      },
      // Charlie opened a second PR later at t=5000 -> should not duplicate Charlie
      {
        login: "charlie",
        repoFullName: "ClickHouse/loom",
        prNumber: 101,
        title: "Follow-up",
        url: "https://github.com/ClickHouse/loom/pull/101",
        state: "MERGED",
        occurredAt: 5000,
      },
      // Alice has a CLOSED (unmerged) PR to her clicked repo -> excluded
      {
        login: "alice",
        repoFullName: "astral-sh/ruff",
        prNumber: 7,
        title: "Closed PR",
        url: "https://github.com/astral-sh/ruff/pull/7",
        state: "CLOSED",
        occurredAt: 1500,
      },
    ];

    const profiles = new Map([
      ["bob", { name: "Bob Builder", avatarUrl: "https://example.com/bob.png" }],
      [
        "charlie",
        { name: "Charlie Dev", avatarUrl: "https://example.com/charlie.png" },
      ],
    ]);

    const result = selectQualifyingFounders(
      tracked,
      contributions,
      profiles,
      new Set(),
      10
    );

    expect(result).toHaveLength(2);
    expect(result[0].login).toBe("charlie");
    expect(result[0].prNumber).toBe(99);
    expect(result[1].login).toBe("bob");
    expect(result[1].prNumber).toBe(42);
  });

  it("respects remaining seat cap and skips already-inducted founders", () => {
    const tracked = [
      { login: "alice", repoId: "org/a" },
      { login: "bob", repoId: "org/b" },
    ];
    const contributions = [
      {
        login: "alice",
        repoFullName: "org/a",
        prNumber: 1,
        title: "PR A",
        url: "https://github.com/org/a/pull/1",
        state: "MERGED",
        occurredAt: 1000,
      },
      {
        login: "bob",
        repoFullName: "org/b",
        prNumber: 2,
        title: "PR B",
        url: "https://github.com/org/b/pull/2",
        state: "OPEN",
        occurredAt: 2000,
      },
    ];

    const result = selectQualifyingFounders(
      tracked,
      contributions,
      new Map(),
      new Set(["alice"]),
      1
    );

    expect(result).toHaveLength(1);
    expect(result[0].login).toBe("bob");
  });
});
