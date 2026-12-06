# MergePulse

Find open-source GitHub repositories that actually merge human pull requests — ranked by recent human merges, external contributor acceptance rate, and median turnaround time, with automated bots filtered out.

## Features
- **Hybrid discovery pipeline:** Streams hourly GH Archive dumps + batched GitHub GraphQL queries for authoritative PR merge times, `authorAssociation`, languages, topics, and open newcomer issues.
- **Contributor-first Velocity Score (0–100):** Weights external PR volume, Bayesian-smoothed external merge rate, P50 turnaround speed, community breadth, and onboarding readiness while penalizing bot-heavy repos.
- **GitHub OAuth (`read:user`):** Encrypted `AES-256-GCM` `httpOnly` session cookie with automatic GitHub grant revocation on sign-out (`DELETE /applications/{client_id}/grant`).
- **1-click live sync & repo inspector:** Pull fresh active repositories or inspect any `owner/repo` on demand.
- **Mobile-first UI:** Responsive bottom tab bar, slide-up filter sheet, and safe-area support.

## Local Setup
1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Seed starter data (or run live sync after signing in with GitHub):
   ```bash
   pnpm sync:seed
   ```
4. Start the app:
   ```bash
   pnpm dev
   ```

## License
Proprietary — All Rights Reserved. See [LICENSE](./LICENSE).
