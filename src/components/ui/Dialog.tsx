import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { Button } from './Button';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  tone?: 'danger' | 'primary';
  icon?: keyof typeof Ionicons.glyphMap;
}

/** Bottom-aligned confirmation modal with accessible labels. */
export function Dialog({
  visible,
  onClose,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  tone = 'primary',
  icon,
}: DialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Dismiss dialog">
        <Pressable
          style={styles.sheet}
          onPress={(event) => event.stopPropagation()}
          accessibilityRole="alert"
          accessibilityLabel={title}
        >
          <View style={styles.header}>
            <View
              style={[styles.iconWrap, { backgroundColor: tone === 'danger' ? colors.dangerSoft : colors.primarySoft }]}
            >
              <Ionicons
                name={icon ?? (tone === 'danger' ? 'alert-circle' : 'information-circle')}
                size={22}
                color={tone === 'danger' ? colors.danger : colors.primary}
              />
            </View>
            <AppText variant="title" style={styles.title}>
              {title}
            </AppText>
          </View>
          {description ? (
            <AppText variant="body" style={styles.description}>
              {description}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <Button variant="secondary" title={cancelLabel} onPress={onClose} style={styles.action} />
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              title={confirmLabel}
              onPress={onConfirm}
              style={styles.action}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    padding: spacing.xl,
    ...shadows.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  title: {
    flex: 1,
  },
  description: {
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
});
