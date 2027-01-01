import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useResponsive } from '../../hooks/useResponsive';
import { colors } from '../../theme/colors';
import { layout } from '../../theme/responsive';
import { spacing } from '../../theme/spacing';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollProps?: Omit<ScrollViewProps, 'style'>;
  style?: StyleProp<ViewStyle>;
  /** Override the centred content width (e.g. a narrow auth or reading column). */
  maxWidth?: number;
}

/**
 * Shared screen shell: safe-area aware, ivory background, optional scroll.
 *
 * On wide viewports the content is centred in a max-width column (1120 px by default) so the
 * app reads as a desktop product instead of a stretched phone UI. Phones keep the full width.
 */
export function Screen({ children, scroll = true, contentContainerStyle, scrollProps, style, maxWidth }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { isMobile, contentMaxWidth, width } = useResponsive();

  const columnWidth = isMobile ? width : Math.min(maxWidth ?? contentMaxWidth, width);

  // Screens express their vertical rhythm with `gap` on contentContainerStyle; that gap now
  // belongs to the centred column (the scroll container only has one child).
  const flatContent = StyleSheet.flatten(contentContainerStyle) ?? {};
  const columnGap = (flatContent as { gap?: number; rowGap?: number }).gap ??
    (flatContent as { rowGap?: number }).rowGap ??
    spacing.lg;

  if (!scroll) {
    return (
      <KeyboardAvoidingView
        style={[styles.base, { paddingTop: insets.top }, style]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.columnFill, { maxWidth: columnWidth }]}>{children}</View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md },
        contentContainerStyle,
        // The tab bar floats above the page on wide screens, so keep content clear of it.
        !isMobile && { paddingBottom: 132 },
      ]}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      {...scrollProps}
    >
      <View style={[styles.column, { maxWidth: columnWidth, gap: columnGap }]}>{children}</View>
    </ScrollView>
  );
}

export function ScreenSection({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.section, style]}>{children}</View>;
}

export const screenMetrics = layout;

const styles = StyleSheet.create({
  base: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  columnFill: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  content: {
    flexGrow: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.xl,
    alignItems: 'center',
  },
  column: {
    width: '100%',
    alignSelf: 'center',
  },
  section: {
    gap: spacing.md,
  },
});
