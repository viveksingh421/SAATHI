import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Logo } from '../../components/brand/Logo';
import { AppText } from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

/** Brand splash: animated shield mark with tagline, then routes to onboarding. */
export default function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const pulse = useRef(new Animated.Value(0.6)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timing = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 900, useNativeDriver: true }),
      ]),
    );
    timing.start();

    const fadeIn = Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true });
    fadeIn.start();

    const timer = setTimeout(onFinish, 2400);
    return () => {
      timing.stop();
      fadeIn.stop();
      clearTimeout(timer);
    };
  }, [onFinish, fade, pulse]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Animated.View style={[styles.logoWrap, { opacity: pulse, transform: [{ scale: pulse }] }]}>
          <Logo size={92} variant="badge" />
        </Animated.View>

        <Animated.View style={{ opacity: fade }}>
          <AppText variant="display" style={styles.title}>
            Scheme Saathi
          </AppText>
          <AppText variant="overline" style={styles.tagline}>
            ONE PROFILE · MANY OPPORTUNITIES
          </AppText>
        </Animated.View>
      </View>

      <Animated.View style={[styles.footer, { opacity: fade }]}>
        <View style={styles.footerDot} />
        <AppText variant="caption" style={styles.footerText}>
          Government schemes & scholarships, made accessible
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    marginBottom: spacing.xxxl,
  },
  title: {
    color: colors.secondary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  tagline: {
    color: colors.accent,
    textAlign: 'center',
    marginTop: spacing.sm,
    letterSpacing: 1.6,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginBottom: spacing.md,
  },
  footerText: {
    color: colors.textMuted,
    textAlign: 'center',
  },
});
