import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { InputField } from '../../components/ui/InputField';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AppText } from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { authApi } from '../../services/authApi';
import { ApiError } from '../../services/apiClient';
import { validateIdentifier } from '../../utils/validation';

/** Step 1 of password reset: ask for the account identifier and send a one-time code. */
export default function ForgotPasswordScreen({
  initialIdentifier,
  onBack,
  onCodeRequested,
}: {
  initialIdentifier?: string;
  onBack: () => void;
  onCodeRequested: (identifier: string, devCode?: string | null) => void;
}) {
  const [identifier, setIdentifier] = useState(initialIdentifier ?? '');
  const [error, setError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setServerError(null);
    const validation = validateIdentifier(identifier);
    setError(validation);
    if (validation) return;
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      onCodeRequested(identifier.trim(), res.dev_reset_code ?? null);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Could not send a reset code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Forgot password" subtitle="We will send a reset code" onBack={onBack}>
      {serverError ? <StatusBanner tone="error" message={serverError} /> : null}

      <AppText variant="body" style={styles.lead}>
        Enter the email address or mobile number you registered with. If an account exists, we will send a 6-digit
        code to reset your password.
      </AppText>

      <View style={styles.form}>
        <InputField
          label="Email or mobile number"
          value={identifier}
          onChangeText={(v) => {
            setIdentifier(v);
            setError(undefined);
          }}
          placeholder="name@example.in or 10-digit mobile"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
          returnKeyType="send"
          onSubmitField={handleSubmit}
          error={error}
        />
        <Button title="Send reset code" onPress={handleSubmit} size="large" fullWidth loading={loading} icon="mail-outline" />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  lead: { color: colors.textSecondary, lineHeight: 22 },
  form: { gap: spacing.xl },
});
