import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { useResponsive } from '../../hooks/useResponsive';
import { Logo } from '../../components/brand/Logo';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

const highlights = [
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'One verified profile',
    body: 'Enter your details once and reuse them for every scheme and scholarship.',
  },
  {
    icon: 'sparkles-outline' as const,
    title: 'AI that explains',
    body: 'Eligibility, documents and deadlines in plain language — English, हिन्दी or मराठी.',
  },
  {
    icon: 'pulse-outline' as const,
    title: 'Never miss a date',
    body: 'Deadline, renewal and document reminders, plus a tracker for every application.',
  },
];

/** Welcome screen: heritage hero, value highlights and the auth entry points. */
export default function WelcomeScreen({
  onGetStarted,
  onSignIn,
  onSignUp,
}: {
  onGetStarted: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { isMobile } = useResponsive();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xxxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
        <HeritageScene variant="gateMist" aspect={isMobile ? 1.5 : 1.9} maxHeight={isMobile ? 250 : 300} style={styles.hero}>
          <View style={styles.heroContent}>
            <View style={styles.logoShell}>
              <Logo size={54} variant="badge" />
            </View>
            <AppText variant="hero" style={styles.title}>
              Scheme Saathi
            </AppText>
            <AppText variant="overline" style={styles.tagline}>
              ONE PROFILE · MANY OPPORTUNITIES
            </AppText>
          </View>
        </HeritageScene>

        <AppText variant="body" style={styles.subtitle}>
          Discover the government schemes and scholarships you qualify for, verify your documents and
          track every application — all from one trusted place.
        </AppText>

        <View style={styles.card}>
          {highlights.map((item, index) => (
            <View key={item.title} style={[styles.highlight, index > 0 && styles.highlightDivider]}>
              <View style={styles.highlightIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.highlightText}>
                <AppText variant="cardTitle" style={styles.highlightTitle}>
                  {item.title}
                </AppText>
                <AppText variant="small" style={styles.highlightBody}>
                  {item.body}
                </AppText>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button title="Get Started" onPress={onGetStarted} size="large" fullWidth icon="sparkles-outline" />
          <Button title="Sign In" onPress={onSignIn} size="large" fullWidth variant="secondary" icon="lock-closed-outline" />
          <Pressable
            onPress={onSignUp}
            accessibilityRole="button"
            style={({ pressed }) => [styles.signUp, pressed && styles.signUpPressed]}
          >
            <AppText variant="smallBold" style={styles.signUpText}>
              New to Scheme Saathi? Create your profile
            </AppText>
            <Ionicons name="arrow-forward" size={14} color={colors.primary} />
          </Pressable>
        </View>

        <AppText variant="caption" style={styles.legal}>
          Eligibility is always decided by the concerned government authority. Scheme records show
          their official source and last-verified date.
        </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
    alignItems: 'center',
  },
  column: {
    width: '100%',
    maxWidth: 560,
    gap: spacing.lg,
  },
  hero: {
    marginBottom: spacing.xs,
  },
  heroContent: {
    alignItems: 'center',
    gap: 6,
    paddingBottom: spacing.lg,
  },
  logoShell: {
    padding: 8,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
    ...shadows.sm,
  },
  title: {
    color: colors.primaryDeep,
    textAlign: 'center',
  },
  tagline: {
    color: colors.accentDark,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    ...shadows.sm,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  highlightDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  highlightIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  highlightText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  highlightTitle: {
    color: colors.text,
  },
  highlightBody: {
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  signUp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  signUpPressed: {
    opacity: 0.6,
  },
  signUpText: {
    color: colors.primary,
    textAlign: 'center',
  },
  legal: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
  },
});
