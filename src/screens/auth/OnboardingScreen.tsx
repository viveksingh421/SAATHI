import React, { useRef, useState } from 'react';
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import { onboardingSteps } from '../../data/onboarding';
import { useAuth } from '../../hooks/useAuth';

/**
 * Post-registration introduction to the five core steps.
 * Skip (or finishing) marks the intro as seen. Profile completion stays optional and can be done later.
 */
export default function OnboardingScreen() {
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Cap the pager width so a desktop window does not stretch each slide to 1500 px.
  const slideWidth = Math.min(width, 720);
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const isLast = index === onboardingSteps.length - 1;

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / slideWidth));
  };

  const goTo = (target: number) => {
    scrollRef.current?.scrollTo({ x: target * slideWidth, animated: true });
    setIndex(target);
  };

  const finish = async () => {
    setFinishing(true);
    await auth.completeOnboarding();
    // The navigator leaves onboarding automatically once the flag is set.
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.header}>
        <View style={styles.stepPill}>
          <AppText variant="caption" style={styles.stepCount}>
            {index + 1} of {onboardingSteps.length}
          </AppText>
        </View>
        <Pressable
          onPress={finish}
          accessibilityRole="button"
          accessibilityLabel="Skip introduction"
          hitSlop={12}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <AppText variant="smallBold" style={styles.skip}>
            Skip
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        style={[styles.scroll, { width: slideWidth, alignSelf: 'center' }]}
        accessibilityLabel="Onboarding steps"
      >
        {onboardingSteps.map((step) => (
          <View key={step.id} style={[styles.slide, { width: slideWidth }]}>
            <LinearGradient
              colors={gradients.mint}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconWrap}
            >
              <View style={styles.iconInner}>
                <Ionicons name={step.icon} size={34} color={colors.primary} />
              </View>
            </LinearGradient>
            <AppText variant="overline" style={styles.eyebrow}>
              {step.eyebrow}
            </AppText>
            <AppText variant="display" style={styles.title}>
              {step.title}
            </AppText>
            <AppText variant="body" style={styles.description}>
              {step.description}
            </AppText>
          </View>
        ))}
      </ScrollView>

      <View style={styles.indicators}>
        {onboardingSteps.map((step, i) => (
          <View
            key={step.id}
            style={[styles.dot, { width: i === index ? 26 : 8, backgroundColor: i === index ? colors.primary : colors.borderStrong }]}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <Button
          title={isLast ? 'Start my profile' : 'Next'}
          onPress={() => (isLast ? finish() : goTo(index + 1))}
          size="large"
          fullWidth
          loading={finishing}
          icon={isLast ? 'checkmark-done-outline' : 'arrow-forward'}
        />
        <AppText variant="caption" style={styles.note}>
          You can complete your profile any time from the Profile tab.
        </AppText>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    height: 40,
    width: '100%',
    maxWidth: 720,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
  },
  stepCount: { color: colors.primary },
  pressed: { opacity: 0.6 },
  skip: { color: colors.primary },
  scroll: { flexGrow: 0 },
  slide: {
    paddingHorizontal: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
  },
  iconInner: {
    width: 78,
    height: 78,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  eyebrow: { color: colors.accentDark, marginBottom: spacing.sm, letterSpacing: 1.4 },
  title: { color: colors.primaryDeep, textAlign: 'center', marginBottom: spacing.md },
  description: { color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  dot: { height: 7, borderRadius: 4 },
  footer: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xl,
    gap: spacing.md,
    width: '100%',
    maxWidth: 720,
  },
  note: { color: colors.textMuted, textAlign: 'center' },
});
