import React, { useId, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { buildScene, type Gradient, type HeritageVariant, type Shape } from './heritageArt';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

export type { HeritageVariant };

export type HeritageSceneProps = {
  variant?: HeritageVariant;
  /** Fixed height. Ignored when `aspect` is provided. */
  height?: number;
  /**
   * Width ÷ height of the artwork band. When set, the scene derives its own height from the
   * measured width (clamped by `maxHeight`), so a wide desktop column never stretches the
   * illustration into a letterbox sliver.
   */
  aspect?: number;
  maxHeight?: number;
  minHeight?: number;
  /** Rounded corners; set false when the scene is flush with the screen edges. */
  rounded?: boolean;
  /** Extra ivory veil over the artwork so overlaid text keeps contrast. */
  scrim?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Rendered on top of the artwork (greeting, title, badges). */
  children?: React.ReactNode;
};

const VIEW_W = 360;
const VIEW_H = 220;

/** Prefixes a symbolic gradient id so multiple scenes can coexist on one screen. */
const withPrefix = (id: string, prefix: string) => `${id}-${prefix}`;

function renderGradient(def: Gradient, prefix: string) {
  return (
    <LinearGradient
      key={def.id}
      id={withPrefix(def.id, prefix)}
      x1={def.x1 ?? 0}
      y1={def.y1 ?? 0}
      x2={def.x2 ?? 1}
      y2={def.y2 ?? 1}
    >
      {def.stops.map((stop, index) => (
        <Stop
          key={`${def.id}-${index}`}
          offset={stop.offset}
          stopColor={stop.color}
          stopOpacity={stop.opacity ?? 1}
        />
      ))}
    </LinearGradient>
  );
}

function renderShape(shape: Shape, prefix: string, key: string) {
  const transform = shape.rotate ? `rotate(${shape.rotate[0]} ${shape.rotate[1]} ${shape.rotate[2]})` : undefined;
  const gradientId = 'gradient' in shape ? shape.gradient : undefined;
  const fill = gradientId ? `url(#${withPrefix(gradientId, prefix)})` : 'fill' in shape ? shape.fill : undefined;
  const opacity = shape.opacity ?? 1;

  switch (shape.type) {
    case 'rect':
      return (
        <Rect
          key={key}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          fill={fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    case 'circle':
      return (
        <Circle
          key={key}
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill={fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          strokeDasharray={shape.dash}
          opacity={opacity}
          transform={transform}
        />
      );
    case 'ellipse':
      return (
        <Ellipse
          key={key}
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          fill={fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    case 'path':
      return (
        <Path
          key={key}
          d={shape.d}
          fill={fill ?? 'none'}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    case 'polygon':
      return <Polygon key={key} points={shape.points} fill={fill} opacity={opacity} transform={transform} />;
    case 'line':
    default:
      return (
        <Line
          key={key}
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
        />
      );
  }
}

/**
 * Heritage artwork surface.
 *
 * Eight hand-authored vector scenes (India Gate, misty gate, Ashoka Chakra, North Block,
 * Sansad Bhavan, Lal Qila, scholarship mark, document vault mark) drawn with `react-native-svg`.
 * No stock or AI-generated photographs are bundled. Scenes are decorative (`accessibilityRole`
 * image with a description) and are always used at the top of a screen, never behind cards.
 */
export function HeritageScene({
  variant = 'gateMist',
  height = 180,
  aspect,
  maxHeight = 420,
  minHeight = 96,
  rounded = true,
  scrim = false,
  style,
  children,
}: HeritageSceneProps) {
  const rawId = useId();
  const prefix = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const scene = buildScene(variant);
  const [measured, setMeasured] = useState(0);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setMeasured((previous) => (Math.abs(previous - next) > 1 ? next : previous));
  };

  // With an aspect ratio the scene owns its height; otherwise the caller's height is used.
  const resolvedHeight = aspect
    ? measured > 0
      ? Math.max(minHeight, Math.min(maxHeight, Math.round(measured / aspect)))
      : height
    : height;

  return (
    <View
      onLayout={aspect ? onLayout : undefined}
      style={[styles.wrap, rounded && styles.rounded, { height: resolvedHeight }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={scene.label}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>{scene.gradients.map((gradient) => renderGradient(gradient, prefix))}</Defs>
        <G>{scene.shapes.map((shape, index) => renderShape(shape, prefix, `${variant}-${index}`))}</G>
      </Svg>

      {scrim ? <View style={styles.scrim} pointerEvents="none" /> : null}

      {children ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    backgroundColor: colors.background,
    overflow: 'hidden',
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
    backgroundColor: 'rgba(250, 249, 244, 0.28)',
  },
  content: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
});
