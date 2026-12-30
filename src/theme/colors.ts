/**
 * Scheme Saathi brand palette.
 * Designed for accessible contrast on Warm Ivory and white surfaces.
 */
export const colors = {
  // Brand core
  primary: '#0B6B4F', // Deep Emerald Green
  primaryDark: '#074C38',
  primaryDeep: '#053628',
  primarySoft: '#E6F4EE',
  primaryBorder: '#BFE3D2',

  secondary: '#10243E', // Midnight Navy
  secondaryLight: '#1C3657',
  secondarySoft: '#ECF1F7',

  accent: '#C9942A', // Royal Gold
  accentBright: '#E4B64E',
  accentDark: '#8C6310', // Accessible gold for text on light surfaces
  accentSoft: '#FBF3DF',
  accentBorder: '#EED9A6',

  background: '#FAF8F3', // Warm Ivory
  surface: '#FFFFFF',
  surfaceAlt: '#F4F1E9',
  border: '#E7E2D6',
  borderStrong: '#D6CFC0',

  // Supporting
  saffron: '#E58033',
  saffronDark: '#B45A16',
  saffronSoft: '#FDF0E4',
  lightGreen: '#D9F0E2',
  mint: '#B9E4CD',

  // Text
  text: '#12263F',
  textSecondary: '#53647A',
  textMuted: '#8391A2',
  textOnDark: '#F8FAF9',
  textOnDarkMuted: '#B9CAD7',

  // Semantic
  success: '#168A5B',
  successSoft: '#E2F5EB',
  warning: '#B96D12',
  warningSoft: '#FDF1DF',
  danger: '#C44343',
  dangerSoft: '#FCEAEA',
  info: '#276BA4',
  infoSoft: '#E7F1FA',

  // Overlays
  overlay: 'rgba(8, 22, 38, 0.56)',
  shimmer: 'rgba(255, 255, 255, 0.14)',
  transparent: 'transparent',
} as const;

export type Colors = typeof colors;
