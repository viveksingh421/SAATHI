import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  TextStyle,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

/** Instance type of TextInput (exposes focus(), blur(), clear()). */
export type InputRef = React.ElementRef<typeof TextInput>;

export interface InputFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  hint?: string;
  rightAccessory?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  /** Optional override for the inner TextInput style (e.g. multiline height). */
  inputStyle?: StyleProp<TextStyle>;
  onSubmitField?: () => void;
}

/** Accessible text input with optional label, hint and error messaging. */
export const InputField = forwardRef<InputRef, InputFieldProps>(function InputField(
  { label, error, hint, rightAccessory, containerStyle, inputStyle, onSubmitField, onChangeText, ...rest },
  ref,
) {
  const hasError = Boolean(error);
  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <AppText variant="smallMedium" style={styles.label}>{label}</AppText> : null}
      <View style={[styles.wrap, hasError && styles.wrapError]}>
        <TextInput
          ref={ref as React.Ref<any>}
          onChangeText={onChangeText}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="sentences"
          autoComplete="off"
          returnKeyType={rest.returnKeyType ?? 'next'}
          onSubmitEditing={onSubmitField}
          style={[styles.input, inputStyle]}
          {...rest}
        />
        {rightAccessory ? <View style={styles.right}>{rightAccessory}</View> : null}
      </View>
      {hasError ? (
        <AppText variant="caption" style={styles.error}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" style={styles.hint}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

/** Password field with a show/hide toggle. */
export const PasswordField = forwardRef<InputRef, Omit<InputFieldProps, 'rightAccessory'>>(function PasswordField(
  { label, value, onChangeText, error, ...rest },
  ref,
) {
  const [visible, setVisible] = useState(false);
  return (
    <InputField
      ref={ref}
      label={label}
      value={value}
      onChangeText={onChangeText}
      error={error}
      secureTextEntry={!visible}
      {...rest}
      rightAccessory={
        <Pressable
          onPress={() => setVisible((next) => !next)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          hitSlop={10}
          style={styles.eye}
        >
          <Ionicons
            name={visible ? 'eye-off-outline' : 'eye-outline'}
            size={18}
            color={colors.textSecondary}
          />
        </Pressable>
      }
    />
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'stretch',
  },
  label: {
    color: colors.text,
    marginBottom: 6,
    marginLeft: 2,
  },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  wrapError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 12,
  },
  right: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eye: {
    paddingVertical: 4,
    paddingLeft: 4,
  },
  error: {
    color: colors.danger,
    marginTop: 6,
    marginLeft: 2,
  },
  hint: {
    color: colors.textMuted,
    marginTop: 6,
    marginLeft: 2,
  },
});
