import React from 'react';
import { Pressable, StyleSheet, TextInput, View, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  onClear?: () => void;
}

/** Rounded search field used for scheme discovery. */
export function SearchBar({ value, onChangeText, placeholder, style, onClear }: SearchBarProps) {
  const Input = (
    <View style={[styles.wrap, style]}>
      <Ionicons name="search-outline" size={20} color={colors.textSecondary} style={styles.icon} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder ?? 'Search schemes, scholarships'}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoComplete="off"
        returnKeyType="search"
        style={styles.input}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          accessibilityLabel="Clear search"
          hitSlop={10}
          style={styles.clear}
        >
          <Ionicons name="close-circle-outline" size={18} color={colors.textMuted} />
        </Pressable>
      ) : (
        <Ionicons name="mic-outline" size={18} color={colors.textSecondary} style={styles.icon} />
      )}
    </View>
  );

  return Input;
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    minHeight: 50,
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 14.5,
  },
  clear: {
    marginLeft: 6,
  },
});
