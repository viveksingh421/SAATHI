import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

export interface ProgressIndicatorProps {
  value: number;
  label?: string;
  display?: string;
  tone?: 'primary' | 'gold' | 'danger';
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
  height?: number;
}

/** Linear progress bar with optional end label and accessibility hint. */
export function ProgressIndicator({
  value,
  label,
  display,
  tone = 'primary',
  trackColor = colors.surfaceAlt,
  style,
  height = 8,
}: ProgressIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const fill = tone === 'gold' ? colors.accent : tone === 'danger' ? colors.danger : colors.primary;
  const accessibleLabel = label ? `${label}, ${clamped}% complete` : undefined;

  return (
    <View style={[styles.container, style]} accessibilityLabel={accessibleLabel}>
      {label ? (
        <AppText variant="smallMedium" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View style={[styles.track, { height, backgroundColor: trackColor, borderRadius: height / 2 }]}>
        <View
          style={[
            styles.fill,
            { width: `${clamped}%`, backgroundColor: fill, borderRadius: height / 2 },
          ]}
        />
      </View>
      {display ? (
        <AppText variant="smallBold" style={styles.display}>
          {display}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Circular gauge used on the profile completion card.
 *
 * Uses react-native-svg's `Svg`/`Circle` — never lowercase `<svg>`/`<circle>` JSX tags, which
 * React treats as host components and crash with
 * "View config getter callback for component `circle` must be a function".
 */
export function CircleProgress({
  value,
  size = 96,
  stroke = 9,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = radius * Math.PI * 2;
  const dash = (clamped / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={styles.circleSvg}
        accessibilityRole="image"
        accessibilityLabel={`${clamped}% complete`}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.surfaceAlt}
          strokeWidth={stroke}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={[circumference]}
          strokeDashoffset={circumference - dash}
          rotation={-90}
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <AppText
        variant="number"
        style={[
          styles.percent,
          {
            fontSize: Math.round(size * 0.29),
            lineHeight: Math.round(size * 0.34),
          },
        ]}
        numberOfLines={1}
      >
        {clamped}%
      </AppText>
      {label ? <AppText variant="caption" style={styles.percentLabel}>{label}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  label: {
    color: colors.text,
    marginBottom: 6,
  },
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
    height: 0,
  },
  display: {
    color: colors.textSecondary,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  circleSvg: {
    position: 'absolute',
  },
  percent: {
    color: colors.primary,
  },
  percentLabel: {
    color: colors.textMuted,
    marginTop: 2,
  },
});
