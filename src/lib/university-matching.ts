import catalogJson from "../../data-catalog/universities.json";

export interface CatalogUniversity {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: "NIRF India" | "Global" | "Community";
  rankingPosition: number;
  domain: string;
  githubOrgs: string[];
}

export const CATALOG_UNIVERSITIES: CatalogUniversity[] =
  catalogJson as CatalogUniversity[];

const SLUG_SET = new Set(CATALOG_UNIVERSITIES.map((u) => u.slug.toLowerCase()));

/**
 * Extracts a valid university slug from GitHub repository topics.
 * Recognizes `mergepulse-<slug>` (e.g. `mergepulse-iit-madras`, `mergepulse-mit`).
 */
export function extractUniversitySlugFromTopics(
  topics: string[],
  knownSlugs: Set<string> = SLUG_SET
): string | null {
  for (const raw of topics) {
    const t = raw.toLowerCase().trim();
    if (!t.startsWith("mergepulse-")) continue;
    const candidate = t.slice("mergepulse-".length);
    if (candidate && knownSlugs.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Returns true if `owner` is a curated official campus org/club for `universitySlug`.
 */
export function isTrustedCampusOrg(
  owner: string,
  universitySlug: string | null | undefined
): boolean {
  if (!owner || !universitySlug) return false;
  const uni = CATALOG_UNIVERSITIES.find(
    (u) => u.slug.toLowerCase() === universitySlug.toLowerCase()
  );
  if (!uni) return false;
  const normalizedOwner = owner.toLowerCase();
  return uni.githubOrgs.some((org) => org.toLowerCase() === normalizedOwner);
}
