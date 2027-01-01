/**
 * Scheme Saathi — "Modern Bharat × Premium Technology" palette.
 *
 * Source of truth for every screen. Values follow the brand spec
 * (Emerald #08785B · Royal Green #159B72 · Royal Gold #C6A24A · Warm Ivory #FAF9F4 ·
 *  Mint #EAF5EF · Deep Navy #172B3A · Soft Saffron #E9A64B · Border #E8EAE6).
 *
 * Two deliberate accessibility adjustments to the raw spec (documented in docs/DESIGN_SYSTEM.md):
 *  - `textSecondary` is a touch deeper than the specified #77838A so 13px body copy clears 4.5:1
 *    on ivory; #77838A is kept as `textMuted` for captions, icons and placeholders.
 *  - `accentDark` is provided for gold text on light surfaces (raw gold fails contrast for text).
 */
export const colors = {
  // Brand core
  primary: '#08785B', // Primary Emerald Green
  primaryDark: '#05604A',
  primaryDeep: '#04402F',
  primarySoft: '#EAF5EF', // Soft Mint
  primaryBorder: '#C4E3D5',

  secondary: '#172B3A', // Deep Navy text / dark surfaces
  secondaryLight: '#22414F',
  secondarySoft: '#EDF2F4',

  secondaryGreen: '#159B72', // Secondary Royal Green (accent fills)
  secondaryGreenSoft: '#E3F4EC',

  accent: '#C6A24A', // Premium Royal Gold
  accentBright: '#E0BE6C',
  accentDark: '#8A6A16', // accessible gold for text on light surfaces
  accentSoft: '#FBF4E2',
  accentBorder: '#EBDCB4',

  background: '#FAF9F4', // Warm Ivory
  surface: '#FFFFFF',
  surfaceAlt: '#F4F2EA',
  border: '#E8EAE6', // Light border
  borderStrong: '#D8DCD5',

  // Supporting
  saffron: '#E9A64B', // Soft Saffron
  saffronDark: '#B5721F',
  saffronSoft: '#FDF1DE',
  lightGreen: '#DDF0E6',
  mint: '#C7E9D8',

  // Text
  text: '#172B3A', // Deep Navy
  textSecondary: '#5E6E77', // deepened spec grey for body contrast
  textMuted: '#77838A', // spec secondary grey: captions, hints, icons
  textOnDark: '#F8FAF9',
  textOnDarkMuted: '#BFD3CB',

  // Semantic
  success: '#12855F',
  successSoft: '#E3F5EC',
  warning: '#B07218',
  warningSoft: '#FDF2DF',
  danger: '#C0402F',
  dangerSoft: '#FBEBE7',
  info: '#26638C',
  infoSoft: '#E8F1F7',

  // Overlays
  overlay: 'rgba(9, 26, 32, 0.56)',
  shimmer: 'rgba(255, 255, 255, 0.16)',
  transparent: 'transparent',
} as const;

export type Colors = typeof colors;

/** Gradients used by buttons, hero scrims and premium cards. */
export const gradients = {
  /** Primary call-to-action: emerald → royal green. */
  brand: ['#08785B', '#159B72'] as const,
  /** Gold accent for premium/status chips and dividers. */
  gold: ['#C6A24A', '#E0BE6C'] as const,
  /** Golden-hour wash used behind heritage artwork and section headers. */
  goldenHour: ['#FDF4E3', '#F7DFB4', '#E9C071'] as const,
  /** Deep emerald dusk for the payment/fintech surfaces. */
  emeraldDusk: ['#0B3B2E', '#08785B'] as const,
  /** Soft mint wash for quiet cards. */
  mint: ['#F7FCF9', '#EAF5EF'] as const,
};
