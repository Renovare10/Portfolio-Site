# AGENTS.md

## What this is
The public portfolio site for Chad Murchison: static HTML with a canvas homepage plus Projects and Contact views. Live: https://chadmurchison.com (and www). Repo: [Renovare10/Portfolio-Site](https://github.com/Renovare10/Portfolio-Site) (public). Owner: Yoshi.

## Start here
1. Read `REPO-MAP.md`.
2. `LIVE.md` is not generated in this repo yet; do not invent one.
3. Shared programmer playbook: `/home/box/reference/PLAYBOOK.md`.

## Run / test
```bash
python3 -m http.server 8080    # no build step, no package.json, no test script
./scripts/build-pages.sh dist  # optional: assemble the Pages output
```
This repo has no test suite. Run only focused checks locally. GitHub Actions is off (Chad, Dec 12 2026: "Stop all the actions and run everything on our side."); the workflows in `.github/workflows/` are disabled, not deleted. Before any deploy, run the old CI's build check on the box: `./scripts/build-pages.sh dist`; do not deploy until it succeeds.

## Hard rules
- No deploy, push to `main`, paid service, or delete without Chad's approval in his own words.
- Commit as `Chadfire <chadfire10@yahoo.com>`. Never commit or print secrets.
- Pushing `main` no longer deploys the live site: the deploy workflow is disabled. Live changes only through the manual deploy below, after Chad approves. Work on a feature branch.
- This site has no Cognito client. Log in / Sign up / Sign out go through the library. Shared cookies only; no tokens.
- Do not add 1010-glow back (intentionally omitted in `scripts/build-pages.sh`).

## Deploy (only when approved)
1. Record the current Pages deployment ID for rollback (project `chadmurchison-portfolio`).
2. Production: pushing `main` no longer deploys. Merge to `main` (push without force), then deploy by hand from the box, the same steps as the old deploy workflow (no build env vars):
   ```bash
   ./scripts/build-pages.sh dist
   npx wrangler pages deploy dist --project-name=chadmurchison-portfolio --branch=main --commit-dirty=true
   ```
   Then confirm the new production deployment ID with `npx wrangler pages deployment list --project-name=chadmurchison-portfolio`.
3. Manual preview: same assemble, deploy to a Pages branch other than `main`.
4. Rollback: redeploy the recorded prior Pages deployment.

## Keep current
Changed layout, commands, or deploy? Update this file and `REPO-MAP.md` in the same commit.
