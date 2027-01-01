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
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollProps?: Omit<ScrollViewProps, 'style'>;
  style?: StyleProp<ViewStyle>;
}

/** Shared screen shell: safe-area aware, ivory background, optional scroll. */
export function Screen({ children, scroll = true, contentContainerStyle, scrollProps, style }: ScreenProps) {
  const insets = useSafeAreaInsets();

  if (!scroll) {
    return (
      <KeyboardAvoidingView
        style={[styles.base, { paddingTop: insets.top }, style]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {children}
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }, contentContainerStyle]}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      {...scrollProps}
    >
      {children}
    </ScrollView>
  );
}

export function ScreenSection({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.section, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
});
