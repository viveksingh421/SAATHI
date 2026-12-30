import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { InputField } from '../../components/ui/InputField';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { sampleProfile } from '../../data/notifications';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

type FormState = {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email: string;
  state: string;
  district: string;
  category: string;
  annualIncome: string;
  education: string;
  occupation: string;
};

const initialForm: FormState = {
  fullName: sampleProfile.fullName,
  dateOfBirth: sampleProfile.dateOfBirth,
  gender: sampleProfile.gender,
  phone: sampleProfile.phone,
  email: sampleProfile.email,
  state: sampleProfile.state,
  district: sampleProfile.district,
  category: sampleProfile.category,
  annualIncome: sampleProfile.annualIncome,
  education: sampleProfile.education,
  occupation: sampleProfile.occupation,
};

/** Profile edit form with sections, save confirmation and field count tracking. */
export default function ProfileEditScreen({ onSaved }: { onSaved?: () => void }) {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const filledCount = Object.values(form).filter((value) => value.trim().length > 0).length;

  const handleSave = () => {
    const next: Record<string, string> = {};
    if (!form.fullName.trim()) next.fullName = 'Full name is required.';
    if (!form.phone.trim()) next.phone = 'Phone is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setDialogOpen(true);
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Edit Profile" subtitle={`${filledCount} of ${Object.keys(form).length} fields filled`} />

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          PERSONAL INFORMATION
        </AppText>
        <Card style={styles.card}>
          <InputField
            label="Full name"
            value={form.fullName}
            onChangeText={(value) => update('fullName', value)}
            error={errors.fullName}
          />
          <View style={styles.gap} />
          <InputField
            label="Date of birth"
            value={form.dateOfBirth}
            onChangeText={(value) => update('dateOfBirth', value)}
            keyboardType="numeric"
          />
          <View style={styles.gap} />
          <InputField label="Gender" value={form.gender} onChangeText={(value) => update('gender', value)} />
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          CONTACT
        </AppText>
        <Card style={styles.card}>
          <InputField
            label="Mobile number"
            value={form.phone}
            onChangeText={(value) => update('phone', value)}
            keyboardType="number-pad"
            maxLength={10}
            error={errors.phone}
          />
          <View style={styles.gap} />
          <InputField
            label="Email address"
            value={form.email}
            onChangeText={(value) => update('email', value)}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          ADDRESS & CATEGORY
        </AppText>
        <Card style={styles.card}>
          <InputField label="State" value={form.state} onChangeText={(value) => update('state', value)} />
          <View style={styles.gap} />
          <InputField label="District" value={form.district} onChangeText={(value) => update('district', value)} />
          <View style={styles.gap} />
          <InputField label="Category" value={form.category} onChangeText={(value) => update('category', value)} />
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          ELIGIBILITY DETAILS
        </AppText>
        <Card style={styles.card}>
          <InputField
            label="Annual income"
            value={form.annualIncome}
            onChangeText={(value) => update('annualIncome', value)}
            keyboardType="numeric"
          />
          <View style={styles.gap} />
          <InputField label="Education" value={form.education} onChangeText={(value) => update('education', value)} />
          <View style={styles.gap} />
          <InputField label="Occupation" value={form.occupation} onChangeText={(value) => update('occupation', value)} />
        </Card>
      </View>

      <View style={styles.note}>
        <Badge label="Privacy" tone="primary" icon="shield-checkmark-outline" />
        <AppText variant="caption" style={styles.noteText}>
          Changes update your scheme matching. No banking PIN or OTP is requested anywhere in this app.
        </AppText>
      </View>

      <View style={styles.actions}>
        <Button title="Save profile changes" onPress={handleSave} size="large" fullWidth icon="checkmark-circle-outline" />
        <Button title="Discard changes" onPress={() => onSaved?.()} variant="secondary" fullWidth icon="refresh-outline" />
      </View>

      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Profile updated"
        description="Your profile changes are saved locally for this build. Backend sync is not connected yet."
        confirmLabel="Done"
        cancelLabel="Continue editing"
        onConfirm={() => {
          setDialogOpen(false);
          onSaved?.();
        }}
        icon="checkmark-circle"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
    marginLeft: 2,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  gap: {
    height: 1,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
  },
  noteText: {
    color: colors.textSecondary,
    flex: 1,
  },
  actions: {
    gap: spacing.md,
  },
});
