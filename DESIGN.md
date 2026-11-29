---

version: alpha
name: Maria Adriana
description: Editorial personal portfolio. Warm paper in light, ink in dark, one brand orange, ruled like a print layout.
---

# DESIGN.md

Implementation lives in `@src/styles/globals.css`. Tokens below are the normative values. If they drift from CSS, fix the CSS and this file together.

## Overview

A personal site that should feel typeset, not generated. Quiet chrome. Loud display type. One accent. The page is a single ruled frame, like a sheet of paper with crop marks, not a dashboard.

Audience is hiring managers, peers, and agents reading the site as markdown. The UI should feel warm, precise, and a little analog. It should not feel playful, neon, or SaaS.

When a rule is missing, prefer less: fewer colors, fewer radii, less motion.

## Colors

The palette is cream paper, warm ink, and a single orange. Orange is the only interaction color. Do not add a second accent on marketing surfaces. Syntax highlighting in code blocks may use extra hues.

- **Primary (#F15A24):** Brand orange. Rules, CTAs, focus, progress, crosshairs.
- **On-primary (#FFFCF0):** Cream on orange.
- **Neutral paper / ink:** Surfaces and text swap in dark mode. Never pure white or pure black.

```yaml
colors:
  primary: "#F15A24"
  on-primary: "#FFFCF0"
  brand-light: "#F18B3E"
  brand-muted: "#F3C6A7"
  error:
    light: "#AE2A29"
    dark: "#D05648"
  light:
    surface: "#FFFCF0"
    surface-muted: "#F1EFE4"
    surface-accent: "#EBE6D6"
    surface-secondary: "#D9D4C4"
    on-surface: "#100F0F"
    on-surface-muted: "#B8B6AD"
    on-surface-secondary: "#6E6B64"
    border: "#D9D4C4"
  dark:
    surface: "#100F0F"
    surface-muted: "#1D1B1A"
    surface-accent: "#272422"
    surface-secondary: "#353230"
    on-surface: "#CDC9B8"
    on-surface-muted: "#55534F"
    on-surface-secondary: "#88847A"
    border: "#353230"
```

Use Tailwind semantic classes (`bg-background`, `text-foreground`, `border-border`, `bg-brand`) rather than raw hex in components.

## Typography

Two families only. Clash Display for narrative and headlines. JetBrains Mono for chips, eyebrows, counts, forms, and code. Body type is small on purpose: `body-md` is 14px, not 16px.

- **Display / headlines:** Clash Display. Tight leading on hero type.
- **Body:** Clash Display at 14px / 1.6. Do not let prose span the full frame width.
- **Labels:** JetBrains Mono, often uppercase tracking. Metadata, not paragraphs.

```yaml
typography:
  display-hero:
    fontFamily: ClashDisplay
    fontSize: 3.125rem
    fontWeight: 700
    lineHeight: 1
  headline-lg:
    fontFamily: ClashDisplay
    fontSize: 2rem
    fontWeight: 600
    lineHeight: 1.25
  headline-md:
    fontFamily: ClashDisplay
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.25
  body-lg:
    fontFamily: ClashDisplay
    fontSize: 1.125rem
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: ClashDisplay
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: ClashDisplay
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.6
  label-md:
    fontFamily: "JetBrains Mono"
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.05em
  label-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 0.625rem
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.05em
```

## Layout

The page is one centred box, 84rem wide. Vertical rules run the full document. Gutter sits _outside_ the box. Padding sits _inside_ a band. New sections must keep those vertical rules as a single line.

Use `@src/components/ui/frame.tsx` (`FrameBand`, `FrameRule`). Empty vertical rhythm is a hatched `FrameRule`, not a random margin on the next block. Main content starts below `--nav-h`.

Reading measure: keep prose on `--measure-sm` / `--measure-md` / `--measure-lg`. Do not let body copy span 84rem.

```yaml
spacing:
  base: 16px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
  band-y-sm: 64px
  band-y-md: 80px
  band-y-lg: 96px
  frame-max: 84rem
  nav-h: 52px
  measure-sm: 22.5rem
  measure-md: 28rem
  measure-lg: 40rem
  gutter-sm: 16px
  gutter-md: 32px
  gutter-lg: 48px
  pad-sm: 24px
  pad-md: 32px
  pad-lg: 48px
```

## Elevation & Depth

Mostly flat. Hierarchy comes from the ruled frame, tonal layers (`surface` vs `surface-muted`), and 1px borders. Cards may use a soft drop shadow. Do not stack heavy shadows or glassmorphism on marketing bands.

Hero depth is ink/light (multiply in light, glow in dark), not a drop shadow.

## Shapes

Modest rounding. Buttons and chrome use 8px. Inputs use 12px. Chips and round CTAs are pills. The frame itself is sharp: 0 radius on the page rules and crosshairs.

```yaml
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  input: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion is opacity and transform. Small state changes are faster than page chrome. Nothing decorative should loop except the loader, scroll cue, and live now-playing pulse.

Honor `prefers-reduced-motion`. Global CSS already zeros animation duration. New motion must still look correct when that query is on. Hover effects use Tailwind `hoverOnlyWhenSupported`. Prefer `transform` and `opacity`. Do not animate layout properties.

```yaml
motion:
  state-change:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.25, 1, 0.5, 1)
  surface-enter:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.25, 1, 0.5, 1)
  surface-exit:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.6, 0, 0.7, 0.2)
  nav:
    duration: 1000ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone of voice:** Direct, warm, first-person on the homepage. No startup hype, no exclamation marks, no "passionate about".
- **Capitalization:** Sentence case on buttons, nav, and form labels. Display headings may be title case where the layout already does that.
- **Terminology:** "Projects" not "Case studies" or "Portfolio items". "Journal" / blog posts, not "articles" in UI chrome if the route already says blog — match the surrounding page.
- **Button and action labels:** Verb phrases that name the outcome ("Send message", "Read more"). Not "Submit" or "Click here".
- **Empty, loading, and error states:** Use `@src/components/ui/empty-state.tsx` and `@src/components/ui/loading-state.tsx`. Errors say what failed and what to try next.
- **Locale:** UI copy exists in English and Portuguese. Keep both in sync when you change a string.

## Components

Reuse `@src/components/ui`. Do not add a primitive that already exists. Marketing surfaces should look like the frame and Clash type, not like a default shadcn dashboard.

- **Frame** → `@src/components/ui/frame.tsx` — `FrameBand`, `FrameRule`. Every new page band.
- **Section heading** → `@src/components/ui/section-heading.tsx` — numbered eyebrow + Clash title + optional count.
- **Buttons** → `@src/components/ui/button.tsx` — shadcn variants for chrome. `@src/components/ui/rounded-cta.tsx` for circular brand CTAs.
- **Chips** → `@src/components/ui/chip.tsx` — mono, pill, 10px. Interactive chips only change border/background.
- **Inputs** → `@src/components/ui/input.tsx`, `@src/components/ui/textarea.tsx`, `@src/components/ui/label.tsx` — mono, 12px radius, orange focus ring.
- **Media** → `@src/components/ui/image-frame.tsx`, `@src/components/ui/image-card.tsx`, `@src/components/ui/lightbox.tsx`.

```yaml
components:
  button-primary:
    backgroundColor: "{colors.light.on-surface}"
    textColor: "{colors.light.surface}"
    rounded: "{rounded.lg}"
    height: 40px
  button-primary-dark:
    backgroundColor: "{colors.dark.on-surface}"
    textColor: "{colors.dark.surface}"
    rounded: "{rounded.lg}"
    height: 40px
  chip:
    backgroundColor: transparent
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.full}"
    padding: 9px
  input:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.input}"
    padding: 15px
  rounded-cta:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.full}"
```

## Do's and Don'ts

- Do keep orange for one primary action and structural marks (rules, crosshairs, progress)
- Don't introduce a second accent color on marketing UI
- Do wrap new sections in `FrameBand` so vertical rules stay continuous
- Don't full-bleed a child that breaks `border-x` alignment
- Do use Clash for narrative and JetBrains Mono for metadata
- Don't add a third font family
- Do honor `prefers-reduced-motion` on every new animation
- Don't hard-code `#F15A24` when `bg-brand` / `text-brand` / `var(--color-orange-primary)` exists
- Do keep body copy on a reading measure inside the wide frame
- Don't let paragraphs span the full 84rem
