import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/ui/Button';
import { InputField, InputRef, PasswordField } from '../../components/ui/InputField';
import { SelectField } from '../../components/ui/SelectField';
import { CheckboxRow } from '../../components/ui/CheckboxRow';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { AppText } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/apiClient';
import { INDIAN_STATES_AND_UTS } from '../../data/locations';
import {
  passwordChecklist,
  validateConfirmPassword,
  validateDistrict,
  validateEmail,
  validateFullName,
  validateMobile,
  validatePassword,
  validateState,
} from '../../utils/validation';

type FormKey = 'fullName' | 'email' | 'mobile' | 'state' | 'district' | 'password' | 'confirmPassword' | 'terms' | 'privacy';
type Errors = Partial<Record<FormKey, string>>;

const SERVER_FIELD_MAP: Record<string, FormKey> = {
  full_name: 'fullName',
  email: 'email',
  mobile: 'mobile',
  state: 'state',
  district: 'district',
  password: 'password',
  accept_terms: 'terms',
  accept_privacy: 'privacy',
};

/** Registration: collects the portfolio basics, validates each field, and creates the account on the server. */
export default function RegisterScreen({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    state: '',
    district: '',
    password: '',
    confirmPassword: '',
  });
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const emailRef = useRef<InputRef>(null);
  const mobileRef = useRef<InputRef>(null);
  const districtRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);
  const confirmRef = useRef<InputRef>(null);

  const update = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setServerError(null);
  };

  const validate = (): boolean => {
    const next: Errors = {
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      mobile: validateMobile(form.mobile),
      state: validateState(form.state),
      district: validateDistrict(form.district),
      password: validatePassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
      terms: terms ? undefined : 'Please accept the Terms of Use to continue.',
      privacy: privacy ? undefined : 'Please accept the Privacy Policy to continue.',
    };
    // Drop empty entries.
    (Object.keys(next) as FormKey[]).forEach((k) => next[k] === undefined && delete next[k]);
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError(null);
    if (!validate()) {
      setServerError('Please correct the highlighted fields.');
      return;
    }
    setLoading(true);
    try {
      await auth.register({
        full_name: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        mobile: form.mobile.replace(/\D/g, ''),
        password: form.password,
        state: form.state,
        district: form.district.trim(),
        accept_terms: terms,
        accept_privacy: privacy,
      });
      // Navigation moves to the onboarding introduction once the session is established.
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
        if (error.details) {
          const mapped: Errors = {};
          Object.entries(error.details).forEach(([field, msg]) => {
            const key = SERVER_FIELD_MAP[field];
            if (key) mapped[key] = msg;
          });
          setErrors((prev) => ({ ...prev, ...mapped }));
        }
      } else {
        setServerError('Could not create your profile. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const checklist = passwordChecklist(form.password);

  return (
    <AuthLayout title="Create your profile" subtitle="One profile. Many opportunities." onBack={onBack}>
      <Card style={styles.notice}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
        <AppText variant="caption" style={styles.noticeText}>
          Your details are used only to match schemes. No OTP, banking PIN or sensitive document is requested here.
        </AppText>
      </Card>

      {serverError ? <StatusBanner tone="error" message={serverError} /> : null}

      <View style={styles.form}>
        <InputField
          label="Full name"
          value={form.fullName}
          onChangeText={(v) => update('fullName', v)}
          placeholder="As per your Aadhaar"
          autoCapitalize="words"
          textContentType="name"
          returnKeyType="next"
          onSubmitField={() => emailRef.current?.focus()}
          error={errors.fullName}
        />
        <InputField
          ref={emailRef}
          label="Email address"
          value={form.email}
          onChangeText={(v) => update('email', v)}
          placeholder="name@example.in"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitField={() => mobileRef.current?.focus()}
          error={errors.email}
        />
        <InputField
          ref={mobileRef}
          label="Mobile number"
          value={form.mobile}
          onChangeText={(v) => update('mobile', v)}
          placeholder="10-digit mobile number"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          maxLength={16}
          returnKeyType="done"
          error={errors.mobile}
          hint="Indian mobile number starting with 6-9."
        />
        <SelectField
          label="State or union territory"
          value={form.state}
          options={INDIAN_STATES_AND_UTS}
          placeholder="Select your state"
          onChange={(v) => {
            update('state', v);
            districtRef.current?.focus();
          }}
          error={errors.state}
        />
        <InputField
          ref={districtRef}
          label="District"
          value={form.district}
          onChangeText={(v) => update('district', v)}
          placeholder="e.g. Pune"
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitField={() => passwordRef.current?.focus()}
          error={errors.district}
        />
        <PasswordField
          ref={passwordRef}
          label="Password"
          value={form.password}
          onChangeText={(v) => update('password', v)}
          placeholder="Create a secure password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitField={() => confirmRef.current?.focus()}
          error={errors.password}
        />
        <View style={styles.checklist} accessibilityLabel="Password requirements">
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
          label="Confirm password"
          value={form.confirmPassword}
          onChangeText={(v) => update('confirmPassword', v)}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitField={handleSubmit}
          error={errors.confirmPassword}
        />

        <View style={styles.consents}>
          <CheckboxRow
            checked={terms}
            onChange={(next) => {
              setTerms(next);
              setErrors((p) => ({ ...p, terms: undefined }));
            }}
            error={errors.terms}
          >
            I agree to the <AppText variant="smallBold" style={styles.link}>Terms of Use</AppText>.
          </CheckboxRow>
          <CheckboxRow
            checked={privacy}
            onChange={(next) => {
              setPrivacy(next);
              setErrors((p) => ({ ...p, privacy: undefined }));
            }}
            error={errors.privacy}
          >
            I have read the <AppText variant="smallBold" style={styles.link}>Privacy Policy</AppText> and consent to
            my details being stored and used to match government schemes.
          </CheckboxRow>
        </View>

        <Button
          title="Create Profile"
          onPress={handleSubmit}
          size="large"
          fullWidth
          loading={loading}
          icon="person-add-outline"
        />

        <View style={styles.signInRow}>
          <AppText variant="small" style={styles.signInText}>
            Already have an account?
          </AppText>
          <AppText variant="smallBold" style={styles.signInAction} onPress={onBack} accessibilityRole="button">
            Sign in
          </AppText>
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  noticeText: {
    color: colors.textSecondary,
    flex: 1,
  },
  form: {
    gap: spacing.lg,
  },
  checklist: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: -spacing.sm,
    paddingHorizontal: 2,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  checkText: {
    color: colors.textMuted,
  },
  consents: {
    gap: spacing.sm,
  },
  link: {
    color: colors.primary,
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
