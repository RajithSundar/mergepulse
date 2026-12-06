import { describe, it, expect } from "vitest";
import { encryptSession, decryptSession, type GitHubSession } from "../auth";

describe("GitHub session encryption", () => {
  it("encrypts and decrypts a GitHub session cleanly", () => {
    const sample: GitHubSession = {
      login: "octocat",
      name: "The Octocat",
      avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4",
      token: "test-oauth-session-token-fixture",
      source: "oauth",
    };

    const sealed = encryptSession(sample);
    expect(sealed).not.toContain(sample.token);
    expect(sealed).not.toContain(sample.login);

    const restored = decryptSession(sealed);
    expect(restored).toEqual(sample);
  });

  it("rejects tampered or malformed cookies", () => {
    const sample: GitHubSession = {
      login: "octocat",
      name: null,
      avatarUrl: "",
      token: "test-pat-session-token-fixture",
      source: "pat",
    };
    const sealed = encryptSession(sample);
    const tampered = sealed.slice(0, -4) + "AAAA";
    expect(decryptSession(tampered)).toBeNull();
    expect(decryptSession("not-valid")).toBeNull();
  });
});
