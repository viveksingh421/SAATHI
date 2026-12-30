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
  hero: { fontFamily: 'PlusJakartaSans-ExtraBold', fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  display: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 28, lineHeight: 35, letterSpacing: -0.6 },
  title: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 22, lineHeight: 29, letterSpacing: -0.4 },
  subtitle: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 18, lineHeight: 25, letterSpacing: -0.2 },
  heading: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 16, lineHeight: 22 },
  body: { fontFamily: 'DMSans-Regular', fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: 'DMSans-Medium', fontSize: 15, lineHeight: 22 },
  bodyBold: { fontFamily: 'DMSans-SemiBold', fontSize: 15, lineHeight: 22 },
  small: { fontFamily: 'DMSans-Regular', fontSize: 13, lineHeight: 19 },
  smallMedium: { fontFamily: 'DMSans-Medium', fontSize: 13, lineHeight: 19 },
  smallBold: { fontFamily: 'DMSans-SemiBold', fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: 'DMSans-Medium', fontSize: 11.5, lineHeight: 16, letterSpacing: 0.1 },
  overline: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 10.5, lineHeight: 15, letterSpacing: 1.1 },
  button: { fontFamily: 'PlusJakartaSans-SemiBold', fontSize: 15, lineHeight: 20 },
  buttonSmall: { fontFamily: 'PlusJakartaSans-Medium', fontSize: 13, lineHeight: 18 },
  number: { fontFamily: 'PlusJakartaSans-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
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
