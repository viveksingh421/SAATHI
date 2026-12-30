import type { Theme } from '@react-navigation/native';
import { colors } from '../theme/colors';

/** React Navigation theme aligned with the Scheme Saathi design system. */
export const navigationTheme: Theme = {
  colors: {
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.accent,
  },
  fonts: {
    regular: { fontFamily: 'DMSans-Regular', fontWeight: '400' },
    medium: { fontFamily: 'DMSans-Medium', fontWeight: '500' },
    bold: { fontFamily: 'DMSans-SemiBold', fontWeight: '600' },
    heavy: { fontFamily: 'PlusJakartaSans-ExtraBold', fontWeight: '800' },
  },
  dark: false,
};
