import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/ui/Button';
import { InputField, PasswordField } from '../../components/ui/InputField';
import { AppText } from '../../components/ui/Text';
import { Screen } from '../../components/ui/Screen';
import { Logo } from '../../components/brand/Logo';
import { Card } from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useAuth } from '../../hooks/useAuth';

/** Login screen with validation, demo consent banner and social-style entry points. */
export default function LoginScreen({ onBack, onSignUp }: { onBack: () => void; onSignUp: () => void }) {
  const auth = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ phone?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    const digits = phone.replace(/\D/g, '');
    if (!digits) next.phone = 'Please enter your registered mobile number.';
    else if (digits.length < 10) next.phone = 'Mobile number must be 10 digits.';
    if (!password) next.password = 'Please enter your password.';
    else if (password.length < 4) next.password = 'Password must be at least 4 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    setLoading(true);
    // Phase 1: no real authentication call. The user enters the app for UI exploration.
    setTimeout(() => {
      setLoading(false);
      auth.signIn({ phone, password });
    }, 900);
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Logo size={56} variant="badge" />
        <View style={styles.headerText}>
          <AppText variant="overline" style={styles.eyebrow}>
            Welcome back
          </AppText>
          <AppText variant="title" style={styles.title}>
            Sign in to Scheme Saathi
          </AppText>
        </View>
      </View>

      <Card style={styles.notice}>
        <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
        <AppText variant="caption" style={styles.noticeText}>
          This is a UI foundation build. Sign-in is not connected to a live backend yet.
        </AppText>
      </Card>

      <View style={styles.form}>
        <InputField
          label="Mobile number"
          value={phone}
          onChangeText={setPhone}
          placeholder="Enter your 10-digit mobile number"
          keyboardType="number-pad"
          maxLength={10}
          returnKeyType="next"
          error={errors.phone}
          hint="No OTP or banking PIN is ever requested."
          onSubmitField={() => setPassword('')}
        />
        <PasswordField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          error={errors.password}
        />

        <View style={styles.rememberRow}>
          <Pressable
            onPress={() => {}}
            accessibilityRole="button"
            style={styles.rememberBox}
          >
            <Ionicons name="checkbox-outline" size={18} color={colors.primary} />
            <AppText variant="small" style={styles.rememberText}>
              Remember this device
            </AppText>
          </Pressable>
          <Pressable onPress={() => {}} accessibilityRole="button">
            <AppText variant="smallMedium" style={styles.forgot}>
              Forgot password?
            </AppText>
          </Pressable>
        </View>

        <Button title="Sign In" onPress={handleSubmit} size="large" fullWidth loading={loading} icon="log-in-outline" />

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <AppText variant="caption" style={styles.dividerText}>
            or continue with
          </AppText>
          <View style={styles.divider} />
        </View>

        <View style={styles.socialRow}>
          <Pressable onPress={() => {}} accessibilityRole="button" style={styles.social}>
            <Ionicons name="logo-google" size={18} color={colors.textSecondary} />
            <AppText variant="smallMedium" style={styles.socialText}>
              Google
            </AppText>
          </Pressable>
          <Pressable onPress={() => {}} accessibilityRole="button" style={styles.social}>
            <Ionicons name="phone-portrait-outline" size={18} color={colors.textSecondary} />
            <AppText variant="smallMedium" style={styles.socialText}>
              UPI
            </AppText>
          </Pressable>
        </View>

        <View style={styles.signUpRow}>
          <AppText variant="small" style={styles.signUpText}>
            New to Scheme Saathi?
          </AppText>
          <Pressable onPress={onSignUp} accessibilityRole="button">
            <AppText variant="smallBold" style={styles.signUpAction}>
              Create profile
            </AppText>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    color: colors.accent,
  },
  title: {
    color: colors.secondary,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
  },
  noticeText: {
    color: colors.textSecondary,
    flex: 1,
  },
  form: {
    gap: spacing.xl,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rememberBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rememberText: {
    color: colors.textSecondary,
  },
  forgot: {
    color: colors.primary,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  dividerText: {
    color: colors.textMuted,
  },
  socialRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  social: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderWidth: 1.5,
    borderRadius: 14,
    minHeight: 48,
  },
  socialText: {
    color: colors.textSecondary,
  },
  signUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  signUpText: {
    color: colors.textSecondary,
  },
  signUpAction: {
    color: colors.primary,
  },
});
