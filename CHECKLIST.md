# Checklist

Stage: Foundation — decided by the failing foundation lines: `dev.formatter.configured`, `dev.precommit-hooks`, `dev.conventional-commits`, `repo.license.present`, `repo.editorconfig.present`, `repo.codeowners.present`, `repo.toolchain-pinned`, `repo.dependency-update-bot`, `repo.security-policy.present`, `repo.contributing.present`, `sec.secret-scanning.pre-commit`. `repo.branch-protection` is unchecked.
Last `/setup`: 2026-12-08, on setup/rachetari.
Last checked: 2026-12-27 (T-0162), on the tree of `overhaul` at 4d66de5. GitHub settings and open pull requests could not be read, so no line names one.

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

- [x] `a11y.ci.automated-checks` Automated accessibility checks in CI (axe) · stage: building · check: `.github/workflows/ci.yml` runs `npm run e2e`, and `e2e/check.mjs` runs axe (that step is on `overhaul`, not yet on `origin/develop`)
- [x] `a11y.contrast.enforced` Color contrast enforced in design tokens · stage: building · check: `npm test`: `src/ui/kit.test.ts` holds the text tokens of `src/ui/styles.css` to 4.5:1 (dark only)
- [ ] `a11y.keyboard.manual-pass` Keyboard-only manual pass recorded · stage: building · check: searched `*.md` and `docs/*.md` for "keyboard" (no record of a manual pass)
- [ ] `a11y.screen-reader.pass` Screen-reader pass on key flows recorded · stage: building · check: searched `*.md` and `docs/*.md` for "screen reader" (no record of a pass)
- [ ] `a11y.target.stated` Accessibility target stated (WCAG 2.2 AA) · stage: building · check: searched `PRODUCT.md`, `DESIGN.md`, `README.md` for "wcag" (not named; `PRODUCT.md` gives contrast and tap sizes only)

## cicd

- [x] `ci.workflow.present` CI workflow present · stage: foundation · check: `.github/workflows/ci.yml` (also on `origin/main` and `origin/develop`, in older versions; no run on GitHub was looked at)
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
- [x] `ci.workflow-permissions` Workflow token permissions declared · stage: hardening · check: `permissions:` in ci.yml, `contents: read` and `pull-requests: read`
- [x] CI runs `npm run build` and the lint/dead-code checks too · stage: building · check: `npm run lint` (oxlint, knip) and `npm run build` steps in ci.yml · new

## cloud

- [ ] unchecked: `cloud.backups-restore-tested` Backups configured and restore tested (Turso database: accounts, `account_state`, `program_unlock`, `workstep_state`) · stage: hardening · check: a person should look at the Turso dashboard for backups and try one restore
- [ ] `cloud.rpo-rto-documented` RPO and RTO written down · stage: building · check: searched `*.md` and `docs/*.md` for "RPO" and "RTO" (nothing outside this file)

## data

- [ ] unchecked: `data.pii-classified` PII classified: email, password hash, IP address, browser, workout history and body weight · stage: building · check: a person should confirm what counts as personal data; `src/ui/Privacy.tsx` lists what is kept, and is marked a draft
- [ ] unchecked: `data.encryption-verified` Encryption at rest and in transit verified · stage: hardening · check: a person should confirm Turso at-rest encryption and HTTPS on the deploy
- [ ] `data.retention-jobs` Retention and deletion implemented · stage: hardening · check: methods in `api/*.ts` and options in `api/_auth.ts` (nothing deletes an account or its server copy, as `src/ui/Privacy.tsx` says)

## development

- [x] `dev.typecheck.strict` TypeScript strict mode enabled · stage: foundation · check: `tsconfig.json` has `"strict": true`
- [x] `dev.env-example` .env.example present · stage: foundation · check: `git ls-files` lists `.env.example` (contents not read)
- [x] `dev.linter.configured` Linter configured · stage: foundation · check: `.oxlintrc.json`; `npm run lint` passed
- [ ] `dev.formatter.configured` Formatter configured · stage: foundation · check: `git ls-files` (no prettier or biome config)
- [ ] `dev.precommit-hooks` Pre-commit hooks installed · stage: foundation · check: `git ls-files` and `package.json` (no husky, lefthook or pre-commit config)
- [ ] `dev.conventional-commits` Conventional commits enforced · stage: foundation · check: `git ls-files` (no commitlint config, so nothing enforces them)
- [x] `dev.linter.in-ci` Linter runs in CI · stage: building · check: `npm run lint` step in ci.yml (on `overhaul`, not yet on `origin/develop`)
- [ ] unchecked: `dev.code-review-required` Code review required before merge · stage: building · check: a person should look at the repo's rulesets on GitHub
- [x] it builds · stage: foundation · check: `npm run build` passed
- [x] typecheck is strict · stage: foundation · check: `tsconfig.json` strict true (same as `dev.typecheck.strict`)

## documentation

- [x] the README says how to run it · stage: foundation · check: README.md "Run" section (`npm install`, `npm run migrate`, `npm run dev`)
- [x] `docs.onboarding-guide` Onboarding / getting-started guide present · stage: foundation · check: README.md "Run" and "Server" sections
- [ ] `docs.changelog-present` Changelog present · stage: building · check: `git ls-files` (no CHANGELOG)

## hygiene

- [x] `repo.readme.present` README present · stage: foundation · check: README.md exists
- [x] `repo.lockfile.present` Dependency lockfile committed · stage: foundation · check: `git ls-files` lists `package-lock.json`
- [x] dependencies are locked · stage: foundation · check: same as `repo.lockfile.present`
- [ ] `repo.license.present` LICENSE present · stage: foundation · check: `git ls-files` (no LICENSE at the root)
- [ ] `repo.editorconfig.present` .editorconfig present · stage: foundation · check: `git ls-files` (no .editorconfig)
- [ ] `repo.codeowners.present` CODEOWNERS present · stage: foundation · check: `git ls-files` (no CODEOWNERS)
- [ ] `repo.toolchain-pinned` Toolchain version pinned · stage: foundation · check: `git ls-files` and `package.json` (no `.nvmrc`, `.node-version` or `engines`; only CI says Node 22)
- [ ] `repo.dependency-update-bot` Dependency update bot configured · stage: foundation · check: `git ls-files` (no dependabot or renovate config)
- [ ] `repo.security-policy.present` SECURITY policy with a disclosure contact · stage: foundation · check: `git ls-files` (no SECURITY.md)
- [ ] `repo.contributing.present` CONTRIBUTING guide present · stage: foundation · check: `git ls-files` (none for this repo; the one under `skills/` is a skill's own)
- [ ] unchecked: `repo.branch-protection` main, staging, develop can't be deleted or force-pushed; main and staging take changes only by a PR with a green `ci` · stage: foundation · check: a person should run `gh api repos/arynbht/WorkStep/rulesets`
- [x] worktrees stay out of lint, format and test runs (hygiene) · stage: foundation · check: this card's worktree sits beside the repo, in `workstep.wt/`; vitest (`vite.config.ts`) and knip (`knip.json`) also name their own folders; there is no formatter

## legal

- [ ] unchecked: `legal.data.inventory` Data inventory and map maintained · stage: building · check: a person should confirm the list in `src/ui/Privacy.tsx`
- [ ] `legal.dsar.process` DSAR process documented · stage: building · check: `src/ui/Privacy.tsx` (how to ask for account data or deletion is "to confirm")
- [ ] `legal.privacy.policy` Privacy policy published · stage: hardening · check: `src/ui/Privacy.tsx`, at `#privacy` (still a draft waiting for approval)
- [ ] `legal.license-summary` Third-party license summary · stage: hardening · check: `git ls-files` (no summary file)

## observability

- n/a: the repo has no alerting, SLOs or on-call, only the app and a few serverless functions in `api/`. `vercel.json` is there, but whether a deploy is live was not checked. Revisit once people use it.

## performance

- [x] `perf.bundle-size-budget` Bundle size budget enforced · stage: building · check: `e2e/areas/size.mjs`, in `npm run e2e`: under 410, 425, 505 and 535 kB of script before four first screens (407.0, 422.0, 503.6, 533.8)

## product

- [x] `product.discovery.brief` Discovery brief · stage: building · check: PRODUCT.md exists (written from a spec, not an interview)
- [ ] `product.scope.out-of-scope` Out-of-scope list recorded · stage: building · check: searched PRODUCT.md and README.md for "out of scope" and "non-goal" (nothing)

## quality

- [x] `quality.typecheck.clean` Typecheck passes · stage: building · check: `npm run typecheck` passed
- [x] `quality.tests.pass` Tests pass · stage: building · check: `npm test`: 37 files, 479 tests passed
- [x] `quality.lint.clean` Lint passes · stage: building · check: `npm run lint` passed
- [x] lint fails on unused code · stage: foundation · check: `no-unused-vars` is `error` in `.oxlintrc.json`, and `npm run lint` runs knip
- [x] complexity and file-length limits are set · stage: foundation · check: `.oxlintrc.json`: `max-lines` 500 (error), `complexity` 30 (warning only, hidden by `--quiet`)
- [x] a dead-code check runs · stage: building · check: knip in `npm run lint`, which ci.yml runs
- [ ] `/done` runs the comment report · stage: building · check: `git ls-files .claude` (no `done` skill is tracked)
- [ ] unchecked: `quality.required-checks.named` Merges require passing status checks · stage: building · check: a person should look at the repo's rulesets on GitHub
- [ ] `npm run e2e` passes · stage: building · check: `npm run e2e` (not reliable: `shell: Back from Settings returns to the same place` and `shell: no errors in the browser` fail in some full runs, and `shell` passed when run alone) · new

## security

- [x] no secrets in the repo · stage: foundation · check: the only env file in `git ls-files` is `.env.example`; `.gitignore` covers `.env` and `*.local` (no scanner run locally)
- [x] `sec.secret-scanning.ci` Secret scanning runs in CI · stage: hardening · check: gitleaks step in ci.yml
- [ ] `sec.secret-scanning.pre-commit` Secret scanning runs before commit · stage: foundation · check: `git ls-files` (no pre-commit hook)
- [x] `sec.dependency-scan.ci` Dependency vulnerability scan in CI · stage: hardening · check: `npm audit --omit=dev --audit-level=high` step in ci.yml (runtime packages only; not run here)
- [ ] `sec.threat-model` Threat model documented · stage: hardening · check: searched `*.md` and `docs/*.md` for "threat model" (none written)
- [ ] unchecked: `sec.vulnerability-alerts` Dependency vulnerability alerts enabled · stage: hardening · check: a person should run `gh api repos/arynbht/WorkStep/vulnerability-alerts`
- [ ] unchecked: `sec.push-protection` Secret scanning push protection enabled · stage: hardening · check: a person should run `gh api repos/arynbht/WorkStep` and read `security_and_analysis`

## testing

- [x] tests exist and pass · stage: foundation · check: `npm test`: 479 passed
- [x] `test.runner.configured` Test runner configured · stage: building · check: `test` block in vite.config.ts, vitest in devDependencies
- [x] `test.e2e.present` End-to-end tests present · stage: building · check: `e2e/check.mjs` and `e2e/areas/`
- [x] `test.runner.in-ci` Tests run in CI · stage: building · check: `npm run test` step in ci.yml
- [ ] `test.coverage-config` Test coverage configured · stage: building · check: `vite.config.ts` (no coverage setting)

## ux

- [x] `ux.design-system.adopted` Design tokens adopted · stage: building · check: custom properties on `:root` in `src/ui/styles.css`, matched to DESIGN.md by `src/ui/kit.test.ts`
- [x] `ux.responsive.breakpoints` Responsive breakpoints defined · stage: building · check: `@media (max-width: 380px)` and others in `src/ui/*.css` (phones only)
- [x] `ux.states.designed` Empty, loading, error, and offline states designed · stage: building · check: `State` in `src/ui/kit.tsx` and `src/ui/OfflineBadge.tsx`; the `shell`, `welcome` and `progress` areas of `npm run e2e` passed
- [ ] `ux.feedback.channel` User feedback channel exists · stage: live · check: searched `src/ui` for "feedback", "mailto", "contact" (only the how-did-it-feel choice after a workout)
