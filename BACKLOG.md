# Backlog

Two lists. I order "Next up". Sessions park into their card's "Parked" and never edit this file; the merger appends those lines to "Parked" here on the integration branch.

## Next up

Ordered. The top line becomes the next `CARD.md`.

1. Add a linter (eslint) with unused-code, complexity and max-lines rules at error, a lint script, and run it in CI · from CHECKLIST dev.linter.configured
2. Add a formatter and .editorconfig · from CHECKLIST dev.formatter.configured
3. Add LICENSE, CODEOWNERS (owner on api/** and .env*), SECURITY.md · from CHECKLIST hygiene
4. Pin the Node version (.nvmrc or engines) · from CHECKLIST repo.toolchain-pinned
5. Add knip and a pre-commit hook with a secret scan · from CHECKLIST quality and security
6. Add npm audit and a build step to CI · from CHECKLIST sec.dependency-scan.ci
7. Apply branch rules once develop and staging exist (run branches.mjs for real, on the owner's yes) · from CHECKLIST repo.branch-protection

## Parked

Anything noticed while working on something else. One line, no fixing.
Format: `- YYYY-MM-DD [product|tool|checklist] <what> · seen on T-NNNN · <file or command>`
A `[checklist]` line proposes a line for `CHECKLIST.md`.

- 2026-11-24 [product] Example: top bar overlaps title at 961px · seen on T-0021 · `src/components/TopBar.tsx`
- 2026-11-24 [tool] Example: shell Now view names a command that doesn't exist · seen on T-0021 · `Now.tsx:656`
