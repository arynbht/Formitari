# Checklist

Stage: Foundation — decided by the failing foundation lines: `dev.linter.configured`, `dev.formatter.configured`, `dev.precommit-hooks`, `repo.license.present`, `repo.editorconfig.present`, `repo.codeowners.present`, `repo.toolchain-pinned`, `repo.branch-protection`, lint fails on unused code, complexity limits, `sec.secret-scanning.pre-commit`
Last `/setup`: 2026-12-08, on setup/rachetari.

What must stay true for this repo, in fifteen sections. Every section stays, even one
that doesn't apply: it says `n/a` and why, so leaving it out is a recorded choice.
`/setup` writes the lines, runs each check and records the result. Edit, add or retag
lines as you like, and a re-run keeps your changes. A `[checklist]` line parked in
a card proposes a new line here.

Each line has a status, a stage and the check that was run. A line from the old catalog
leads with its id, so a re-run finds it instead of adding it again:

    - [x] `<id>` <what must stay true> · stage: <foundation|building|hardening|live> · check: <what was run>
    - [ ] <what must stay true> · stage: <stage> · check: <what was run> (<what it showed>)
    - [ ] unchecked: <what must stay true> · stage: <stage> · check: <what a person should look at>
    - n/a: <why nothing in this section applies to this repo>

`[x]` is passed and `[ ]` is failed. `new` at the end of a line marks one the last
`/setup` added. To drop a catalog line for good, change it to ``- n/a: `<id>` <why>``
rather than deleting it, so a re-run doesn't add it back.

## accessibility

- [ ] `a11y.ci.automated-checks` Automated accessibility checks in CI (axe) · stage: building · check: axe-core is used in e2e/run.mjs (12 hits) but ci.yml does not run e2e, so it is not in CI
- [ ] unchecked: `a11y.contrast.enforced` Color contrast enforced in design tokens · stage: building · check: a person should compare the `oklch()` tokens in `src/ui/styles.css`, light and dark
- [ ] unchecked: `a11y.keyboard.manual-pass` Keyboard-only manual pass recorded · stage: building · check: a person should tab through Today, Session and Settings
- [ ] unchecked: `a11y.screen-reader.pass` Screen-reader pass on key flows recorded · stage: building · check: a person should run a screen reader over onboarding and a workout
- [ ] `a11y.target.stated` Accessibility target stated (WCAG 2.2 AA) · stage: building · check: `grep -il wcag PRODUCT.md DESIGN.md README.md` found nothing

## cicd

- [x] `ci.workflow.present` CI workflow present · stage: foundation · check: `.github/workflows/ci.yml` written by /setup on this branch (not yet merged or run)
- [x] `ci.runs-on-pr` CI runs on pull requests · stage: foundation · check: `on: pull_request` in ci.yml
- [x] `ci.runs-on-push` CI runs on push · stage: foundation · check: `on: push` to main, staging, develop in ci.yml
- [x] `ci.actions-pinned-sha` GitHub Actions pinned by commit SHA · stage: hardening · check: every `uses:` in ci.yml carries a SHA
- [x] `ci.concurrency-pr-only` CI cancels superseded PR runs, and only those · stage: building · check: `concurrency` block in ci.yml
- [x] `ci.dependency-caching` CI caches dependencies · stage: building · check: `cache: npm` in ci.yml
- [x] `ci.docs-skip-build` Docs-only PRs skip build and test · stage: building · check: Scope step in ci.yml
- [x] `ci.job-timeouts` Every CI job has a timeout · stage: building · check: `timeout-minutes: 10` in ci.yml
- [x] `ci.pr-linux-only` Windows and macOS stay off PRs · stage: building · check: only `ubuntu-latest` in ci.yml
- [x] `ci.required-aggregator` One required `ci` check · stage: building · check: single job named `ci` (making it required is the branch-protection line)
- [x] `ci.secret-scan-on-pr` CI scans each PR's commits for secrets · stage: hardening · check: gitleaks step in ci.yml (an organisation repo needs a licence key in `GITLEAKS_LICENSE`)
- [x] `ci.workflow-permissions` Workflow token permissions declared · stage: hardening · check: `permissions: contents: read` in ci.yml
- [ ] CI runs `npm run build` and the lint/dead-code checks too · stage: building · check: ci.yml runs typecheck and test only; `npm run check` also builds (kit template stops at typecheck and test) · new

## cloud

- [ ] unchecked: `cloud.backups-restore-tested` Backups configured and restore tested (Turso database behind `api/sync.ts`) · stage: hardening · check: a person should look at the Turso dashboard for backups and try one restore
- [ ] `cloud.rpo-rto-documented` RPO and RTO written down · stage: building · check: `grep -il "rpo\|rto" *.md` found nothing

## data

- [ ] unchecked: `data.pii-classified` PII classified: workout history, body weight, weigh-ins and a sync key hash are stored in `workstep_state` · stage: building · check: a person should confirm what counts as personal data in `src/types.ts` `AppState`
- [ ] unchecked: `data.encryption-verified` Encryption at rest and in transit verified · stage: hardening · check: a person should confirm Turso at-rest encryption and HTTPS on the deploy
- [ ] unchecked: `data.retention-jobs` Retention and deletion implemented · stage: hardening · check: a person should look for a way to delete a user's row; `api/sync.ts` has GET and PUT only

## development

- [x] `dev.typecheck.strict` TypeScript strict mode enabled · stage: foundation · check: `tsconfig.json` has `"strict": true`
- [x] `dev.env-example` .env.example present · stage: foundation · check: `.env.example` exists (values blank of real secrets)
- [ ] `dev.linter.configured` Linter configured · stage: foundation · check: no eslint/biome config and no lint script in package.json
- [ ] `dev.formatter.configured` Formatter configured · stage: foundation · check: no prettier/biome config
- [ ] `dev.precommit-hooks` Pre-commit hooks installed · stage: foundation · check: no `.husky`, lefthook or pre-commit config
- [ ] `dev.conventional-commits` Conventional commits enforced · stage: foundation · check: no commitlint config; history is plain sentences
- [ ] `dev.linter.in-ci` Linter runs in CI · stage: building · check: no linter exists to run
- [ ] `dev.code-review-required` Code review required before merge · stage: building · check: not run, needs `gh api repos/arynbht/WorkStep/rulesets` after the branches script is applied (it was dry-run only)
- [x] it builds · stage: foundation · check: `npm run build` (tsc -b + vite build) exit 0, 1.4s
- [x] typecheck is strict · stage: foundation · check: `tsconfig.json` strict true (same as `dev.typecheck.strict`)

## documentation

- [x] the README says how to run it · stage: foundation · check: README.md has Run section (`npm install`, `npm run dev`; note it says port 5173)
- [x] `docs.onboarding-guide` Onboarding / getting-started guide present · stage: foundation · check: README.md Run section
- [ ] `docs.changelog-present` Changelog present · stage: building · check: no CHANGELOG file

## hygiene

- [x] `repo.readme.present` README present · stage: foundation · check: README.md exists
- [x] `repo.lockfile.present` Dependency lockfile committed · stage: foundation · check: `package-lock.json` tracked; `npm ci` installed it, 0 vulnerabilities
- [x] dependencies are locked · stage: foundation · check: same as `repo.lockfile.present`
- [ ] `repo.license.present` LICENSE present · stage: foundation · check: no LICENSE file
- [ ] `repo.editorconfig.present` .editorconfig present · stage: foundation · check: no .editorconfig
- [ ] `repo.codeowners.present` CODEOWNERS present · stage: foundation · check: no CODEOWNERS
- [ ] `repo.toolchain-pinned` Toolchain version pinned · stage: foundation · check: no `.nvmrc`, `.node-version` or `engines` in package.json (CI uses Node 22)
- [ ] `repo.dependency-update-bot` Dependency update bot configured · stage: foundation · check: no dependabot or renovate config
- [ ] `repo.security-policy.present` SECURITY policy with a disclosure contact · stage: foundation · check: no SECURITY.md
- [ ] `repo.contributing.present` CONTRIBUTING guide present · stage: foundation · check: no CONTRIBUTING.md
- [ ] unchecked: `repo.branch-protection` main, staging, develop can't be deleted or force-pushed; main and staging take changes only by a PR with a green `ci` · stage: foundation · check: gh api repos/arynbht/WorkStep/rulesets (dry run: nothing applied yet; branches script would also create develop and staging from main, which is the empty initial commit, so it was not applied)
- [x] worktrees stay out of lint, format and test runs (hygiene) · stage: foundation · check: prettier, eslint and vitest ignore `.claude/worktrees/` (script said no ignore files are used here, so nothing to add)

## legal

- [ ] unchecked: `legal.data.inventory` Data inventory and map maintained · stage: building · check: a person should list what `api/sync.ts` stores per user
- [ ] unchecked: `legal.dsar.process` DSAR process documented · stage: building · check: a person should decide how a user asks for deletion or export
- [ ] `legal.privacy.policy` Privacy policy published · stage: hardening · check: no privacy policy in the repo or app (cloud sync stores workout and body-weight data)
- [ ] `legal.license-summary` Third-party license summary · stage: hardening · check: no summary file

## observability

- n/a: a single serverless function and a client-only app; nothing is deployed from this repo with alerts, SLOs or on-call yet. Revisit when the sync API goes live.

## performance

- [ ] `perf.bundle-size-budget` Bundle size budget enforced · stage: building · check: no budget; the last build was dist js 350 kB (108 kB gzip)

## product

- [x] `product.discovery.brief` Discovery brief · stage: building · check: PRODUCT.md exists (written by the Impeccable skill; read by a person, not judged here)
- [ ] `product.scope.out-of-scope` Out-of-scope list recorded · stage: building · check: grep -inE "out of scope|non-goal" PRODUCT.md README.md found nothing

## quality

- [x] `quality.typecheck.clean` Typecheck passes · stage: building · check: `npm run typecheck` exit 0
- [x] `quality.tests.pass` Tests pass · stage: building · check: `npm test` 3 files, 42 tests passed in 2.1s
- [ ] `quality.lint.clean` Lint passes · stage: building · check: no lint script exists (missing, not guessed)
- [ ] lint fails on unused code · stage: foundation · check: no linter; `tsc` has `noUnusedLocals` and `noUnusedParameters` on, which covers locals and parameters only
- [ ] complexity and file-length limits are set · stage: foundation · check: no linter config
- [ ] a dead-code check runs · stage: building · check: no knip in package.json scripts or CI
- [ ] `/done` runs the comment report · stage: building · check: `.claude/skills/done/` was not installed: `.claude/skills/` is gitignored here (third-party design skills) and was off limits to this run
- [ ] `quality.required-checks.named` Merges require passing status checks · stage: building · check: not run; needs the rulesets applied
- [ ] unchecked: `npm run e2e` passes · stage: building · check: UNTESTED (browser suite, needs a dev server and Edge; not run) · new

## security

- [x] no secrets in the repo · stage: foundation · check: `git ls-files` has `.env.example` only, `.gitignore` covers `.env` and `*.local`; no scanner was run locally (gitleaks is in ci.yml)
- [x] `sec.secret-scanning.ci` Secret scanning runs in CI · stage: hardening · check: gitleaks step in ci.yml
- [ ] `sec.secret-scanning.pre-commit` Secret scanning runs before commit · stage: foundation · check: no pre-commit hook
- [ ] `sec.dependency-scan.ci` Dependency vulnerability scan in CI · stage: hardening · check: ci.yml has no `npm audit` step (local `npm ci` reported 0 vulnerabilities)
- [ ] unchecked: `sec.threat-model` Threat model documented · stage: hardening · check: a person should write one for the sync key and `api/sync.ts` (the key is the only credential; anyone with the key reads and overwrites the data)
- [ ] unchecked: `sec.vulnerability-alerts` Dependency vulnerability alerts enabled · stage: hardening · check: gh api repos/arynbht/WorkStep/vulnerability-alerts
- [ ] unchecked: `sec.push-protection` Secret scanning push protection enabled · stage: hardening · check: gh api repos/arynbht/WorkStep (security_and_analysis)

## testing

- [x] tests exist and pass · stage: foundation · check: `npm test` 42 passed
- [x] `test.runner.configured` Test runner configured · stage: building · check: `test` block in vite.config.ts, vitest in devDependencies
- [x] `test.e2e.present` End-to-end tests present · stage: building · check: `e2e/run.mjs` exists
- [x] `test.runner.in-ci` Tests run in CI · stage: building · check: `npm run test` step in ci.yml
- [ ] `test.coverage-config` Test coverage configured · stage: building · check: no coverage setting in vite.config.ts

## ux

- [x] `ux.design-system.adopted` Design tokens adopted · stage: building · check: CSS custom properties on `:root` in `src/ui/styles.css`
- [x] `ux.responsive.breakpoints` Responsive breakpoints defined · stage: building · check: `@media (min-width: 900px)` in `src/ui/styles.css`
- [ ] unchecked: `ux.states.designed` Empty, loading, error, and offline states designed · stage: building · check: a person should look at `.empty`, `.skeleton` and the sync error state
- [ ] unchecked: `ux.feedback.channel` User feedback channel exists · stage: live · check: a person should look for one in the app
