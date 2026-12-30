import React, { useRef, useState } from 'react';
import { Animated, Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import { onboardingSlides } from '../../data/notifications';
import type { OnboardingSlide } from '../../types/models';

const iconFor: Record<OnboardingSlide['icon'], keyof typeof Ionicons.glyphMap> = {
  profile: 'people-outline',
  sparkles: 'sparkles-outline',
  shield: 'shield-checkmark-outline',
  bell: 'notifications-outline',
};

/** Horizontal-scroll onboarding with animated indicators and CTA. */
export default function OnboardingScreen({
  onComplete,
  onSkip,
}: {
  onComplete: () => void;
  onSkip: () => void;
}) {
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<any>(null);

  const handleScroll = (event: any) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    const next = Math.round(contentOffset.x / layoutMeasurement.width);
    if (next !== index) {
      setIndex(next);
    }
  };

  const goTo = (target: number) => {
    scrollRef.current?.scrollTo({ x: target * Dimensions.get('window').width, animated: true });
  };

  const isLast = index === onboardingSlides.length - 1;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <AppText variant="overline" style={styles.skip} onPress={onSkip}>
          Skip intro
        </AppText>
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {onboardingSlides.map((slide) => (
          <View key={slide.id} style={styles.slide}>
            <View style={styles.iconWrap}>
              <Ionicons name={iconFor[slide.icon]} size={30} color={colors.primary} />
            </View>
            <AppText variant="overline" style={styles.eyebrow}>
              {slide.eyebrow}
            </AppText>
            <AppText variant="display" style={styles.title}>
              {slide.title}
            </AppText>
            <AppText variant="body" style={styles.description}>
              {slide.description}
            </AppText>

            <View style={styles.highlights}>
              {slide.highlights.map((highlight) => (
                <View key={highlight} style={styles.highlight}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                  <AppText variant="smallMedium" style={styles.highlightText}>
                    {highlight}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Animated.ScrollView>

      <View style={styles.indicators}>
        {onboardingSlides.map((slide, i) => (
          <View key={slide.id} style={styles.indicator}>
            <Animated.View
              style={[
                styles.indicatorTrack,
                {
                  opacity: index === i ? 1 : 0.4,
                  width: index === i ? 28 : 8,
                  backgroundColor: index === i ? colors.primary : colors.borderStrong,
                },
              ]}
            />
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Button
          title={isLast ? 'Get Started' : 'Next'}
          onPress={() => (isLast ? onComplete() : goTo(index + 1))}
          size="large"
          fullWidth
          icon={isLast ? 'chevron-forward' : 'arrow-forward'}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  header: {
    alignItems: 'flex-end',
    paddingHorizontal: spacing.xl,
    height: 30,
  },
  skip: {
    color: colors.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flex: 1,
  },
  slide: {
    width: Dimensions.get('window').width,
    paddingHorizontal: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: radii.xl,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  eyebrow: {
    color: colors.accent,
    marginBottom: spacing.sm,
    letterSpacing: 1.4,
  },
  title: {
    color: colors.secondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
    lineHeight: 22,
  },
  highlights: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.sm,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  highlightText: {
    color: colors.text,
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  indicator: {
    alignItems: 'center',
  },
  indicatorTrack: {
    height: 4,
    borderRadius: 2,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xl,
  },
});
