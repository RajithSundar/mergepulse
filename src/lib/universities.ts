import { eq, sql, asc, desc } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import {
  universities,
  repoUniversities,
  repositories,
  repoTopics,
  repoDailyActivity,
} from "@/db/schema";
import type { RepoListItem } from "./queries";

export interface UniversitySeed {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: "NIRF India" | "Global";
  rankingPosition: number;
  domain: string;
  githubOrgs: string[];
}

export const UNIVERSITY_CATALOG: UniversitySeed[] = [
  // Top NIRF Engineering Universities (India)
  {
    slug: "iit-madras",
    name: "Indian Institute of Technology Madras",
    shortName: "IIT Madras",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 1,
    domain: "iitm.ac.in",
    githubOrgs: ["WebOps-and-Blockchain-Club", "cfi-iitm", "IITM-BS"],
  },
  {
    slug: "iit-delhi",
    name: "Indian Institute of Technology Delhi",
    shortName: "IIT Delhi",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 2,
    domain: "iitd.ac.in",
    githubOrgs: ["devclub-iitd", "AriesIITD", "bclub-iitd"],
  },
  {
    slug: "iit-bombay",
    name: "Indian Institute of Technology Bombay",
    shortName: "IIT Bombay",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 3,
    domain: "iitb.ac.in",
    githubOrgs: ["wncc", "devcom-iitb", "IITB-CDEEP"],
  },
  {
    slug: "iit-kanpur",
    name: "Indian Institute of Technology Kanpur",
    shortName: "IIT Kanpur",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 4,
    domain: "iitk.ac.in",
    githubOrgs: ["pclubiitk", "Programming-Club-IITK"],
  },
  {
    slug: "iit-kharagpur",
    name: "Indian Institute of Technology Kharagpur",
    shortName: "IIT Kharagpur",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 5,
    domain: "iitkgp.ac.in",
    githubOrgs: ["kossiitkgp", "metakgp"],
  },
  {
    slug: "iit-roorkee",
    name: "Indian Institute of Technology Roorkee",
    shortName: "IIT Roorkee",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 6,
    domain: "iitr.ac.in",
    githubOrgs: ["sdslabs", "IMGIITRoorkee", "mdgspace"],
  },
  {
    slug: "iit-guwahati",
    name: "Indian Institute of Technology Guwahati",
    shortName: "IIT Guwahati",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 7,
    domain: "iitg.ac.in",
    githubOrgs: ["swciitg", "caciitg"],
  },
  {
    slug: "iit-hyderabad",
    name: "Indian Institute of Technology Hyderabad",
    shortName: "IIT Hyderabad",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 8,
    domain: "iith.ac.in",
    githubOrgs: ["LambdaIITH", "IITH"],
  },
  {
    slug: "nit-trichy",
    name: "National Institute of Technology Tiruchirappalli",
    shortName: "NIT Trichy",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 9,
    domain: "nitt.edu",
    githubOrgs: ["delta", "SpiderNitt"],
  },
  {
    slug: "iit-bhu",
    name: "Indian Institute of Technology (BHU) Varanasi",
    shortName: "IIT BHU",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 10,
    domain: "iitbhu.ac.in",
    githubOrgs: ["COPS-IITBHU"],
  },
  {
    slug: "vit-vellore",
    name: "Vellore Institute of Technology",
    shortName: "VIT Vellore",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 11,
    domain: "vit.ac.in",
    githubOrgs: ["GDGVIT", "ACM-VIT", "IEEE-CS-VIT", "CodeChefVIT"],
  },
  {
    slug: "jadavpur-university",
    name: "Jadavpur University",
    shortName: "Jadavpur Univ",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 12,
    domain: "jadavpuruniversity.in",
    githubOrgs: ["Jadavpur-University-Robotics-Club", "ieee-ju"],
  },
  {
    slug: "srm-ist",
    name: "SRM Institute of Science and Technology",
    shortName: "SRM IST",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 13,
    domain: "srmist.edu.in",
    githubOrgs: ["SRM-IST-KTR", "srmkzilla", "GithubCommunitySRM"],
  },
  {
    slug: "anna-university",
    name: "Anna University (CEG)",
    shortName: "Anna Univ",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 14,
    domain: "annauniv.edu",
    githubOrgs: ["ceg-tech-forum", "CSAU-CEG"],
  },
  {
    slug: "iit-indore",
    name: "Indian Institute of Technology Indore",
    shortName: "IIT Indore",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 16,
    domain: "iiti.ac.in",
    githubOrgs: ["DaemonLab", "PClub-IITI"],
  },
  {
    slug: "nit-surathkal",
    name: "National Institute of Technology Karnataka, Surathkal",
    shortName: "NIT Surathkal",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 17,
    domain: "nitk.ac.in",
    githubOrgs: ["IRIS-NITK", "IEEE-NITK", "WebClub-NITK"],
  },
  {
    slug: "nit-rourkela",
    name: "National Institute of Technology Rourkela",
    shortName: "NIT Rourkela",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 19,
    domain: "nitrkl.ac.in",
    githubOrgs: ["dscnitrourkela", "OpenCode-NITR"],
  },
  {
    slug: "bits-pilani",
    name: "Birla Institute of Technology and Science, Pilani",
    shortName: "BITS Pilani",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 20,
    domain: "bits-pilani.ac.in",
    githubOrgs: ["crux-bphc", "dvm-bitspilani", "bpgc-devsoc"],
  },
  {
    slug: "dtu-delhi",
    name: "Delhi Technological University",
    shortName: "DTU",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 27,
    domain: "dtu.ac.in",
    githubOrgs: ["dtu-times", "IOSD"],
  },
  {
    slug: "iiit-hyderabad",
    name: "International Institute of Information Technology Hyderabad",
    shortName: "IIIT Hyderabad",
    country: "India",
    rankingCategory: "NIRF India",
    rankingPosition: 47,
    domain: "iiit.ac.in",
    githubOrgs: ["OSDG-IIITH", "Clubs-Council-IIITH"],
  },

  // Top Global CS & Engineering Universities
  {
    slug: "mit",
    name: "Massachusetts Institute of Technology",
    shortName: "MIT",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 1,
    domain: "mit.edu",
    githubOrgs: ["mit-pdos", "mit-cml", "mit-han-lab", "sipb"],
  },
  {
    slug: "stanford",
    name: "Stanford University",
    shortName: "Stanford",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 2,
    domain: "stanford.edu",
    githubOrgs: ["stanfordnlp", "stanford-oval", "stanford-crfm"],
  },
  {
    slug: "uc-berkeley",
    name: "University of California, Berkeley",
    shortName: "UC Berkeley",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 3,
    domain: "berkeley.edu",
    githubOrgs: ["ucb-bar", "BerkeleyAutomation", "ocf"],
  },
  {
    slug: "cmu",
    name: "Carnegie Mellon University",
    shortName: "CMU",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 4,
    domain: "cmu.edu",
    githubOrgs: ["cmu-db", "ScottyLabs", "cmudig"],
  },
  {
    slug: "oxford",
    name: "University of Oxford",
    shortName: "Oxford",
    country: "United Kingdom",
    rankingCategory: "Global",
    rankingPosition: 5,
    domain: "ox.ac.uk",
    githubOrgs: ["oxcsml", "ox-it"],
  },
  {
    slug: "cambridge",
    name: "University of Cambridge",
    shortName: "Cambridge",
    country: "United Kingdom",
    rankingCategory: "Global",
    rankingPosition: 6,
    domain: "cam.ac.uk",
    githubOrgs: ["cambridge-mlg", "ucam-cldt"],
  },
  {
    slug: "eth-zurich",
    name: "ETH Zurich",
    shortName: "ETH Zurich",
    country: "Switzerland",
    rankingCategory: "Global",
    rankingPosition: 7,
    domain: "ethz.ch",
    githubOrgs: ["eth-sri", "ethz-asl", "ethz-rsl"],
  },
  {
    slug: "nus",
    name: "National University of Singapore",
    shortName: "NUS",
    country: "Singapore",
    rankingCategory: "Global",
    rankingPosition: 8,
    domain: "nus.edu.sg",
    githubOrgs: ["nusmodifications", "nus-cs2103-AY2425S1", "nushackers"],
  },
  {
    slug: "imperial-college",
    name: "Imperial College London",
    shortName: "Imperial",
    country: "United Kingdom",
    rankingCategory: "Global",
    rankingPosition: 9,
    domain: "imperial.ac.uk",
    githubOrgs: ["ImperialCollegeLondon", "docsoc"],
  },
  {
    slug: "ntu-singapore",
    name: "Nanyang Technological University",
    shortName: "NTU",
    country: "Singapore",
    rankingCategory: "Global",
    rankingPosition: 10,
    domain: "ntu.edu.sg",
    githubOrgs: ["NTUOSS", "NTU-CSE"],
  },
  {
    slug: "georgia-tech",
    name: "Georgia Institute of Technology",
    shortName: "Georgia Tech",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 11,
    domain: "gatech.edu",
    githubOrgs: ["gt-ospo", "HackGT"],
  },
  {
    slug: "cornell",
    name: "Cornell University",
    shortName: "Cornell",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 12,
    domain: "cornell.edu",
    githubOrgs: ["cornell-dti", "cuappdev"],
  },
  {
    slug: "uiuc",
    name: "University of Illinois Urbana-Champaign",
    shortName: "UIUC",
    country: "United States",
    rankingCategory: "Global",
    rankingPosition: 13,
    domain: "illinois.edu",
    githubOrgs: ["acm-uiuc", "illinois-cs"],
  },
  {
    slug: "waterloo",
    name: "University of Waterloo",
    shortName: "Waterloo",
    country: "Canada",
    rankingCategory: "Global",
    rankingPosition: 14,
    domain: "uwaterloo.ca",
    githubOrgs: ["uwblueprint", "UWCS", "uWaterloo"],
  },
  {
    slug: "university-of-toronto",
    name: "University of Toronto",
    shortName: "U of T",
    country: "Canada",
    rankingCategory: "Global",
    rankingPosition: 15,
    domain: "utoronto.ca",
    githubOrgs: ["utmist", "uoft-cs"],
  },
  {
    slug: "tu-munich",
    name: "Technical University of Munich",
    shortName: "TU Munich",
    country: "Germany",
    rankingCategory: "Global",
    rankingPosition: 16,
    domain: "tum.de",
    githubOrgs: ["TUM-Dev", "ls1intum"],
  },
  {
    slug: "kaist",
    name: "KAIST",
    shortName: "KAIST",
    country: "South Korea",
    rankingCategory: "Global",
    rankingPosition: 17,
    domain: "kaist.ac.kr",
    githubOrgs: ["sparcs-kaist", "kaist-cp"],
  },
  {
    slug: "tsinghua",
    name: "Tsinghua University",
    shortName: "Tsinghua",
    country: "China",
    rankingCategory: "Global",
    rankingPosition: 18,
    domain: "tsinghua.edu.cn",
    githubOrgs: ["tuna", "thunlp", "THUDM"],
  },
];

let seeded = false;

export async function ensureUniversitiesSeeded() {
  await ensureSchema();
  if (seeded) return;
  const db = getDb();

  for (const u of UNIVERSITY_CATALOG) {
    await db
      .insert(universities)
      .values({
        slug: u.slug,
        name: u.name,
        shortName: u.shortName,
        country: u.country,
        rankingCategory: u.rankingCategory,
        rankingPosition: u.rankingPosition,
        domain: u.domain,
        githubOrgs: JSON.stringify(u.githubOrgs),
      })
      .onConflictDoUpdate({
        target: universities.slug,
        set: {
          name: u.name,
          shortName: u.shortName,
          country: u.country,
          rankingCategory: u.rankingCategory,
          rankingPosition: u.rankingPosition,
          domain: u.domain,
          githubOrgs: JSON.stringify(u.githubOrgs),
        },
      });
  }
  seeded = true;
}

export interface UniversitySummary {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: string;
  rankingPosition: number;
  domain: string;
  githubOrgs: string[];
  repoCount: number;
  mergedPrs30d: number;
}

export async function listUniversities(options?: {
  q?: string;
  category?: string;
}): Promise<UniversitySummary[]> {
  await ensureUniversitiesSeeded();
  const db = getDb();

  const rows = await db
    .select({
      slug: universities.slug,
      name: universities.name,
      shortName: universities.shortName,
      country: universities.country,
      rankingCategory: universities.rankingCategory,
      rankingPosition: universities.rankingPosition,
      domain: universities.domain,
      githubOrgs: universities.githubOrgs,
      repoCount: sql<number>`count(${repoUniversities.repoId})`,
      mergedPrs30d: sql<number>`coalesce(sum(${repositories.mergedPrs30d}), 0)`,
    })
    .from(universities)
    .leftJoin(
      repoUniversities,
      eq(universities.slug, repoUniversities.universitySlug)
    )
    .leftJoin(repositories, eq(repoUniversities.repoId, repositories.id))
    .groupBy(universities.slug)
    .orderBy(asc(universities.rankingCategory), asc(universities.rankingPosition));

  let items: UniversitySummary[] = rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    shortName: r.shortName,
    country: r.country,
    rankingCategory: r.rankingCategory,
    rankingPosition: r.rankingPosition,
    domain: r.domain,
    githubOrgs: safeParseArray(r.githubOrgs),
    repoCount: Number(r.repoCount ?? 0),
    mergedPrs30d: Number(r.mergedPrs30d ?? 0),
  }));

  if (options?.category && options.category !== "all") {
    items = items.filter(
      (u) => u.rankingCategory.toLowerCase() === options.category!.toLowerCase()
    );
  }

  if (options?.q && options.q.trim()) {
    const needle = options.q.trim().toLowerCase();
    items = items.filter(
      (u) =>
        u.name.toLowerCase().includes(needle) ||
        u.shortName.toLowerCase().includes(needle) ||
        u.country.toLowerCase().includes(needle) ||
        u.domain.toLowerCase().includes(needle) ||
        u.githubOrgs.some((o) => o.toLowerCase().includes(needle))
    );
  }

  return items;
}

export async function getUniversityDetail(slug: string): Promise<{
  university: UniversitySummary;
  repos: RepoListItem[];
} | null> {
  await ensureUniversitiesSeeded();
  const db = getDb();

  const [uni] = await db
    .select()
    .from(universities)
    .where(eq(universities.slug, slug))
    .limit(1);

  if (!uni) return null;

  const repoRows = await db
    .select({ repo: repositories })
    .from(repoUniversities)
    .innerJoin(repositories, eq(repoUniversities.repoId, repositories.id))
    .where(eq(repoUniversities.universitySlug, slug))
    .orderBy(desc(repositories.velocityScore), desc(repositories.lastPrMergedAt));

  const repos: RepoListItem[] = [];
  for (const { repo: r } of repoRows) {
    const [topics, daily] = await Promise.all([
      db.select().from(repoTopics).where(eq(repoTopics.repoId, r.id)),
      db
        .select()
        .from(repoDailyActivity)
        .where(eq(repoDailyActivity.repoId, r.id))
        .orderBy(asc(repoDailyActivity.date)),
    ]);

    repos.push({
      id: r.id,
      owner: r.owner,
      name: r.name,
      fullName: r.fullName,
      description: r.description,
      htmlUrl: r.htmlUrl,
      primaryLanguage: r.primaryLanguage,
      license: r.license,
      stars: r.stars,
      forks: r.forks,
      goodFirstIssueCount: r.goodFirstIssueCount,
      helpWantedCount: r.helpWantedCount,
      hasContributingGuide: r.hasContributingGuide,
      mergedPrs30d: r.mergedPrs30d,
      externalMergedPrs30d: r.externalMergedPrs30d,
      externalMergeRate: r.externalMergeRate,
      medianMergeHours: r.medianMergeHours,
      p90MergeHours: r.p90MergeHours,
      uniqueExternalContributors30d: r.uniqueExternalContributors30d,
      botPrRatio: r.botPrRatio,
      velocityScore: r.velocityScore,
      lastPrMergedAt: r.lastPrMergedAt,
      topics: topics.map((t) => t.topic).slice(0, 5),
      sparkline: daily.map((d) => d.humanMergedCount).slice(-14),
    });
  }

  const totalMerged = repos.reduce((sum, r) => sum + r.mergedPrs30d, 0);

  return {
    university: {
      slug: uni.slug,
      name: uni.name,
      shortName: uni.shortName,
      country: uni.country,
      rankingCategory: uni.rankingCategory,
      rankingPosition: uni.rankingPosition,
      domain: uni.domain,
      githubOrgs: safeParseArray(uni.githubOrgs),
      repoCount: repos.length,
      mergedPrs30d: totalMerged,
    },
    repos,
  };
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
