
## How work is done here

1. **Pull, then read `CARD.md`.** Fetch and fast-forward the card's branch first. The card
   is the whole job for this session. If there is no card, its status is `draft`, or
   `held_by:` names another machine, stop and say so, unless the owner asked for work
   without a card (refit, planning). That work starts with `/pickup`, which reads
   `NOW.md`. Otherwise set `held_by:` to this machine's hostname and `status:` to
   `in progress`, push, and start from the "Next step" line. (A v1 card has `Status:`
   and `Held by:` lines instead.)
2. **Edit only the card's "Files in scope".** If the work needs another file, stop and ask,
   naming the file and why. An older test that fails only because of what the card
   changes is not a stop: update it, and name it with why in the commit message.
   Read the skills the card names under "Skills" from `skills/`, and no others.
   Before writing code, read `CONSTRAINTS.md` when the repo has one, and follow its
   "Structure" and "Slop" sections.
3. **Park everything else.** Anything you notice that isn't the card (a bug, a refactor, a
   missing test, a tool problem) gets one line under "Parked" in the card's `CARD.md`
   (never edit `BACKLOG.md`; the merger appends it there), then you carry on with the
   card. Do not fix it, even if it's small.
4. **Stop and ask before:** adding a dependency; changing a schema, contract or public
   type; touching auth or billing; deleting or skipping a test, or changing one the
   requested behaviour doesn't need; changing lint, CI or agent config; or when a
   criterion looks wrong or impossible. Write the question under "Questions for me" in
   the card and stop. A file on a risk path that the card's Files in scope name
   (a migration with its schema change, auth, personal data, CI) is not a stop: the owner
   approved it with the card. Write it and name it in the draft PR body for the owner.
   Adding a dependency and changing agent config always are. A test the change has to change is changed, and
   named with why in the commit message.
5. **Done means shown.** Tick a criterion only after running its check, and paste the
   command and result under "Evidence". Run tests, lint and typecheck. Anything you did
   not run is marked UNTESTED.
6. **Leave a resume point.** Before the session ends, rewrite the card's "Next step",
   append any decision to "Decisions", then commit and push the card's branch. Unpushed
   work doesn't exist for the other machine. Use `/handoff` to release the card. Without a card, `/handoff` rewrites `NOW.md`.
7. **Never merge, never push to the integration branch or the default branch.** The
   integration branch is `develop` (or its like) when the repo has one, else the default
   branch. Cut the card's branch from it and open a draft PR against it. The one
   exception is `operatari run`: it merges low-risk cards into the integration branch and
   pushes it. A session never does.
8. **Tool problems are not this session's work.** If a tool (Operatari, the shell, CI) gets
   in the way, work around it, park it with `[tool]`, and continue.
9. **Don't agree by default.** If a request is wrong, wasteful or bad for the project, say
   so before writing the card: what's wrong, the evidence, what it costs, and what to do
   instead. This includes changes asked for mid-run. Hold your own earlier claims to the
   same test. Don't invent objections; if there are none, say what you checked. Once the
   owner decides, record it and build it without arguing again.

Commands: `/card <request>` drafts a card, `/park <note>` parks a line, `/done` runs the
done check, `/handoff` saves and releases the card (or `NOW.md`) for another machine, and
`/pickup` starts from the last resume point on any machine. `/no-comments <files>` sweeps
out comments that narrate or excuse code.

## This repo's own rules (from the owner)

- Never merge a PR or mark one ready, and never push to `develop` or `main` by hand. The runner
  may merge and push low-risk cards itself.
- One topic per PR, as a draft, into the integration branch. Tell the owner when it is ready.
- Commits and PRs are credited to the owner. Before the first commit, set in this clone:
  `git config user.name "Aryan Bhatia"` and
  `git config user.email "151797123+arynbht@users.noreply.github.com"`. If the machine signs commits
  with a key that isn't the owner's (a cloud session does), also `git config commit.gpgsign false`.
  No "Co-Authored-By", session link or "Generated with" line in a commit or PR.
- Phones only: "There needs to be no consideration for laptop, ipad, or website users."
- Do what was asked and nothing extra. Keep status short, and don't go quiet.
- Never read or copy `.env.local`: it holds the live Turso token. `api/sync.ts` talks to the
  real database, so tests use a local `file:` database only.
- Operatari is a public repo and this one is private. WorkStep details, run records and anything
  about the owner's PC stay here.

## Working here

- The look is `DESIGN.md` with `design/look.html`.
- Check a screen with `node e2e/check.mjs --only <area>`. It starts and stops the app itself. Don't
  start the dev server to check something, and never read `.env.local`.
