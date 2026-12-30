import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/ui/Button';
import { InputField, PasswordField } from '../../components/ui/InputField';
import { AppText } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Logo } from '../../components/brand/Logo';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useAuth } from '../../hooks/useAuth';

type Errors = {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  agree?: string;
};

/** Registration screen with step-friendly validation and consent toggle. */
export default function RegisterScreen({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next: Errors = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Please enter your full name.';
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) next.phone = 'Mobile number must be 10 digits.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Please enter a valid email address.';
    if (form.password.length < 4) next.password = 'Password must be at least 4 characters.';
    if (!agreed) next.agree = 'Please accept the terms to continue.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      auth.signUp({ phone: form.phone, fullName: form.fullName });
    }, 900);
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Create your profile" subtitle="One profile. Many opportunities." />

      <View style={styles.brandRow}>
        <Logo size={48} variant="badge" />
        <AppText variant="overline" style={styles.eyebrow}>
          START WITH ONE PROFILE
        </AppText>
      </View>

      <Card style={styles.notice}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
        <AppText variant="caption" style={styles.noticeText}>
          Your details are used only to match schemes. No OTP, banking PIN or sensitive document is requested here.
        </AppText>
      </Card>

      <View style={styles.form}>
        <InputField
          label="Full name"
          value={form.fullName}
          onChangeText={(value) => update('fullName', value)}
          placeholder="As per your Aadhaar"
          error={errors.fullName}
        />
        <InputField
          label="Mobile number"
          value={form.phone}
          onChangeText={(value) => update('phone', value)}
          placeholder="10-digit mobile number"
          keyboardType="number-pad"
          maxLength={10}
          error={errors.phone}
        />
        <InputField
          label="Email address"
          value={form.email}
          onChangeText={(value) => update('email', value)}
          placeholder="name@example.in"
          keyboardType="email-address"
          autoCapitalize="none"
          error={errors.email}
        />
        <PasswordField
          label="Create password"
          value={form.password}
          onChangeText={(value) => update('password', value)}
          placeholder="Create a secure password"
          error={errors.password}
        />

        <Pressable
          onPress={() => {
            const next = !agreed;
            setAgreed(next);
            setErrors((prev) => ({ ...prev, agree: undefined }));
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          style={({ pressed }) => [styles.consent, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
          <AppText variant="small" style={styles.consentText}>
            I agree to the Terms of Use and Privacy Policy, and I consent to scheme matching based on my profile.
          </AppText>
        </Pressable>
        {errors.agree ? <AppText variant="caption" style={styles.error}>{errors.agree}</AppText> : null}

        <Button title="Create Profile" onPress={handleSubmit} size="large" fullWidth loading={loading} icon="person-add-outline" />

        <Pressable onPress={onBack} accessibilityRole="button" style={styles.signInRow}>
          <AppText variant="small" style={styles.signInText}>
            Already have an account?
          </AppText>
          <AppText variant="smallBold" style={styles.signInAction}>
            Sign in
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxxl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  eyebrow: {
    color: colors.accent,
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
  consent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    padding: spacing.md,
  },
  consentText: {
    color: colors.textSecondary,
    flex: 1,
  },
  error: {
    color: colors.danger,
    marginLeft: 4,
  },
  signInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  signInText: {
    color: colors.textSecondary,
  },
  signInAction: {
    color: colors.primary,
  },
});
