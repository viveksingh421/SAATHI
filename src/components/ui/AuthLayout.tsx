import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './Text';
import { Logo } from '../brand/Logo';
import { HeritageScene } from '../visuals/HeritageScene';
import { useResponsive } from '../../hooks/useResponsive';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

/**
 * Shared shell for authentication screens: heritage header with the brand mark and back action,
 * safe-area aware, keyboard-aware scrolling, and taps dismiss the keyboard.
 */
export function AuthLayout({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { isMobile } = useResponsive();
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
    >
      <View style={[styles.flex, { paddingTop: insets.top, alignItems: 'center' }]}>
        <View style={[styles.column, !isMobile && styles.columnWide]}>
        <HeritageScene variant="chakra" aspect={isMobile ? 2.5 : 3.4} maxHeight={isMobile ? 160 : 210} scrim rounded={isMobile}>
          <View style={styles.headerContent}>
            <View style={styles.topRow}>
              {onBack ? (
                <Pressable
                  onPress={onBack}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  hitSlop={10}
                  style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
                >
                  <Ionicons name="arrow-back" size={18} color={colors.primaryDeep} />
                </Pressable>
              ) : (
                <View style={styles.backButtonSpacer} />
              )}
              <View style={styles.logoShell}>
                <Logo size={30} variant="mark" />
              </View>
            </View>

            <View style={styles.titleBlock}>
              <AppText variant="title" style={styles.title} numberOfLines={2}>
                {title}
              </AppText>
              {subtitle ? (
                <AppText variant="caption" style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </AppText>
              ) : null}
            </View>
          </View>
        </HeritageScene>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background, width: '100%' },
  column: { flex: 1, width: '100%' },
  columnWide: {
    maxWidth: 520,
    marginVertical: spacing.lg,
    borderRadius: radii.xxl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  headerContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  backButtonSpacer: { width: 34, height: 34 },
  pressed: { opacity: 0.6 },
  logoShell: {
    width: 38,
    height: 38,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
  },
  titleBlock: { gap: 2 },
  title: { color: colors.primaryDeep },
  subtitle: { color: colors.textSecondary },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    gap: spacing.lg,
    flexGrow: 1,
  },
});
