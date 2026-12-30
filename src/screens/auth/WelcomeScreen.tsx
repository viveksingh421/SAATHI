import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Logo } from '../../components/brand/Logo';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const highlights = [
  { icon: 'shield-checkmark-outline' as const, title: 'Verified profile', body: 'One secure profile for every scheme and scholarship.' },
  { icon: 'sparkles-outline' as const, title: 'AI assistance', body: 'Get eligibility and document guidance in plain language.' },
  { icon: 'notifications-outline' as const, title: 'Smart alerts', body: 'Never miss a deadline, renewal or scheme change.' },
];

/** Welcome screen with brand hero, value highlights and auth entry points. */
export default function WelcomeScreen({
  onGetStarted,
  onSignIn,
  onSignUp,
}: {
  onGetStarted: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Logo size={76} variant="badge" />
        <AppText variant="display" style={styles.title}>
          Scheme Saathi
        </AppText>
        <AppText variant="overline" style={styles.tagline}>
          ONE PROFILE · MANY OPPORTUNITIES
        </AppText>
        <AppText variant="body" style={styles.subtitle}>
          Discover eligible government schemes and scholarships, verify your documents and
          track every application — all from one trusted place.
        </AppText>
      </View>

      <View style={styles.cardWrap}>
        <Card style={styles.card}>
          {highlights.map((item) => (
            <View key={item.title} style={styles.highlight}>
              <View style={styles.highlightIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.highlightText}>
                <AppText variant="bodyBold" style={styles.highlightTitle}>
                  {item.title}
                </AppText>
                <AppText variant="small" style={styles.highlightBody}>
                  {item.body}
                </AppText>
              </View>
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.actions}>
        <Button title="Get Started" onPress={onGetStarted} size="large" fullWidth icon="sparkles-outline" />
        <Button title="Sign In" onPress={onSignIn} size="large" fullWidth variant="secondary" icon="lock-closed-outline" />
        <Pressable onPress={onSignUp} accessibilityRole="button" style={({ pressed }) => [styles.signUp, pressed && { opacity: 0.6 }]}>
          <AppText variant="bodyMedium" style={styles.signUpText}>
            New to Scheme Saathi? Create your profile
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxxl,
  },
  hero: {
    alignItems: 'center',
  },
  title: {
    color: colors.secondary,
    marginTop: spacing.lg,
  },
  tagline: {
    color: colors.accent,
    marginTop: spacing.xs,
    letterSpacing: 1.4,
  },
  subtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.lg,
    lineHeight: 22,
  },
  cardWrap: {
    marginTop: spacing.xxxxl,
    flex: 1,
  },
  card: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  highlightIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  highlightText: {
    flex: 1,
  },
  highlightTitle: {
    color: colors.text,
  },
  highlightBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  actions: {
    gap: spacing.lg,
    marginTop: spacing.xxl,
  },
  signUp: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  signUpText: {
    color: colors.primary,
  },
});
