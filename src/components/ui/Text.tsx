import React from 'react';
import { StyleProp, Text, TextProps } from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

export type TextVariant = keyof typeof typography;

export interface AppTextProps extends Omit<TextProps, 'style'> {
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<any>;
}

/** Type-safe text primitive with the app's typography scale built in. */
export function AppText({ variant = 'body', color, style, ...rest }: AppTextProps) {
  return (
    <Text
      style={[typography[variant], color ? { color } : styles.default, style]}
      allowFontScaling
      {...rest}
    />
  );
}

const styles = {
  default: { color: colors.text },
};
