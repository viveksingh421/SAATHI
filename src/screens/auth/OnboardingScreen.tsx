import React, { useRef, useState } from 'react';
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { colors } from '../../theme/colors';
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
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const isLast = index === onboardingSteps.length - 1;

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const goTo = (target: number) => {
    scrollRef.current?.scrollTo({ x: target * width, animated: true });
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
        <AppText variant="caption" style={styles.stepCount}>
          {index + 1} / {onboardingSteps.length}
        </AppText>
        <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Skip introduction" hitSlop={12}>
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
        style={styles.scroll}
        accessibilityLabel="Onboarding steps"
      >
        {onboardingSteps.map((step) => (
          <View key={step.id} style={[styles.slide, { width }]}>
            <View style={styles.iconWrap}>
              <Ionicons name={step.icon} size={34} color={colors.primary} />
            </View>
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    height: 40,
  },
  stepCount: { color: colors.textMuted },
  skip: { color: colors.primary },
  scroll: { flexGrow: 0 },
  slide: {
    paddingHorizontal: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
  },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: radii.xl,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
  },
  eyebrow: { color: colors.accent, marginBottom: spacing.sm, letterSpacing: 1.4 },
  title: { color: colors.secondary, textAlign: 'center', marginBottom: spacing.md },
  description: { color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  dot: { height: 6, borderRadius: 3 },
  footer: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  note: { color: colors.textMuted, textAlign: 'center' },
});
