import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

/**
 * Collapsible card section with an animated header. Body is rendered only when open so long
 * screens stay light; the content fades and slides in instead of jumping.
 */
export function ExpandablePanel({
  title,
  subtitle,
  icon = 'chevron-down',
  defaultOpen = false,
  badge,
  children,
  style,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  defaultOpen?: boolean;
  badge?: React.ReactNode;
  children: React.ReactNode;
  style?: object;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const anim = useRef(new Animated.Value(defaultOpen ? 1 : 0)).current;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    Animated.timing(anim, {
      toValue: next ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  return (
    <View style={[styles.card, style]}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.header, pressed && styles.headerPressed]}
      >
        <View style={styles.headerIcon}>
          <Ionicons name={icon} size={17} color={colors.primary} />
        </View>
        <View style={styles.headerText}>
          <AppText variant="cardTitle" style={styles.title} numberOfLines={2}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {badge}
        <Animated.View
          style={{
            transform: [
              {
                rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }),
              },
            ],
          }}
        >
          <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
        </Animated.View>
      </Pressable>

      {open ? (
        <Animated.View
          style={[
            styles.body,
            {
              opacity: anim,
              transform: [
                { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
              ],
            },
          ]}
        >
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  headerPressed: { backgroundColor: colors.surfaceAlt },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    flexShrink: 0,
  },
  headerText: { flex: 1, minWidth: 0, gap: 1 },
  title: { color: colors.text },
  subtitle: { color: colors.textMuted },
  body: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
});
