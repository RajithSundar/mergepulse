# Contributing to MergePulse

We welcome pull requests — especially from students adding their universities and campus coding clubs!

## Contributor License Agreement (CLA)

Before your first pull request can be merged, you must sign our [Contributor License Agreement (`CLA.md`)](./CLA.md).

- You keep full copyright ownership of your contributions.
- Signing grants MergePulse a license (including sublicensing/dual-licensing rights) so the project can remain sustainably maintained.
- **How to sign:** When you open your first PR, our automated CLA check will post a comment. Reply with:
  ```text
  I have read the CLA Document and I hereby sign the CLA
  ```
  Your signature is recorded once in [`.github/cla-signatures.json`](./.github/cla-signatures.json), and all future PRs pass automatically.

## Adding Your University

1. Fork this repository and edit [`data-catalog/universities.json`](./data-catalog/universities.json).
2. Append an entry following this schema:
   ```json
   {
     "slug": "nit-calicut",
     "name": "National Institute of Technology Calicut",
     "shortName": "NIT Calicut",
     "country": "India",
     "rankingCategory": "Community",
     "rankingPosition": 99,
     "domain": "nitc.ac.in",
     "githubOrgs": ["fosscell"]
   }
   ```
3. Verify your entry passes schema validation:
   ```bash
   pnpm validate:catalog
   ```
4. Open a pull request. Automated CI checks will validate the JSON format, unique slug, domain, and GitHub org names.

## Getting Your Campus Repo Listed
Add two GitHub Topics to your public repository:
- `mergepulse`
- `mergepulse-<your-university-slug>` (for example, `mergepulse-iit-madras` or `mergepulse-mit`)

Official curated campus orgs are auto-approved; individual student repositories enter our human moderation queue.

## Running Tests Locally
```bash
pnpm test
pnpm build
```
