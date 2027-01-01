import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  rightAccessory?: React.ReactNode;
  large?: boolean;
}

/** Standard top header with a consistent back affordance. */
export function ScreenHeader({ title, subtitle, back = true, onBack, rightAccessory, large = false }: ScreenHeaderProps) {
  const navigation = useNavigation<any>();
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.container}>
      {back ? (
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={12}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={20} color={colors.primaryDeep} />
        </Pressable>
      ) : (
        <View style={{ width: 40 }} />
      )}
      <View style={styles.titleWrap}>
        <AppText variant={large ? 'display' : 'title'} style={styles.title} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {rightAccessory ? <View style={styles.right}>{rightAccessory}</View> : <View style={{ width: 40 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  back: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  titleWrap: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  title: {
    color: colors.primaryDeep,
  },
  subtitle: {
    color: colors.textMuted,
    marginTop: 2,
  },
  right: {
    marginLeft: spacing.md,
  },
});
