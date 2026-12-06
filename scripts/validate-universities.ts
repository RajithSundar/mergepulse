import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const universitySchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  name: z.string().min(3).max(120),
  shortName: z.string().min(2).max(40),
  country: z.string().min(2).max(60),
  rankingCategory: z.enum(["NIRF India", "Global", "Community"]),
  rankingPosition: z.number().int().min(1).max(9999),
  domain: z
    .string()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Domain must be a valid hostname"),
  githubOrgs: z
    .array(z.string().regex(/^[A-Za-z0-9-]+$/, "Invalid GitHub org name"))
    .max(10),
});

const catalogSchema = z.array(universitySchema).min(1);

const catalogPath = path.resolve(
  process.cwd(),
  "data-catalog/universities.json"
);
const raw = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const parsed = catalogSchema.safeParse(raw);

if (!parsed.success) {
  console.error("Invalid data-catalog/universities.json:");
  console.error(JSON.stringify(parsed.error.flatten(), null, 2));
  process.exit(1);
}

const slugs = new Set<string>();
for (const entry of parsed.data) {
  if (slugs.has(entry.slug)) {
    console.error(`Duplicate university slug found: ${entry.slug}`);
    process.exit(1);
  }
  slugs.add(entry.slug);
}

console.log(
  `[validate:catalog] Validated ${parsed.data.length} universities in data-catalog/universities.json.`
);
