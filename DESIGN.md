---
name: WorkStep
description: A calm, high-contrast strength tracker that decides today's workout and gets out of the way between sets.
colors:
  bg: "oklch(96.5% 0.012 85)"
  surface: "oklch(99% 0.005 85)"
  sunk: "oklch(93% 0.014 82)"
  ink: "oklch(22% 0.02 60)"
  muted: "oklch(46% 0.02 70)"
  line: "oklch(87% 0.014 80)"
  accent: "oklch(52% 0.19 35)"
  accent-ink: "oklch(99% 0.005 85)"
  accent-soft: "oklch(94% 0.04 40)"
  ok: "oklch(45% 0.12 150)"
  ok-bg: "oklch(94% 0.05 150)"
  warn: "oklch(42% 0.1 75)"
  warn-bg: "oklch(94% 0.07 85)"
  bad: "oklch(46% 0.18 25)"
  bad-bg: "oklch(94% 0.04 25)"
typography:
  title:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.8rem"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 620
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
rounded:
  xs: "6px"
  sm: "8px"
  control: "10px"
  panel: "12px"
  sheet: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 24px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 12px"
  set-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  set-input-done:
    backgroundColor: "{colors.ok-bg}"
    textColor: "{colors.ok}"
  tag:
    backgroundColor: "{colors.sunk}"
    textColor: "{colors.muted}"
    rounded: "6px"
---

# Design System: WorkStep

## Overview

WorkStep is an **Operate** surface: a task tool used one-handed in a gym, between sets, and at a desk while planning. The interface is warm, plain and fast. It trusts familiar patterns (tab bar, lists, segmented controls, a bottom sheet) and spends its personality on small, exact details: tabular numerals, a single vermilion accent, and motion that only confirms state. Light by default for bright rooms; dark follows the system setting.

## Colors

Restrained palette: a bone background, paper panels, a second neutral (`sunk`) for rails and inputs, ink text, and one accent.

- **Accent (`accent`)** is used only for the primary action, the current selection and the active tab. Never decorative, never on inactive states.
- **State colours** (`ok`, `warn`, `bad`) are tinted backgrounds with matching ink text, used for set completion, limited sessions and errors.
- **Secondary text** (`muted`) holds at least 4.5:1 on every surface in both themes.

## Typography

One family, Geist Variable, carries titles, labels, buttons and data. Fixed rem scale at roughly a 1.2 ratio (0.75, 0.875, 1, 1.2, 1.44, 1.8, 2.2). Every load, rep, clock and calorie figure uses tabular numerals. No display face, no eyebrow labels, no gradient text.

## Layout

Mobile first. A 720px content column; at 900px and wider a 220px left rail replaces the bottom tab bar. Spacing is a 4px-based scale. Grids use `minmax(0, 1fr)` columns so wide controls scroll inside themselves instead of widening the page (verified: no horizontal overflow from 320px to 1280px).

## Elevation & Depth

Flat. Panels are separated by a 1px hairline (`line`), never by a shadow. Only overlays (the bottom sheet) carry a soft, offset shadow. No nested cards and no one-sided accent borders.

## Shapes

6px tags and focus outlines, 8px segmented-control buttons, 10px controls, 12px panels, 16px sheets; pills only for small chips.

## Components

- **Buttons** are 48px high, with a primary (accent), secondary (paper) and quiet (text only) form. All press to 97% scale.
- **Set row** is the core component: set number, weight, reps, optional RIR, and a 48px check. A completed set tints its inputs green; the check pops once (180ms).
- **Segmented control** for time, gear and units; scrolls horizontally inside itself when narrow.
- **Bottom sheet** uses the native `<dialog>` (focus trap, Escape, backdrop) for exercise swaps.
- **Rest timer** is a bar fixed to the bottom of the workout, with a linear progress line and +30s.
- **Notices** are tinted blocks with a bold lead line: ok, warn, bad, info.
- **Empty states** teach what will appear and why, never "nothing here".

## Do's and Don'ts

- Do keep every control at least 44px and every text pair at 4.5:1 or better.
- Do use the custom ease-out `cubic-bezier(0.23, 1, 0.32, 1)`, under 200ms for UI and 240ms for sheets.
- Do respect `prefers-reduced-motion` and keep focus rings visible.
- Don't animate anything the user does dozens of times a session (typing a weight, switching tabs).
- Don't use a display font in labels or data, side-stripe borders, glass effects, or a hero-metric template.
- Don't introduce a second accent colour or heavy colour on inactive states.
