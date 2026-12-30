/** 4pt-based spacing scale for consistent rhythm across screens. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 40,
  screen: 20,
  tabBarHeight: 74,
} as const;

export type Spacing = typeof spacing;
