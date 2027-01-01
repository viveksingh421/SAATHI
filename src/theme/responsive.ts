/**
 * Responsive layout tokens.
 *
 * The app is phone-first (Expo), but the same code renders in a browser and on tablets, so
 * screens need real wide-viewport behaviour: a centred content column, multi-column card
 * grids, a floating tab bar instead of an edge-to-edge bar, and hero artwork that is not
 * stretched into a sliver.
 *
 * Breakpoints follow the usual device classes:
 *   mobile   < 640   — single column, bottom tab bar
 *   tablet   640–1023 — single wide column, two-column cards
 *   desktop  ≥ 1024  — centred 1120 px column, two-column dashboards, floating tab pill
 */

export const breakpoints = {
  tablet: 640,
  desktop: 1024,
  wide: 1440,
} as const;

export type Viewport = 'mobile' | 'tablet' | 'desktop';

export const layout = {
  /** Widest the app content ever gets on large screens. */
  contentMaxWidth: 1120,
  /** Long-form conversation / reading columns. */
  readingMaxWidth: 780,
  /** Auth forms and single-card flows. */
  formMaxWidth: 460,
  /** Marketing / welcome column. */
  marketingMaxWidth: 560,
  /** Horizontal page gutter per class. */
  gutter: {
    mobile: 20,
    tablet: 28,
    desktop: 32,
  },
  /** Hero artwork caps, so a 360 × 220 scene never becomes a letterbox sliver. */
  hero: {
    mobileMaxHeight: 340,
    desktopMaxHeight: 240,
  },
} as const;

export function viewportFor(width: number): Viewport {
  if (width >= breakpoints.desktop) return 'desktop';
  if (width >= breakpoints.tablet) return 'tablet';
  return 'mobile';
}

/** Number of cards per row for a list/grid at this viewport. */
export function gridColumnsFor(viewport: Viewport, columns = { mobile: 1, tablet: 2, desktop: 3 }): number {
  return columns[viewport];
}

/** True when a side-by-side dashboard layout makes sense. */
export function isWide(viewport: Viewport): boolean {
  return viewport === 'desktop';
}
