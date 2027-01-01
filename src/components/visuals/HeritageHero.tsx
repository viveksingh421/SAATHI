import React, { useId } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

/**
 * Heritage hero artwork.
 *
 * A hand-authored vector of India Gate at golden hour, drawn with react-native-svg — no
 * third-party photography is bundled, so there is no licensing risk and no blurry upscaling on
 * large screens. It is decorative only (`accessibilityRole="image"` with a description) and is
 * always used with a scrim so text on top keeps accessible contrast.
 *
 * The artwork is intentionally vector-only: no stock or AI-generated monument photography is
 * bundled. See `docs/DESIGN_SYSTEM.md` for the palette, type scale and usage rules.
 */

export type HeritageHeroProps = {
  height?: number;
  /** 'dawn' = warm ivory/gold sky, 'emerald' = deep green dusk, 'ivory' = very light wash. */
  tone?: 'dawn' | 'emerald' | 'ivory';
  /** Show the jali (lattice) pattern overlay. */
  pattern?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Content rendered over the artwork (already scrimmed). */
  children?: React.ReactNode;
  /** Rounded corners; set false when the hero is flush with the screen edges. */
  rounded?: boolean;
};

const SKY: Record<NonNullable<HeritageHeroProps['tone']>, [string, string, string]> = {
  dawn: ['#FDF4E3', '#FBE3B8', '#E9C071'],
  emerald: ['#0B3B2E', '#0A5C46', '#08785B'],
  ivory: ['#FBF8EF', '#F3EEE1', '#E8DFCB'],
};

const MONUMENT = {
  dawn: '#2A3A34',
  emerald: '#062A20',
  ivory: '#4A5A52',
};

const RIM = '#EBC97A';

export function HeritageHero({
  height = 220,
  tone = 'dawn',
  pattern = true,
  style,
  children,
  rounded = true,
}: HeritageHeroProps) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const skyId = `sky-${instanceId}`;
  const stoneId = `stone-${instanceId}`;
  const limbId = `limb-${instanceId}`;
  const [skyTop, skyMid, skyBottom] = SKY[tone];
  const stone = MONUMENT[tone];
  const isDark = tone === 'emerald';

  return (
    <View
      style={[styles.wrap, rounded && styles.rounded, { height }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Illustration of India Gate at golden hour"
    >
      <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={skyTop} />
            <Stop offset="0.55" stopColor={skyMid} />
            <Stop offset="1" stopColor={skyBottom} />
          </LinearGradient>
          <LinearGradient id={stoneId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={stone} stopOpacity="0.96" />
            <Stop offset="1" stopColor={stone} stopOpacity="0.82" />
          </LinearGradient>
          <LinearGradient id={limbId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={RIM} stopOpacity="0.55" />
            <Stop offset="1" stopColor={RIM} stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Golden-hour sky and sun */}
        <Rect x="0" y="0" width="360" height="220" fill={`url(#${skyId})`} />
        <Circle cx="272" cy="86" r="30" fill={isDark ? '#F6D79B' : '#FFF0CE'} opacity={isDark ? 0.5 : 0.85} />
        <Circle cx="272" cy="86" r="46" fill={isDark ? '#F6D79B' : '#FFE7B4'} opacity={0.22} />

        {pattern ? (
          <G opacity={isDark ? 0.16 : 0.22}>
            {[0, 1, 2, 3, 4, 5, 6].map((row) =>
              [0, 1, 2, 3, 4, 5, 6, 7, 8].map((col) => {
                const x = 18 + col * 40 + (row % 2) * 20;
                const y = 14 + row * 32;
                if (y > 150) return null;
                return (
                  <Path
                    key={`${row}-${col}`}
                    d={`M ${x} ${y} q 8 -12 16 0 q -8 12 -16 0 Z`}
                    fill="none"
                    stroke={isDark ? '#BFE6D6' : '#8C6310'}
                    strokeWidth="1"
                  />
                );
              }),
            )}
          </G>
        ) : null}

        {/* India Gate: plinth, attic, body, central arch, flanking arches */}
        <G>
          <Rect x="14" y="196" width="332" height="10" rx="2" fill={`url(#${stoneId})`} />
          <Rect x="22" y="186" width="316" height="10" rx="2" fill={`url(#${stoneId})`} opacity="0.9" />
          <Rect x="58" y="70" width="244" height="116" rx="3" fill={`url(#${stoneId})`} />
          <Rect x="50" y="60" width="260" height="12" rx="2" fill={`url(#${stoneId})`} />
          <Rect x="70" y="44" width="220" height="16" rx="2" fill={`url(#${stoneId})`} opacity="0.94" />
          <Rect x="96" y="34" width="168" height="10" rx="2" fill={`url(#${stoneId})`} opacity="0.88" />

          {/* Central arch */}
          <Path d="M 152 186 L 152 122 A 28 28 0 0 1 208 122 L 208 186 Z" fill={skyBottom} opacity="0.92" />
          {/* Flanking arches */}
          <Path d="M 92 186 L 92 146 A 14 14 0 0 1 120 146 L 120 186 Z" fill={skyBottom} opacity="0.86" />
          <Path d="M 240 186 L 240 146 A 14 14 0 0 1 268 146 L 268 186 Z" fill={skyBottom} opacity="0.86" />

          {/* Rim light on the sun-facing edge + engraved lines */}
          <Rect x="58" y="70" width="6" height="116" fill={`url(#${limbId})`} />
          <G opacity="0.35">
            <Rect x="130" y="86" width="100" height="1.4" fill={RIM} />
            <Rect x="130" y="94" width="100" height="1.4" fill={RIM} />
            <Rect x="130" y="102" width="100" height="1.4" fill={RIM} />
          </G>
        </G>

        {/* Foreground lawn */}
        <Rect x="0" y="204" width="360" height="16" fill={isDark ? '#063A2B' : '#DCE6D6'} />
        <Path d="M0 204 Q 90 196 180 204 T 360 204 L 360 220 L 0 220 Z" fill={isDark ? '#052F23' : '#CFDCC8'} />
      </Svg>

      <View style={[styles.scrim, isDark ? styles.scrimDark : styles.scrimLight]} />
      {children ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
  },
  rounded: {
    borderRadius: radii.xxl,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  scrimLight: {
    backgroundColor: 'rgba(250, 249, 244, 0.28)',
  },
  scrimDark: {
    backgroundColor: 'rgba(6, 32, 24, 0.34)',
  },
  content: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'flex-end',
  },
});
