import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

export type SelectOption = string | { value: string; label: string };

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
}

/** Searchable picker presented as a bottom sheet. Works the same on Android and iOS. */
export function SelectField({ label, value, options, onChange, placeholder, error, hint }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const normalized = useMemo(
    () => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    [options],
  );
  const selectedLabel = normalized.find((o) => o.value === value)?.label ?? value;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? normalized.filter((o) => o.label.toLowerCase().includes(q)) : normalized;
  }, [normalized, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={styles.container}>
      <AppText variant="smallMedium" style={styles.label}>
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityValue={{ text: selectedLabel || placeholder }}
        style={[styles.trigger, error ? styles.triggerError : null]}
      >
        <AppText variant="body" style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {selectedLabel || placeholder || 'Select'}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <AppText variant="caption" style={styles.error}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" style={styles.hint}>
          {hint}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <Pressable style={styles.overlay} onPress={close} accessibilityLabel="Close list" />
        <View style={styles.sheet}>
          <AppText variant="subtitle" style={styles.sheetTitle}>
            {label}
          </AppText>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor={colors.textMuted}
              style={styles.search}
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel={`Search ${label.toLowerCase()}`}
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => {
              const selected = item.value === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [styles.option, pressed && { opacity: 0.6 }]}
                >
                  <AppText variant="bodyMedium" style={[styles.optionText, selected && { color: colors.primary }]}>
                    {item.label}
                  </AppText>
                  {selected ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <AppText variant="small" style={styles.empty}>
                No matches found.
              </AppText>
            }
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  label: { color: colors.text, marginBottom: 6, marginLeft: 2 },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  triggerError: { borderColor: colors.danger },
  value: { color: colors.text, flex: 1, marginRight: spacing.sm },
  placeholder: { color: colors.textMuted },
  error: { color: colors.danger, marginTop: 6, marginLeft: 2 },
  hint: { color: colors.textMuted, marginTop: 6, marginLeft: 2 },
  overlay: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    padding: spacing.xl,
    maxHeight: '75%',
  },
  sheetTitle: { color: colors.secondary, marginBottom: spacing.md },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    marginBottom: spacing.sm,
  },
  search: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 10 },
  list: { flexGrow: 0 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { color: colors.text, flex: 1 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.lg },
});
