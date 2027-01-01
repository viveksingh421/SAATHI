import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { Logo } from '../../components/brand/Logo';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { useResponsive } from '../../hooks/useResponsive';
import { AppText } from '../../components/ui/Text';
import { colors, gradients } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

/**
 * Brand splash: India Gate at golden hour, the wordmark and the promise line, then routs to
 * onboarding. Every animation is transform/opacity based (native driver) and stops on unmount.
 */
export default function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const { isMobile } = useResponsive();
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(18)).current;
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    fade.setValue(0);
    rise.setValue(18);

    const entrance = Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 720, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    entrance.start();

    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    breathe.start();

    const timer = setTimeout(onFinish, 2400);
    return () => {
      entrance.stop();
      breathe.stop();
      clearTimeout(timer);
    };
  }, [fade, onFinish, pulse, rise]);

  return (
    <View style={styles.container}>
      <View style={[styles.column, !isMobile && styles.columnWide]}>
      {/* India Gate at golden hour fills the top two-thirds, wordmark sits on the ivory below it */}
      <HeritageScene variant="gate" aspect={1.16} maxHeight={430} rounded={!isMobile} />

      <View style={styles.overlay}>
        <Animated.View style={[styles.brand, { opacity: fade, transform: [{ translateY: rise }] }]}>
          <View style={styles.logoShell}>
            <Logo size={84} variant="badge" />
          </View>
          <AppText variant="hero" style={styles.title}>
            Scheme Saathi
          </AppText>
          <View style={styles.taglinePill}>
            <Ionicons name="sparkles" size={12} color={colors.accentDark} />
            <AppText variant="overline" style={styles.tagline}>
              ONE PROFILE · MANY OPPORTUNITIES
            </AppText>
          </View>
        </Animated.View>

        <Animated.View style={[styles.footer, { opacity: fade }]}>
          <View style={styles.footerCard}>
            <AppText variant="small" style={styles.footerText}>
              Government schemes & scholarships, discovered and explained
            </AppText>
            <View style={styles.dotsRow}>
              {[0, 1, 2].map((index) => (
                <Animated.View
                  key={index}
                  style={[
                    styles.dot,
                    {
                      opacity: pulse,
                      transform: [{ scale: index === 1 ? pulse : 1 }],
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        </Animated.View>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
  },
  columnWide: {
    maxWidth: 560,
    borderRadius: radii.xxl,
    overflow: 'hidden',
    marginVertical: spacing.xl,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  brand: {
    alignItems: 'center',
    gap: spacing.md,
  },
  logoShell: {
    padding: 10,
    borderRadius: radii.xxl,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
    ...shadows.md,
  },
  title: {
    color: colors.primaryDeep,
    textAlign: 'center',
  },
  taglinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
  },
  tagline: {
    color: colors.accentDark,
  },
  footer: {
    alignItems: 'center',
  },
  footerCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadows.sm,
  },
  footerText: {
    color: colors.textSecondary,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
});
