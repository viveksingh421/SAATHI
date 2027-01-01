import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

/** Typography scale. fontFamily values are the names registered via expo-font in App.tsx. */
export const typography = {
  // Main headings 26–30px
  hero: { fontFamily: 'PlusJakartaSans-ExtraBold', fontSize: 30, lineHeight: 38, letterSpacing: -0.7 },
  display: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 26, lineHeight: 33, letterSpacing: -0.5 },
  // Section headings 19–22px
  title: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 21, lineHeight: 28, letterSpacing: -0.35 },
  subtitle: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 18, lineHeight: 25, letterSpacing: -0.2 },
  // Card headings 16–19px
  heading: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 17, lineHeight: 23, letterSpacing: -0.1 },
  cardTitle: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 16, lineHeight: 22 },
  // Body 14–16px
  body: { fontFamily: 'DMSans-Regular', fontSize: 15, lineHeight: 23 },
  bodyMedium: { fontFamily: 'DMSans-Medium', fontSize: 15, lineHeight: 23 },
  bodyBold: { fontFamily: 'DMSans-SemiBold', fontSize: 15, lineHeight: 23 },
  // Secondary descriptions 12–14px
  small: { fontFamily: 'DMSans-Regular', fontSize: 13.5, lineHeight: 20 },
  smallMedium: { fontFamily: 'DMSans-Medium', fontSize: 13.5, lineHeight: 20 },
  smallBold: { fontFamily: 'DMSans-SemiBold', fontSize: 13.5, lineHeight: 20 },
  // Small labels 11–12px
  caption: { fontFamily: 'DMSans-Medium', fontSize: 12, lineHeight: 17, letterSpacing: 0.1 },
  overline: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 11, lineHeight: 15, letterSpacing: 1.2 },
  button: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 15, lineHeight: 20 },
  buttonSmall: { fontFamily: 'PlusJakartaSans-Medium', fontSize: 13, lineHeight: 18 },
  number: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  numberSmall: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
} as const;

export type Typography = typeof typography;

/** Raw font asset handles (asset IDs) loaded by expo-font in App.tsx. */
export const fontAssets = {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
};
