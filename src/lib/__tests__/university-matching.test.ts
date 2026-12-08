import { describe, it, expect } from "vitest";
import {
  extractUniversitySlugFromTopics,
  isTrustedCampusOrg,
} from "../university-matching";

describe("university topic & trust matching", () => {
  it("extracts valid mergetank-<slug> topics and ignores unknown ones", () => {
    expect(
      extractUniversitySlugFromTopics(["mergetank", "mergetank-iit-madras", "rust"])
    ).toBe("iit-madras");
    expect(
      extractUniversitySlugFromTopics(["mergetank", "mergetank-mit"])
    ).toBe("mit");
    expect(
      extractUniversitySlugFromTopics(["mergetank", "mergetank-fake-uni-999"])
    ).toBeNull();
    expect(extractUniversitySlugFromTopics(["typescript", "cli"])).toBeNull();
  });

  it("recognizes curated official campus orgs as trusted", () => {
    expect(isTrustedCampusOrg("wncc", "iit-bombay")).toBe(true);
    expect(isTrustedCampusOrg("DevClub-IITD", "iit-delhi")).toBe(true);
    expect(isTrustedCampusOrg("mit-pdos", "mit")).toBe(true);
    expect(isTrustedCampusOrg("random-student", "iit-bombay")).toBe(false);
    expect(isTrustedCampusOrg("wncc", "mit")).toBe(false);
  });
});
