import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { useSchemeChanges } from '../../hooks/useSchemeChanges';
import type {
  ImpactSeverity,
  SchemeChangeDetail,
  SchemeChangeImpact,
  SchemeChangeUpdate,
} from '../../services/changeApi';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

type ViewMode = 'alerts' | 'all';
type SeverityFilter = 'All' | ImpactSeverity;

const severityMeta: Record<ImpactSeverity, { label: string; tone: BadgeTone; icon: keyof typeof Ionicons.glyphMap }> = {
  high: { label: 'High impact', tone: 'danger', icon: 'alert-circle' },
  medium: { label: 'Medium impact', tone: 'warning', icon: 'warning' },
  low: { label: 'Low impact', tone: 'primary', icon: 'information-circle' },
};

const changeTypeLabel: Record<string, string> = {
  eligibility: 'Eligibility',
  benefits: 'Benefits',
  deadline: 'Deadline',
  documents: 'Documents',
};

function formatDay(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function DiffList({ changes }: { changes: SchemeChangeDetail[] }) {
  return (
    <View style={styles.diffList}>
      <AppText variant="overline" style={styles.blockLabel}>
        WHAT CHANGED
      </AppText>
      {changes.map((change, index) => (
        <View key={`${change.field}-${index}`} style={styles.diffItem}>
          <AppText variant="smallBold" style={styles.diffLabel}>
            {change.label}
          </AppText>
          <View style={styles.diffRow}>
            <Ionicons name="arrow-undo-outline" size={13} color={colors.textMuted} />
            <AppText variant="small" style={styles.beforeText}>
              {change.before}
            </AppText>
          </View>
          <View style={styles.diffRow}>
            <Ionicons name="arrow-forward" size={13} color={colors.primary} />
            <AppText variant="smallMedium" style={styles.afterText}>
              {change.after}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

function SourceFooter({
  sourceLabel,
  sourceUrl,
  lastVerified,
}: {
  sourceLabel: string;
  sourceUrl: string;
  lastVerified: string;
}) {
  return (
    <View style={styles.sourceFooter}>
      <Ionicons name="link-outline" size={13} color={colors.textMuted} />
      <AppText variant="caption" style={styles.sourceText} numberOfLines={2}>
        {sourceLabel} · Verified {formatDay(lastVerified)} · Confirm on {sourceUrl.replace(/^https?:\/\//, '')}
      </AppText>
    </View>
  );
}

function ImpactCard({
  item,
  expanded,
  onToggle,
  onMarkRead,
  onDismiss,
  onOpenScheme,
}: {
  item: SchemeChangeImpact;
  expanded: boolean;
  onToggle: () => void;
  onMarkRead: () => void;
  onDismiss: () => void;
  onOpenScheme: () => void;
}) {
  const meta = severityMeta[item.severity];
  const unread = item.status === 'unread';

  return (
    <Card style={[styles.card, unread && styles.unreadCard]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.cardHead}
      >
        <View style={styles.cardHeadTop}>
          <Badge label={meta.label} tone={meta.tone} icon={meta.icon} />
          <Badge label="SIMULATED" tone="gold" />
          {unread ? <View style={styles.unreadDot} /> : null}
        </View>
        <AppText variant="overline" style={styles.schemeLabel}>
          {item.schemeTitle.toUpperCase()}
        </AppText>
        <AppText variant="heading" style={styles.cardTitle}>
          {item.title}
        </AppText>
        <AppText variant="small" style={styles.summary}>
          {item.summary}
        </AppText>
        <View style={styles.cardFootRow}>
          <AppText variant="caption" style={styles.published}>
            Sample update · {formatDay(item.publishedAt)}
          </AppText>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.expanded}>
          <View style={styles.divider} />
          <View style={styles.block}>
            <AppText variant="overline" style={styles.blockLabel}>
              WHY THIS MATTERS FOR YOU
            </AppText>
            {item.reasons.map((reason, index) => (
              <View key={index} style={styles.reasonRow}>
                <Ionicons name="ellipse" size={6} color={colors.accentDark} style={styles.reasonBullet} />
                <AppText variant="small" style={styles.reasonText}>
                  {reason}
                </AppText>
              </View>
            ))}
          </View>

          <DiffList changes={item.changes} />

          <View style={styles.actionBox}>
            <Ionicons name="compass-outline" size={16} color={colors.primary} />
            <View style={styles.actionBoxText}>
              <AppText variant="overline" style={styles.blockLabel}>
                SUGGESTED NEXT STEP
              </AppText>
              <AppText variant="smallMedium" style={styles.actionText}>
                {item.nextAction}
              </AppText>
              {item.officialHelp ? (
                <AppText variant="caption" style={styles.helpText}>
                  Official help: {item.officialHelp}
                </AppText>
              ) : null}
            </View>
          </View>

          <SourceFooter
            sourceLabel={item.officialSourceLabel}
            sourceUrl={item.officialUrl}
            lastVerified={item.lastVerified}
          />
          <AppText variant="caption" style={styles.disclaimer}>
            {item.disclaimer}
          </AppText>

          <View style={styles.cardActions}>
            <Button title="View scheme" icon="open-outline" onPress={onOpenScheme} size="medium" />
            {unread ? (
              <TextButton title="Mark read" icon="checkmark-circle-outline" onPress={onMarkRead} />
            ) : (
              <TextButton title="Dismiss" icon="close-circle-outline" color={colors.textMuted} onPress={onDismiss} />
            )}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

function UpdateCard({
  update,
  affectsYou,
  onOpenScheme,
}: {
  update: SchemeChangeUpdate;
  affectsYou: boolean;
  onOpenScheme: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Card style={styles.card}>
      <Pressable onPress={() => setExpanded((v) => !v)} accessibilityRole="button" style={styles.cardHead}>
        <View style={styles.cardHeadTop}>
          {update.changeTypes.map((type) => (
            <Badge key={type} label={changeTypeLabel[type] ?? type} tone="navy" />
          ))}
          <Badge label="SIMULATED" tone="gold" />
          {affectsYou ? <Badge label="Affects you" tone="success" icon="sparkles" /> : null}
        </View>
        <AppText variant="overline" style={styles.schemeLabel}>
          {update.schemeId.replace(/-/g, ' ').toUpperCase()}
        </AppText>
        <AppText variant="heading" style={styles.cardTitle}>
          {update.title}
        </AppText>
        <AppText variant="small" style={styles.summary}>
          {update.summary}
        </AppText>
        <View style={styles.cardFootRow}>
          <AppText variant="caption" style={styles.published}>
            Effective {formatDay(update.effectiveDate)}
          </AppText>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
        </View>
      </Pressable>
      {expanded ? (
        <View style={styles.expanded}>
          <DiffList changes={update.changes} />
          <View style={styles.actionBox}>
            <Ionicons name="compass-outline" size={16} color={colors.primary} />
            <View style={styles.actionBoxText}>
              <AppText variant="overline" style={styles.blockLabel}>
                SUGGESTED NEXT STEP
              </AppText>
              <AppText variant="smallMedium" style={styles.actionText}>
                {update.suggestedNextAction}
              </AppText>
            </View>
          </View>
          <SourceFooter
            sourceLabel={update.sourceLabel}
            sourceUrl={update.sourceUrl}
            lastVerified={update.lastVerified}
          />
          <Button title="View scheme" icon="open-outline" onPress={onOpenScheme} style={styles.cardActionsButton} />
        </View>
      ) : null}
    </Card>
  );
}

/** Feature 7: Scheme Change Impact Detector — sample updates, personal impact and next steps. */
export default function SchemeChangesScreen() {
  const navigation = useNavigation<any>();
  const changes = useSchemeChanges({ reloadOnFocus: true });
  const [mode, setMode] = useState<ViewMode>('alerts');
  const [severity, setSeverity] = useState<SeverityFilter>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const notice = changes.impact?.noticeBanner ?? changes.catalogue?.notice;
  const affectedUpdateIds = new Set(changes.items.map((i) => i.updateId));
  const filteredAlerts = changes.items.filter(
    (item) => severity === 'All' || item.severity === severity,
  );
  const catalogue = changes.catalogue?.items ?? [];

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen scroll maxWidth={900} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Scheme changes"
        subtitle={`${changes.unreadCount} unread change alert${changes.unreadCount === 1 ? '' : 's'}`}
        rightAccessory={
          <TextButton
            title={changes.refreshing ? 'Checking…' : 'Check now'}
            icon="refresh-outline"
            onPress={() => void changes.refresh()}
          />
        }
      />

      {notice ? <StatusBanner tone="info" message={notice} /> : null}

      {changes.impact && !changes.impact.matchingEnabled ? (
        <Card style={styles.consentCard}>
          <View style={styles.consentIcon}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.consentText}>
            <AppText variant="smallBold" style={styles.consentTitle}>
              Personalised impact needs portfolio consent
            </AppText>
            <AppText variant="small" style={styles.consentBody}>
              {changes.impact.notice}
            </AppText>
          </View>
          <Button
            title="Enable scheme matching"
            icon="arrow-forward"
            onPress={() => navigation.navigate('PortfolioConsent', { purpose: 'scheme_matching' })}
            size="medium"
          />
        </Card>
      ) : null}

      <View style={styles.filterRow}>
        <FilterChip
          label={`Affecting you (${changes.items.length})`}
          selected={mode === 'alerts'}
          onPress={() => setMode('alerts')}
        />
        <FilterChip
          label={`All sample updates (${catalogue.length})`}
          selected={mode === 'all'}
          onPress={() => setMode('all')}
        />
      </View>

      {mode === 'alerts' ? (
        <>
          {changes.impact?.notice ? (
            <AppText variant="caption" style={styles.noticeText}>
              {changes.impact.notice}
            </AppText>
          ) : null}
          <View style={styles.filterRow}>
            {(['All', 'high', 'medium', 'low'] as SeverityFilter[]).map((level) => (
              <FilterChip
                key={level}
                label={level === 'All' ? 'All impacts' : severityMeta[level].label}
                selected={severity === level}
                onPress={() => setSeverity(level)}
              />
            ))}
          </View>
          {changes.items.length > 0 ? (
            <View style={styles.row}>
              <TextButton
                title="Mark all read"
                icon="checkmark-done-outline"
                onPress={() => void changes.markAllRead()}
              />
            </View>
          ) : null}
        </>
      ) : null}

      {changes.loading ? (
        <LoadingState label="Checking scheme updates against your profile" />
      ) : changes.error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load scheme updates"
          description={changes.error}
          actionLabel="Try again"
          onAction={() => void changes.reload()}
        />
      ) : mode === 'alerts' ? (
        !changes.impact?.matchingEnabled ? (
          <EmptyState
            icon="shield-checkmark-outline"
            title="No personalised alerts yet"
            description="Enable scheme matching consent to see which sample scheme changes affect your portfolio. You can still browse all sample updates."
            actionLabel="See all sample updates"
            onAction={() => setMode('all')}
          />
        ) : filteredAlerts.length === 0 ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title={changes.items.length === 0 ? 'No changes affect you right now' : 'No alerts at this severity'}
            description={
              changes.items.length === 0
                ? 'None of the sample scheme updates match your current portfolio. Check back after updating your profile.'
                : 'Try another severity filter or view all sample updates.'
            }
            actionLabel="See all sample updates"
            onAction={() => setMode('all')}
          />
        ) : (
          <View style={styles.list}>
            {filteredAlerts.map((item) => (
              <ImpactCard
                key={item.id}
                item={item}
                expanded={expandedId === item.id}
                onToggle={() => {
                  const next = expandedId === item.id ? null : item.id;
                  setExpandedId(next);
                  if (next && item.status === 'unread' && busyId !== item.id) {
                    void run(item.id, () => changes.markRead(item.id));
                  }
                }}
                onMarkRead={() => void run(item.id, () => changes.markRead(item.id))}
                onDismiss={() => {
                  if (expandedId === item.id) setExpandedId(null);
                  void run(item.id, () => changes.dismiss(item.id));
                }}
                onOpenScheme={() => navigation.navigate('SchemeDetail', { schemeId: item.schemeId })}
              />
            ))}
          </View>
        )
      ) : catalogue.length === 0 ? (
        <EmptyState
          icon="refresh-outline"
          title="No sample updates available"
          description="The monitoring feed has no updates to show right now."
          actionLabel="Retry"
          onAction={() => void changes.reload()}
        />
      ) : (
        <View style={styles.list}>
          {catalogue.map((update) => (
            <UpdateCard
              key={update.id}
              update={update}
              affectsYou={affectedUpdateIds.has(update.id)}
              onOpenScheme={() => navigation.navigate('SchemeDetail', { schemeId: update.schemeId })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.md,
  },
  consentCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  consentIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: { gap: 4 },
  consentTitle: { color: colors.text },
  consentBody: { color: colors.textSecondary },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  noticeText: { color: colors.textMuted },
  row: { alignItems: 'flex-start' },
  list: { gap: spacing.md },
  card: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: colors.accent },
  cardHead: { gap: 6 },
  cardHeadTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accent,
    marginLeft: 2,
  },
  schemeLabel: { color: colors.primary, marginTop: 4 },
  cardTitle: { color: colors.text },
  summary: { color: colors.textSecondary },
  cardFootRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  published: { color: colors.textMuted },
  expanded: { paddingTop: spacing.sm, gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  block: { gap: 6 },
  blockLabel: { color: colors.textMuted },
  reasonRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  reasonBullet: { marginTop: 7 },
  reasonText: { color: colors.text, flex: 1 },
  diffList: { gap: spacing.sm },
  diffItem: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: 4,
  },
  diffLabel: { color: colors.text },
  diffRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  beforeText: { color: colors.textMuted, textDecorationLine: 'line-through', flex: 1 },
  afterText: { color: colors.primaryDark, flex: 1 },
  actionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  actionBoxText: { flex: 1, gap: 4 },
  actionText: { color: colors.text },
  helpText: { color: colors.textSecondary },
  sourceFooter: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  sourceText: { color: colors.textMuted, flex: 1 },
  disclaimer: { color: colors.textMuted },
  cardActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  cardActionsButton: { alignSelf: 'flex-start' },
});
