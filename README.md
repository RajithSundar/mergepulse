# MergeTank

Find open-source GitHub repositories that actually merge human pull requests — ranked by recent human merges, external contributor acceptance rate, and median turnaround time, with automated bots filtered out.

**Live app:** https://mergetank.vercel.app

## Features
- **Hybrid discovery pipeline:** Streams hourly GH Archive dumps + batched GitHub GraphQL queries for authoritative PR merge times, `authorAssociation`, languages, topics, and open newcomer issues.
- **Contributor-first Velocity Score (0–100):** Weights external PR volume, Bayesian-smoothed external merge rate, P50 turnaround speed, community breadth, and onboarding readiness while penalizing bot-heavy repos.
- **Contribute by University:** 38+ top NIRF India engineering institutes and global CS/engineering universities with campus hubs, 1-click campus org syncing, and PR-based university additions (`data-catalog/universities.json`).
- **Activity Tab & Global Leaderboard (`/activity`):** 16-week GitHub/LeetCode-style green contribution bar, streak tracking, automatic outbound click attribution (`Via MergeTank`), and a global activeness leaderboard.
- **The Founding Ten Hall of Fame (`/hall-of-fame`):** Permanent collector plaques for the first 10 developers to click a repository on MergeTank and ship a verified public pull request.
- **2-Topic Repo Opt-In + Hybrid Moderation:** Add GitHub topics `mergetank` and `mergetank-<university-slug>` to any public repo to be discovered automatically.
- **Read-only GitHub OAuth (`read:user`):** Encrypted `AES-256-GCM` `httpOnly` session cookie with automatic GitHub grant revocation on sign-out.

## Add Your University via Pull Request
1. Edit [`data-catalog/universities.json`](./data-catalog/universities.json) and add your university entry.
2. Validate locally with `pnpm validate:catalog` (also runs automatically in GitHub Actions on PRs).
3. Open a pull request! See [CONTRIBUTING.md](./CONTRIBUTING.md) for the schema.

## Local Setup
1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env.local` and configure your environment variables:
   ```bash
   cp .env.example .env.local
   ```
3. Seed starter data (or sign in with GitHub and click **Sync live repos**):
   ```bash
   pnpm sync:seed
   ```
4. Start the app:
   ```bash
   pnpm dev
   ```

## License & Trademark
Copyright (c) 2026 RajithSundar.

MergeTank is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](./LICENSE). If you run a modified version as a public network service, you must make the modified source code available under AGPL-3.0.

**Trademark Notice:** The AGPL-3.0 license does not grant permission to use the **MergeTank** name, branding, or logo for competing hosted services without prior written consent from RajithSundar.

**Contributing & CLA:** Pull requests are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Contributor License Agreement (CLA.md)](./CLA.md).
