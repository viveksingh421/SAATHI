import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { InputField, InputRef, PasswordField } from '../../components/ui/InputField';
import { AppText } from '../../components/ui/Text';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/apiClient';
import { validateIdentifier } from '../../utils/validation';

/** Sign-in with email or mobile number, against the live backend. */
export default function LoginScreen({
  onBack,
  onSignUp,
  onForgotPassword,
  successMessage,
}: {
  onBack: () => void;
  onSignUp: () => void;
  onForgotPassword: (identifier: string) => void;
  successMessage?: string;
}) {
  const auth = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<InputRef>(null);

  const validate = () => {
    const next: typeof errors = {};
    next.identifier = validateIdentifier(identifier);
    if (!password) next.password = 'Please enter your password.';
    setErrors(next);
    return !next.identifier && !next.password;
  };

  const handleSubmit = async () => {
    setServerError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      await auth.signIn(identifier.trim(), password);
      // Navigation switches automatically once the session is established.
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Welcome back" onBack={onBack}>
      {successMessage ? <StatusBanner tone="success" message={successMessage} /> : null}
      {auth.notice ? <StatusBanner tone="info" message={auth.notice} /> : null}
      {serverError ? <StatusBanner tone="error" message={serverError} /> : null}

      <View style={styles.form}>
        <InputField
          label="Email or mobile number"
          value={identifier}
          onChangeText={(v) => {
            setIdentifier(v);
            setErrors((e) => ({ ...e, identifier: undefined }));
          }}
          placeholder="name@example.in or 10-digit mobile"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitField={() => passwordRef.current?.focus()}
          error={errors.identifier}
        />
        <PasswordField
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setErrors((e) => ({ ...e, password: undefined }));
          }}
          placeholder="Enter your password"
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitField={handleSubmit}
          error={errors.password}
        />

        <View style={styles.forgotRow}>
          <Pressable
            onPress={() => onForgotPassword(identifier.trim())}
            accessibilityRole="button"
            hitSlop={8}
          >
            <AppText variant="smallBold" style={styles.forgot}>
              Forgot password?
            </AppText>
          </Pressable>
        </View>

        <Button
          title="Sign In"
          onPress={handleSubmit}
          size="large"
          fullWidth
          loading={loading}
          icon="log-in-outline"
        />

        <View style={styles.signUpRow}>
          <AppText variant="small" style={styles.signUpText}>
            New to Scheme Saathi?
          </AppText>
          <Pressable onPress={onSignUp} accessibilityRole="button" hitSlop={8}>
            <AppText variant="smallBold" style={styles.signUpAction}>
              Create profile
            </AppText>
          </Pressable>
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xl,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -spacing.md,
  },
  forgot: {
    color: colors.primary,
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
