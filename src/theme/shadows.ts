import { Platform } from 'react-native';
import { colors } from './colors';

/** Subtle, fintech-grade elevation (Android uses elevation, iOS/web use shadow props). */
const make = (elevation: number, opacity: number, y: number, blur: number) =>
  Platform.select({
    android: { elevation },
    ios: {
      shadowColor: colors.secondary,
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur,
    },
    default: {
      shadowColor: colors.secondary,
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur,
      elevation,
    },
  });

export const shadows = {
  none: {},
  sm: make(1, 0.05, 1, 3),
  md: make(3, 0.08, 3, 10),
  lg: make(6, 0.12, 8, 20),
  floating: make(10, 0.16, 10, 28),
} as const;

export type Shadows = typeof shadows;
