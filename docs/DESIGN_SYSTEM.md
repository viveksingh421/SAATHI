# Scheme Saathi — Design System

**Concept: Modern Bharat × premium technology.** Indian heritage restraint (ivory paper, jali
lattice, India Gate silhouette, gold rule) combined with fintech clarity (emerald data surfaces,
crisp figures, honest status chips) and AI-assistant warmth. The app is **predominantly light**;
dark surfaces appear only inside small accent cards and hero scrims, never as a page background.

All tokens live in `src/theme/` — `colors.ts`, `typography.ts`, `spacing.ts`, `radii.ts`,
`shadows.ts`. Never hard-code a hex value in a screen.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| `primary` | `#08785B` | Primary actions, progress, positive state |
| `secondaryGreen` | `#159B72` | Gradient partner, secondary emphasis |
| `primaryDeep` | `#04402F` | Headings on ivory/gold surfaces |
| `primarySoft` | `#EAF5EF` | Selected tab pill, icon tiles |
| `primaryBorder` | `#C4E3D5` | Soft outlines on mint surfaces |
| `accent` | `#C6A24A` | Premium accents, gold rules, unread markers |
| `accentBright` | `#E0BE6C` | Gold on dark surfaces only |
| `accentDark` | `#8A6A16` | Gold **text** on light surfaces (contrast-safe) |
| `background` | `#FAF9F4` | Warm ivory page background |
| `surface` | `#FFFFFF` | Cards and sheets |
| `text` | `#172B3A` | Deep-navy body and titles |
| `textSecondary` | `#5E6E77` | Body copy on cards |
| `textMuted` | `#77838A` | Captions, meta, inactive tab icons |
| `saffron` | `#E9A64B` | Selected highlights, "current" timeline stage |
| `border` | `#E8EAE6` | Hairlines |

Gradients (`gradients` in `colors.ts`): `brand` (primary CTA), `gold` (premium CTA),
`goldenHour` (heritage sky), `emeraldDusk` (fintech summary tiles, scheme hero), `mint` (quiet cards).

Rules of thumb: green means *progress or positive*; gold means *premium or attention*; saffron
means *selected*. Never use gold text below `accentDark` on a light surface.

## Type scale

Plus Jakarta Sans for titles (500/600/700/800), DM Sans for body and numerals (400–700). Fonts are
loaded once in `App.tsx`.

| Role | Size / line height |
| --- | --- |
| Hero / display | 30 / 38 |
| Page title | 26 / 33 |
| Section heading | 20 / 26 |
| Card title | 16 / 22 |
| Body | 15 / 22 |
| Small body | 14 / 20 |
| Caption / meta | 12.5 / 17 |
| Overline label | 11 / 15, +1.2 tracking, uppercase |
| Statistic | 28 / 34 (`number`), 19 / 24 (`numberSmall`) |

Long values (rupee amounts, department names, references) always get their own line or
`numberOfLines` + `adjustsFontSizeToFit` — never a squeezed column that breaks words vertically.

## Components

| Component | Purpose |
| --- | --- |
| `ui/Screen` | Safe-area shell, keyboard-aware; scroll mode adds the top inset |
| `ui/Card` | White hairline surface, soft shadow, press feedback (opacity + 0.995 scale) |
| `ui/Button` / `TextButton` | Gradient primary/gold, outlined secondary, mint ghost, danger |
| `ui/SectionHeader` | Title + hint + trailing "See all" action |
| `ui/StatTile` | Gradient statistic tile (`emerald`/`gold`/`mint`/`plain`), value on its own line |
| `ui/Timeline` | Vertical stage rail with done / current / pending / blocked dots |
| `ui/ExpandablePanel` | Animated collapsible section with chevron rotation |
| `ui/Skeleton`, `SkeletonCard` | Loading shimmer used instead of blank space |
| `ui/Badge`, `ui/FilterChip`, `ui/ProgressIndicator`, `ui/CircleProgress` | Status, filters, progress |
| `visuals/HeritageScene` | One of eight hand-authored heritage scenes (see below) |

### Heritage scenes (`visuals/HeritageScene.tsx` + `visuals/heritageArt.ts`)

Eight vector scenes authored from the reference sheet — warm ivory paper, a single monument
silhouette, one watermark motif and the tricolour ribbon along the bottom edge. No stock or
AI-generated photography is bundled; the geometry is plain data (`heritageArt.ts`) so the same
numbers drive both the app and the offline preview script.

| Variant | Artwork | Used on |
| --- | --- | --- |
| `gate` | India Gate at golden hour, Ashoka Chakra watermark, corner + bottom ribbon | Splash |
| `gateMist` | Ghosted India Gate, mandala corner, birds | Welcome |
| `chakra` | Large Ashoka Chakra over the secretariat skyline | Login / register / reset headers |
| `parliament` | North Block with the national flag, canopy top-right | Home greeting |
| `sansad` | Circular Sansad Bhavan with flag and mandala | Profile identity |
| `redFort` | Lal Qila frontage with domes and flag | Discover header |
| `scholarship` | Graduation cap over books with mint waves | Discover header while “Scholarships only” is on |
| `vault` | Phone with ID card and verification shield | Document vault empty state |

Rules: one scene per screen at the top (or in an empty state), always followed by plain ivory
content; `scrim` adds a light ivory veil where UI sits on the art; scenes are decorative only
(`accessibilityRole="image"` with a description) and are never placed behind cards or lists.

To review the artwork without building the app:

```bash
npx tsc src/components/visuals/heritageArt.ts --ignoreConfig \
  --outDir /tmp/heritage --target es2020 --module commonjs --skipLibCheck
node scripts/preview-heritage.cjs /tmp/heritage/heritageArt.js
# → /tmp/heritage-preview/heritage-<variant>.svg + heritage-sheet.svg
```

## Motion

RN `Animated` only (no Reanimated in this project): splash entrance and dot breathing, tab pill
spring, expandable panel fade/slide, typing dots, press scale on cards and buttons, skeleton pulse.
All loops stop on unmount and every animation uses `useNativeDriver`.

## Honesty rules

Every simulated surface keeps its label: `SIMULATED`, `DEMO`, `INDICATIVE`, `UNVERIFIED DEMO`.
Eligibility, deadlines and payment history never claim government verification. Payment statuses are
derived from the local demo ledger — hash-verified chain events show as *Successful*, self-reported
entries as *Pending*, and no failed credits exist in the demo.

## Accessibility & responsiveness

- Every icon-only control has an `accessibilityLabel`; selected tabs expose `accessibilityState`.
- Text styles use `numberOfLines` + flexible wrappers (`flex: 1`, `minWidth: 0`) to survive 320 pt
  widths and long Devanagari strings.
- Screen content clears the tab bar (`paddingBottom: spacing.xxxxl`) and all scroll areas use the
  safe-area top inset.
- Minimum touch target 44 × 44.

## Responsive layout (phone · tablet · desktop/web)

Breakpoints live in `src/theme/responsive.ts` and are read at runtime through
`useResponsive()` (`src/hooks/useResponsive.ts`). Nothing measures the window inside a screen.

| Class | Width | Behaviour |
|-------|-------|-----------|
| mobile | `< 640` | Full-width single column, bottom tab bar |
| tablet | `640 – 1023` | Centred column, 2-up card grids, 2-panel dashboards |
| desktop | `1024 – 1439` | Centred 1120 px column, 3-up cards, floating pill tab bar |
| wide | `≥ 1440` | Same as desktop; content stays capped at 1120 px |

**Shell.** `Screen` centres its children in a max-width column (`maxWidth` prop overrides the
1120 px default) and moves the vertical `gap` from `contentContainerStyle` onto that column. Forms
and reading screens pass a narrower cap (720–900 px); dashboards keep 1120 px. On non-mobile widths
the shell adds `paddingBottom: 132` so content clears the floating tab bar.

**Grids.** `Columns` (`src/components/ui/Columns.tsx`) is a wrapping flex group — 2 columns use a
`48.5%` basis, 3 columns `31.5%`, each child wrapped in a `minWidth: 0` cell so long labels and
rupee amounts cannot force a horizontal overflow. Use `cardColumns` (1 / 2 / 3) for card lists and
`panelColumns` (1 / 2) for side-by-side dashboard panels.

**Art.** `HeritageScene` takes `aspect` / `maxHeight` / `minHeight`; it measures its own width and
derives the height, so a hero stays a hero instead of collapsing into a letterbox sliver when the
column gets wide.

**Navigation.** `MainTabs` renders the phone bar under 640 px and a centred floating pill
(`min(720, width - 64)`, 18 px from the bottom) above it.

Verify by resizing the browser: the app should read as a desktop product at 1280 px, not a
stretched phone UI, and stay perfectly usable at 360 px.
