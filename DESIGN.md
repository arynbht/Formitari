Status: draft, written by /setup

# Design: what the UI already does

Written from the code (`src/ui/styles.css`, `src/ui/kit.tsx`, `src/App.tsx`), not from intent.
The earlier Impeccable-written version is kept at `docs/design-impeccable.md`; `PRODUCT.md` is unchanged.

## Tokens

- Plain CSS custom properties on `:root` in `src/ui/styles.css`; a `prefers-color-scheme: dark` block overrides them. No CSS framework, no CSS-in-JS.
- Colours are `oklch()`: `--bg`, `--surface`, `--sunk`, ink, muted, line, one accent plus soft/ink variants, and `ok`, `warn`, `bad` each with a `-bg` tint.
- Spacing is a `--s1`..`--s6` scale; radii, type and motion values are also variables or fixed values in the one stylesheet.
- Font: Geist Variable, imported from `@fontsource-variable/geist` at the top of `styles.css`. Icons: `lucide-react`.

## Components

- Shared pieces live in `src/ui/kit.tsx`: `Seg` (segmented control), `Chip`, `Notice` (tone ok/warn/bad/info), `Sheet` (modal sheet), `NumField` (numeric input that commits on blur), `fmtDuration`, `minutesLabel`.
- Screens are one file each in `src/ui/`: `Today`, `Plan`, `Progress`, `Body`, `Settings`, `Session` (the in-gym workout), `Onboarding`, `ProfileFields`.
- Styling is by class name from the single stylesheet (`.btn`, `.panel`, `.set`, `.seg`, `.chip`, `.notice`, `.tag`, `.sheet-in`, `.rest`, `.empty`, `.skeleton`, ...).

## Layout

- `App.tsx` holds a five-tab shell (Today, Plan, Progress, Body, Settings) with no router; the tab is React state. In dev only, the URL hash can pick the tab.
- Mobile first: bottom `.tabbar`. At `min-width: 900px` the layout switches to a left `.rail`. This is the only breakpoint in use.
- No profile means `Onboarding` renders instead of the shell.

## Naming and patterns

- Components are PascalCase files named for the screen; helpers are camelCase modules in `src/lib/`.
- State is a single store in `src/lib/store.ts` read through `useAppState` (`useSyncExternalStore`); screens do not own persistent state.
- Motion respects `prefers-reduced-motion`; icons are decorative (`aria-hidden`) next to a text label.
- Accessibility is checked by `axe-core` inside the e2e script (`e2e/run.mjs`).
