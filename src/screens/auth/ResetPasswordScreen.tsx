import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { InputField, InputRef, PasswordField } from '../../components/ui/InputField';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AppText } from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { authApi } from '../../services/authApi';
import { ApiError } from '../../services/apiClient';
import {
  passwordChecklist,
  validateConfirmPassword,
  validateIdentifier,
  validatePassword,
  validateResetCode,
} from '../../utils/validation';
import { Ionicons } from '@expo/vector-icons';

/** Step 2 of password reset: enter the code and choose a new password. Old sessions are revoked on success. */
export default function ResetPasswordScreen({
  identifier: initialIdentifier,
  devCode,
  onBack,
  onDone,
}: {
  identifier: string;
  devCode?: string | null;
  onBack: () => void;
  onDone: (message: string) => void;
}) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ identifier?: string; code?: string; password?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const codeRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);
  const confirmRef = useRef<InputRef>(null);

  const handleSubmit = async () => {
    setServerError(null);
    setInfo(null);
    const next = {
      identifier: validateIdentifier(identifier),
      code: validateResetCode(code),
      password: validatePassword(password),
      confirm: validateConfirmPassword(password, confirm),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setLoading(true);
    try {
      const res = await authApi.resetPassword(identifier.trim(), code.trim(), password);
      onDone(res.message);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Could not reset your password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setServerError(null);
    const idError = validateIdentifier(identifier);
    if (idError) {
      setErrors((p) => ({ ...p, identifier: idError }));
      return;
    }
    setResending(true);
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      setInfo(res.dev_reset_code ? `New code (development build only): ${res.dev_reset_code}` : 'A new code has been sent.');
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Could not send a new code. Please try again.');
    } finally {
      setResending(false);
    }
  };

  const checklist = passwordChecklist(password);

  return (
    <AuthLayout title="Reset password" subtitle="Enter the code we sent" onBack={onBack}>
      {serverError ? <StatusBanner tone="error" message={serverError} /> : null}
      {info ? <StatusBanner tone="info" message={info} /> : null}
      {devCode ? (
        <StatusBanner tone="info" message={`Development build: your code is ${devCode}. It is never shown in production.`} />
      ) : null}

      <View style={styles.form}>
        <InputField
          label="Email or mobile number"
          value={identifier}
          onChangeText={(v) => {
            setIdentifier(v);
            setErrors((p) => ({ ...p, identifier: undefined }));
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitField={() => codeRef.current?.focus()}
          error={errors.identifier}
        />
        <InputField
          ref={codeRef}
          label="6-digit code"
          value={code}
          onChangeText={(v) => {
            setCode(v.replace(/\D/g, '').slice(0, 6));
            setErrors((p) => ({ ...p, code: undefined }));
          }}
          placeholder="••••••"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={6}
          returnKeyType="next"
          onSubmitField={() => passwordRef.current?.focus()}
          error={errors.code}
          hint="The code expires in 15 minutes and can be used once."
        />
        <Pressable onPress={resend} disabled={resending} accessibilityRole="button" style={styles.resend} hitSlop={8}>
          <Ionicons name="refresh-outline" size={14} color={colors.primary} />
          <AppText variant="smallBold" style={styles.resendText}>
            {resending ? 'Sending…' : 'Resend code'}
          </AppText>
        </Pressable>

        <PasswordField
          ref={passwordRef}
          label="New password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setErrors((p) => ({ ...p, password: undefined }));
          }}
          placeholder="Create a new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitField={() => confirmRef.current?.focus()}
          error={errors.password}
        />
        <View style={styles.checklist}>
          {checklist.map((item) => (
            <View key={item.label} style={styles.checkItem}>
              <Ionicons
                name={item.met ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={item.met ? colors.success : colors.textMuted}
              />
              <AppText variant="caption" style={[styles.checkText, item.met && { color: colors.success }]}>
                {item.label}
              </AppText>
            </View>
          ))}
        </View>
        <PasswordField
          ref={confirmRef}
          label="Confirm new password"
          value={confirm}
          onChangeText={(v) => {
            setConfirm(v);
            setErrors((p) => ({ ...p, confirm: undefined }));
          }}
          placeholder="Re-enter the new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitField={handleSubmit}
          error={errors.confirm}
        />

        <Button title="Reset password" onPress={handleSubmit} size="large" fullWidth loading={loading} icon="key-outline" />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  resend: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', marginTop: -spacing.sm },
  resendText: { color: colors.primary },
  checklist: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: -spacing.sm, paddingHorizontal: 2 },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  checkText: { color: colors.textMuted },
});
