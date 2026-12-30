import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InputField } from '../ui/InputField';
import { SelectField } from '../ui/SelectField';
import { AppText } from '../ui/Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import { RELATION_OPTIONS } from '../../data/portfolioSchema';

export type MemberDraft = { relation: string; age: string; is_dependent: boolean };
export const MAX_MEMBERS = 20;

/** Optional list of household members. Nothing is required here. */
export function FamilyMembersEditor({
  members,
  errors,
  onChange,
}: {
  members: MemberDraft[];
  errors: Record<string, string>;
  onChange: (next: MemberDraft[]) => void;
}) {
  const update = (index: number, patch: Partial<MemberDraft>) =>
    onChange(members.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  return (
    <View style={styles.wrap}>
      <AppText variant="smallBold" style={styles.title}>
        Family members (optional)
      </AppText>
      <AppText variant="caption" style={styles.hint}>
        List only the people your schemes need to know about. You can skip this entirely.
      </AppText>

      {members.map((member, index) => (
        <View key={index} style={styles.member}>
          <View style={styles.memberHead}>
            <AppText variant="smallBold" style={styles.memberTitle}>
              Member {index + 1}
            </AppText>
            <Pressable
              onPress={() => onChange(members.filter((_, i) => i !== index))}
              accessibilityRole="button"
              accessibilityLabel={`Remove member ${index + 1}`}
              hitSlop={10}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
          <SelectField
            label="Relation"
            value={member.relation}
            options={RELATION_OPTIONS}
            placeholder="Select relation"
            onChange={(relation) => update(index, { relation })}
            error={errors[`members.${index}.relation`]}
          />
          <InputField
            label="Age (optional)"
            value={member.age}
            onChangeText={(age) => update(index, { age: age.replace(/\D/g, '').slice(0, 3) })}
            keyboardType="number-pad"
            maxLength={3}
            error={errors[`members.${index}.age`]}
          />
          <Pressable
            onPress={() => update(index, { is_dependent: !member.is_dependent })}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: member.is_dependent }}
            style={styles.checkRow}
          >
            <Ionicons name={member.is_dependent ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
            <AppText variant="small" style={styles.checkText}>
              Depends on my family income
            </AppText>
          </Pressable>
        </View>
      ))}

      <Pressable
        onPress={() => onChange([...members, { relation: '', age: '', is_dependent: true }])}
        disabled={members.length >= MAX_MEMBERS}
        accessibilityRole="button"
        style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }, members.length >= MAX_MEMBERS && { opacity: 0.4 }]}
      >
        <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
        <AppText variant="smallBold" style={styles.addText}>
          Add family member
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  title: { color: colors.text },
  hint: { color: colors.textMuted },
  member: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
  },
  memberHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberTitle: { color: colors.secondary },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkText: { color: colors.textSecondary },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  addText: { color: colors.primary },
});
