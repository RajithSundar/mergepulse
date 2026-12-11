/**
 * Deep Repository Inspector (Zero GitHub API Rate-Limit)
 * ------------------------------------------------------
 * Fetches README.md + real dependency manifests (package.json, pyproject.toml,
 * requirements.txt, Cargo.toml, go.mod, Dockerfile) from raw.githubusercontent.com
 * to build a rich technical profile for Study B Deep Multi-View Repo Similarity.
 */

import { cached } from "./cache";

export interface DeepRepoProfile {
  readmeExcerpt: string;
  dependencies: string[];
  archTags: string[];
}

const IGNORED_PY_KEYS = new Set([
  "python",
  "version",
  "name",
  "description",
  "readme",
  "license",
  "license-files",
  "requires",
  "requires-python",
  "build-backend",
  "setuptools",
  "hatchling",
  "poetry-core",
  "flit-core",
  "wheel",
  "dependencies",
  "tool",
  "build-system",
  "project",
  "authors",
  "keywords",
  "classifiers",
  "urls",
  "scripts",
  "optional-dependencies",
]);

async function fetchRawFile(fullName: string, filePath: string): Promise<string> {
  const url = `https://raw.githubusercontent.com/${fullName}/HEAD/${filePath}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "MergeTank/1.0" },
      signal: AbortSignal.timeout(2200),
      cache: "no-store",
    });
    if (!res.ok) return "";
    const text = await res.text();
    return text.slice(0, 16_000);
  } catch {
    return "";
  }
}

export function cleanReadmeText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*_`>|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export function parseDeepManifests(files: {
  readme?: string;
  packageJson?: string;
  pyprojectToml?: string;
  requirementsTxt?: string;
  cargoToml?: string;
  goMod?: string;
  dockerfile?: string;
}): DeepRepoProfile {
  const deps = new Set<string>();
  const archTags = new Set<string>();
  let readme = files.readme ?? "";

  if (files.packageJson) {
    archTags.add("ecosystem:node");
    try {
      const pj = JSON.parse(files.packageJson) as Record<string, unknown>;
      for (const section of ["dependencies", "devDependencies", "peerDependencies"]) {
        const block = pj[section];
        if (block && typeof block === "object" && !Array.isArray(block)) {
          for (const dep of Object.keys(block as Record<string, unknown>)) {
            deps.add(`npm:${dep.toLowerCase()}`);
          }
        }
      }
      if (pj.workspaces) archTags.add("arch:monorepo");
      if (typeof pj.description === "string" && !readme) {
        readme = pj.description;
      }
    } catch {
      // ignore malformed package.json
    }
  }

  if (files.pyprojectToml || files.requirementsTxt) {
    archTags.add("ecosystem:python");
    const combined = `${files.requirementsTxt ?? ""}\n${files.pyprojectToml ?? ""}`;
    for (const line of combined.split(/\r?\n/)) {
      const m = line.match(
        /^\s*["']?([a-zA-Z0-9][a-zA-Z0-9._-]{1,40})\s*(?:[=<>!~;,"'\[]|$)/
      );
      if (m) {
        const tok = m[1].toLowerCase();
        if (!IGNORED_PY_KEYS.has(tok)) {
          deps.add(`py:${tok}`);
        }
      }
    }
  }

  if (files.cargoToml) {
    archTags.add("ecosystem:rust");
    let inDeps = false;
    for (const line of files.cargoToml.split(/\r?\n/)) {
      const s = line.trim();
      if (s.startsWith("[")) {
        inDeps = s.toLowerCase().includes("dependencies");
        if (s.toLowerCase().includes("workspace")) {
          archTags.add("arch:monorepo");
        }
        continue;
      }
      if (inDeps && s.includes("=")) {
        const key = s.split("=", 1)[0].trim().toLowerCase();
        if (/^[a-z0-9_-]{2,40}$/.test(key)) {
          deps.add(`cargo:${key}`);
        }
      }
    }
  }

  if (files.goMod) {
    archTags.add("ecosystem:go");
    for (const line of files.goMod.split(/\r?\n/)) {
      const m = line.match(
        /([a-z0-9.-]+\.[a-z]{2,}\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)/
      );
      if (m) {
        deps.add(`go:${m[1].toLowerCase()}`);
      }
    }
  }

  if (files.dockerfile) {
    archTags.add("arch:docker");
  }

  // Detect high-signal framework/domain archetypes from parsed dependencies
  const depArr = Array.from(deps);
  if (depArr.some((d) => d === "npm:next" || d === "npm:react" || d === "npm:vue" || d === "npm:svelte")) {
    archTags.add("arch:frontend-web");
  }
  if (depArr.some((d) => d === "py:torch" || d === "py:transformers" || d === "py:tensorflow" || d === "py:scikit-learn")) {
    archTags.add("arch:ml-ai");
  }
  if (depArr.some((d) => d === "npm:drizzle-orm" || d === "npm:prisma" || d === "py:sqlalchemy" || d === "py:fastapi" || d === "npm:express")) {
    archTags.add("arch:backend-api");
  }
  if (depArr.some((d) => d === "npm:commander" || d === "npm:yargs" || d === "py:typer" || d === "py:click" || d === "cargo:clap")) {
    archTags.add("arch:cli");
  }

  return {
    readmeExcerpt: cleanReadmeText(readme),
    dependencies: depArr.slice(0, 80),
    archTags: Array.from(archTags).sort(),
  };
}

/**
 * Fetches and parses a GitHub repository's README and relevant dependency manifests in parallel.
 * Cached for 10 minutes in-memory and language-targeted to cut network requests by ~60%.
 */
export async function inspectRepoDeep(
  fullName: string,
  primaryLanguage?: string | null
): Promise<DeepRepoProfile> {
  const key = `deep:${fullName.toLowerCase()}`;
  return cached(key, 10 * 60_000, async () => {
    const lang = (primaryLanguage ?? "").toLowerCase();
    const isJs = lang === "typescript" || lang === "javascript" || lang === "vue" || lang === "svelte";
    const isPy = lang === "python" || lang === "jupyter notebook";
    const isRust = lang === "rust";
    const isGo = lang === "go";
    const unknown = !isJs && !isPy && !isRust && !isGo;

    const [
      readme,
      packageJson,
      pyprojectToml,
      requirementsTxt,
      cargoToml,
      goMod,
      dockerfile,
    ] = await Promise.all([
      fetchRawFile(fullName, "README.md"),
      isJs || unknown ? fetchRawFile(fullName, "package.json") : Promise.resolve(""),
      isPy || unknown ? fetchRawFile(fullName, "pyproject.toml") : Promise.resolve(""),
      isPy || unknown ? fetchRawFile(fullName, "requirements.txt") : Promise.resolve(""),
      isRust || unknown ? fetchRawFile(fullName, "Cargo.toml") : Promise.resolve(""),
      isGo || unknown ? fetchRawFile(fullName, "go.mod") : Promise.resolve(""),
      fetchRawFile(fullName, "Dockerfile"),
    ]);

    return parseDeepManifests({
      readme,
      packageJson,
      pyprojectToml,
      requirementsTxt,
      cargoToml,
      goMod,
      dockerfile,
    });
  });
}
