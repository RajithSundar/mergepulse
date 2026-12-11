import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { eq, sql } from "drizzle-orm";
import { getDb, ensureSchema } from "../src/db";
import {
  repositories,
  repoDailyActivity,
  repoDeepProfiles,
} from "../src/db/schema";
import { computeVelocityScore } from "../src/lib/metrics";
import { inspectRepoDeep } from "../src/lib/repo-inspect";

async function main() {
  await ensureSchema();
  const db = getDb();

  console.log("[backfill-ml-v2] Loading repositories and 30d daily activity...");
  const [allRepos, dailyCounts, existingProfiles] = await Promise.all([
    db.select().from(repositories),
    db
      .select({
        repoId: repoDailyActivity.repoId,
        activeDays: sql<number>`sum(case when ${repoDailyActivity.humanMergedCount} > 0 then 1 else 0 end)`,
      })
      .from(repoDailyActivity)
      .groupBy(repoDailyActivity.repoId),
    db.select({ repoId: repoDeepProfiles.repoId }).from(repoDeepProfiles),
  ]);

  const activeDaysByRepo = new Map<string, number>();
  for (const row of dailyCounts) {
    activeDaysByRepo.set(row.repoId, Number(row.activeDays ?? 0));
  }

  // 1. Recompute ML v2 Velocity Scores for all repos
  const now = Date.now();
  let updatedScores = 0;
  for (let i = 0; i < allRepos.length; i += 25) {
    const slice = allRepos.slice(i, i + 25);
    await Promise.all(
      slice.map((r) => {
        const daysSinceLastMerge = r.lastPrMergedAt
          ? Math.max(0, (now - r.lastPrMergedAt) / 86_400_000)
          : 30;
        const activeMergeDays30d = activeDaysByRepo.get(r.id) ?? 0;
        const nextScore = computeVelocityScore({
          mergedPrs30d: r.mergedPrs30d,
          externalMergedPrs30d: r.externalMergedPrs30d,
          externalClosedPrs30d: r.externalClosedPrs30d,
          medianMergeHours: r.medianMergeHours,
          uniqueExternalContributors30d: r.uniqueExternalContributors30d,
          botPrRatio: r.botPrRatio,
          goodFirstIssueCount: r.goodFirstIssueCount,
          helpWantedCount: r.helpWantedCount,
          hasContributingGuide: r.hasContributingGuide,
          isArchived: r.isArchived,
          daysSinceLastMerge,
          activeMergeDays30d,
        });
        if (nextScore === r.velocityScore) return Promise.resolve();
        updatedScores += 1;
        return db
          .update(repositories)
          .set({ velocityScore: nextScore })
          .where(eq(repositories.id, r.id));
      })
    );
  }
  console.log(
    `[backfill-ml-v2] Recomputed ML v2 scores: ${updatedScores}/${allRepos.length} repositories updated.`
  );

  // 2. Deeply profile repos missing from repo_deep_profiles (README + real dependency manifests)
  const profiledSet = new Set(existingProfiles.map((p) => p.repoId.toLowerCase()));
  const toProfile = allRepos.filter((r) => !profiledSet.has(r.id.toLowerCase()));
  console.log(
    `[backfill-ml-v2] Deeply inspecting ${toProfile.length} repositories (README + manifests)...`
  );

  let profiledCount = 0;
  let withDeps = 0;
  const BATCH = 20;
  for (let i = 0; i < toProfile.length; i += BATCH) {
    const slice = toProfile.slice(i, i + BATCH);
    const results = await Promise.all(
      slice.map(async (r) => {
        const deep = await inspectRepoDeep(r.fullName);
        return { repoId: r.id, deep };
      })
    );

    const ts = Date.now();
    await Promise.all(
      results.map(({ repoId, deep }) => {
        if (deep.dependencies.length > 0) withDeps += 1;
        profiledCount += 1;
        return db
          .insert(repoDeepProfiles)
          .values({
            repoId,
            readmeExcerpt: deep.readmeExcerpt,
            dependenciesJson: JSON.stringify(deep.dependencies),
            archTagsJson: JSON.stringify(deep.archTags),
            profiledAt: ts,
          })
          .onConflictDoUpdate({
            target: repoDeepProfiles.repoId,
            set: {
              readmeExcerpt: deep.readmeExcerpt,
              dependenciesJson: JSON.stringify(deep.dependencies),
              archTagsJson: JSON.stringify(deep.archTags),
              profiledAt: ts,
            },
          });
      })
    );

    if ((i + BATCH) % 100 === 0 || i + BATCH >= toProfile.length) {
      console.log(
        `  ...profiled ${Math.min(i + BATCH, toProfile.length)}/${toProfile.length} (${withDeps} with parsed dependencies)`
      );
    }
  }

  console.log(
    `[backfill-ml-v2] DONE! Profiled ${profiledCount} repos (${withDeps} with real dependency stacks).`
  );
}

main().catch((err) => {
  console.error("[backfill-ml-v2] failed:", err);
  process.exit(1);
});
