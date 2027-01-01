import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { CheckboxRow } from '../../components/ui/CheckboxRow';
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { FilterChip } from '../../components/ui/FilterChip';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StatTile } from '../../components/ui/StatTile';
import { ExpandablePanel } from '../../components/ui/ExpandablePanel';
import { schemeApi } from '../../services/schemeApi';
import { ledgerApi, type LedgerResponse } from '../../services/ledgerApi';
import { trackingApi, type TrackedPayment } from '../../services/trackingApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function inr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

type HistoryStatus = 'successful' | 'pending';
type HistoryFilter = 'all' | 'successful' | 'pending' | 'failed';

type HistoryRow = {
  key: string;
  source: 'chain' | 'entry';
  amount: number;
  date: string;
  title: string;
  status: HistoryStatus;
  reference?: string | null;
  hash?: string;
  notice?: string;
  paymentId?: string;
};

/**
 * Payment history — fintech-style summary cards, status filters and a readable transaction list,
 * backed by the local simulated hash chain plus self-reported (unverified) entries.
 */
export default function PaymentLedgerScreen() {
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;
  const presetAmount: number | undefined = route.params?.amountInr;

  const [mode, setMode] = useState<'chain' | 'payments'>('chain');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [payments, setPayments] = useState<TrackedPayment[]>([]);

  const [schemeId, setSchemeId] = useState(presetSchemeId ?? '');
  const [amount, setAmount] = useState(presetAmount ? String(presetAmount) : '');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogue, chain, entries] = await Promise.all([
        schemeApi.list({}),
        ledgerApi.list(),
        trackingApi.listPayments(),
      ]);
      setSchemes(catalogue.items);
      setLedger(chain);
      setPayments(entries.items);
    } catch (e) {
      setError(errorMessage(e, 'Could not load payment history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

  const schemeTitles = useMemo(() => {
    const map = new Map<string, string>();
    schemes.forEach((scheme) => map.set(scheme.id, scheme.shortTitle || scheme.title));
    return map;
  }, [schemes]);

  const history: HistoryRow[] = useMemo(() => {
    const chainRows: HistoryRow[] = (ledger?.items ?? []).map((event) => ({
      key: `chain-${event.id}`,
      source: 'chain',
      amount: event.amountInr,
      date: event.eventDate,
      title: schemeTitles.get(event.schemeId) ?? `Scheme ${event.schemeId}`,
      status: 'successful',
      hash: event.hash,
    }));
    const entryRows: HistoryRow[] = payments.map((item) => ({
      key: `entry-${item.id}`,
      source: 'entry',
      amount: item.amountInr,
      date: item.paidOn,
      title: item.schemeTitle || schemeTitles.get(item.schemeId) || 'Recorded payment',
      status: 'pending',
      reference: item.reference,
      notice: item.notice,
      paymentId: item.id,
    }));
    return [...chainRows, ...entryRows].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [ledger, payments, schemeTitles]);

  const totals = useMemo(() => {
    const successful = history.filter((row) => row.status === 'successful').reduce((sum, row) => sum + row.amount, 0);
    const pending = history.filter((row) => row.status === 'pending').reduce((sum, row) => sum + row.amount, 0);
    return { successful, pending, received: successful + pending };
  }, [history]);

  const counts = useMemo(
    () => ({
      all: history.length,
      successful: history.filter((row) => row.status === 'successful').length,
      pending: history.filter((row) => row.status === 'pending').length,
      failed: 0,
    }),
    [history],
  );

  const visible = useMemo(() => {
    if (filter === 'all') return history;
    if (filter === 'failed') return [];
    return history.filter((row) => row.status === filter);
  }, [filter, history]);

  const validate = (): string | null => {
    if (!schemeId) return 'Choose a scheme first.';
    const value = Number(amount);
    if (!amount.trim() || !Number.isInteger(value) || value < 1 || value > 100_000_000) {
      return 'Enter a whole INR amount between 1 and 10 crore.';
    }
    if (!ISO_DATE.test(eventDate)) return 'Enter the date as YYYY-MM-DD.';
    if (eventDate > new Date().toISOString().slice(0, 10)) return 'Date cannot be in the future.';
    if (!acknowledged) return 'Please confirm this is a simulated demo entry.';
    return null;
  };

  const appendLedgerEvent = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    setFlash(null);
    try {
      await ledgerApi.append({
        scheme_id: schemeId,
        amount_inr: Number(amount),
        event_date: eventDate,
        reference: reference.trim() || null,
        acknowledged_simulated: true,
      });
      setReference('');
      setAcknowledged(false);
      setFlash('Simulated event appended to the local hash chain.');
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not append to the demo chain.'));
    } finally {
      setBusy(false);
    }
  };

  const addPaymentEntry = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    setFlash(null);
    try {
      await trackingApi.createPayment({
        scheme_id: schemeId,
        amount_inr: Number(amount),
        paid_on: eventDate,
        reference: reference.trim() || null,
        note: note.trim() || null,
        acknowledged_simulated: true,
      });
      setReference('');
      setNote('');
      setAcknowledged(false);
      setFlash('Self-reported entry saved (still unverified).');
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not record this payment entry.'));
    } finally {
      setBusy(false);
    }
  };

  const removePayment = async (id: string) => {
    setFlash(null);
    try {
      await trackingApi.deletePayment(id);
      setFlash('Entry removed.');
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this entry.'));
    }
  };

  const statusBadge = (status: HistoryStatus) =>
    status === 'successful' ? (
      <Badge label="Successful" tone="success" icon="checkmark-circle-outline" />
    ) : (
      <Badge label="Pending" tone="warning" icon="time-outline" />
    );

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={980}>
      <ScreenHeader title="Payments" subtitle="Simulated ledger & self-reported entries" />

      {/* Fintech summary */}
      <View style={styles.summaryRow}>
        <StatTile
          label="Total received"
          value={inr(totals.received)}
          tone="emerald"
          icon="wallet-outline"
          caption={`${counts.all} recorded event${counts.all === 1 ? '' : 's'}`}
        />
        <StatTile
          label="Pending"
          value={inr(totals.pending)}
          tone="gold"
          icon="time-outline"
          caption={counts.pending === 0 ? 'Nothing awaiting review' : `${counts.pending} to verify`}
        />
        <StatTile
          label="Successful"
          value={inr(totals.successful)}
          tone="mint"
          icon="shield-checkmark-outline"
          caption={`${counts.successful} chain-verified`}
        />
      </View>

      <View style={styles.demoNote}>
        <Badge label="DEMO" tone="gold" />
        <AppText variant="caption" style={styles.demoNoteText}>
          Amounts below are simulation only — not proof of a bank credit and not an official
          government record.
        </AppText>
      </View>

      <StatusBanner
        tone="info"
        message="SIMULATED LOCAL DEMO: a local SHA-256 hash chain, not a public blockchain. No documents, bank details, Aadhaar numbers or free-text notes are stored on the chain — only a scheme id, amount, date and a one-way hash of an optional reference."
      />

      {/* Filters */}
      <View style={styles.filterRow}>
        {(
          [
            ['all', 'All'],
            ['successful', 'Successful'],
            ['pending', 'Pending'],
            ['failed', 'Failed'],
          ] as [HistoryFilter, string][]
        ).map(([key, label]) => (
          <FilterChip
            key={key}
            label={`${label} (${counts[key]})`}
            selected={filter === key}
            onPress={() => setFilter(key)}
          />
        ))}
      </View>

      {error ? <StatusBanner tone="error" message={error} /> : null}
      {flash ? <StatusBanner tone="success" message={flash} /> : null}

      {/* Chain integrity */}
      <Card style={styles.integrityCard}>
        <View style={styles.integrityHead}>
          <View style={styles.integrityIcon}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
          </View>
          <View style={styles.integrityText}>
            <AppText variant="cardTitle" style={styles.integrityTitle}>
              Local hash chain
            </AppText>
            <AppText variant="caption" style={styles.hint} numberOfLines={3}>
              {ledger?.integrity.valid
                ? `SHA-256 hashes verified across ${ledger.integrity.count} event(s) — internal consistency only.`
                : `Hash linkage failed at event #${ledger?.integrity.brokenAtSequence ?? '?'}. The chain is no longer internally consistent.`}
            </AppText>
          </View>
          <Badge
            label={ledger?.integrity.valid ? 'Intact' : 'Broken'}
            tone={ledger?.integrity.valid ? 'success' : 'danger'}
          />
        </View>
      </Card>

      {/* History */}
      <View style={styles.section}>
        <SectionHeader title="Transaction history" hint="Newest first · tap an entry for details" icon="receipt-outline" />
        {loading ? (
          <LoadingState label="Loading payment history" />
        ) : visible.length === 0 ? (
          <Card style={styles.card}>
            <EmptyState
              icon={filter === 'failed' ? 'alert-circle-outline' : 'wallet-outline'}
              title={
                filter === 'failed'
                  ? 'No failed payments recorded'
                  : filter === 'all'
                    ? 'No payments recorded yet'
                    : `No ${filter} payments`
              }
              description={
                filter === 'failed'
                  ? 'Failed or reversed DBT credits are not part of this simulation. Record a demo entry below to populate the ledger.'
                  : 'Record a clearly labelled demo entry below to see amounts, statuses and hash verification.'
              }
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {visible.map((row) => (
              <View key={row.key} style={styles.row}>
                <View
                  style={[
                    styles.rowIcon,
                    { backgroundColor: row.status === 'successful' ? colors.primarySoft : colors.warningSoft },
                  ]}
                >
                  <Ionicons
                    name={row.status === 'successful' ? 'checkmark' : 'time-outline'}
                    size={16}
                    color={row.status === 'successful' ? colors.primary : colors.warning}
                  />
                </View>

                <View style={styles.rowBody}>
                  <AppText variant="smallBold" style={styles.rowTitle} numberOfLines={2}>
                    {row.title}
                  </AppText>
                  <AppText variant="caption" style={styles.rowMeta} numberOfLines={1}>
                    {row.date} · {row.source === 'chain' ? 'Hash-chain event' : 'Self-reported'}
                  </AppText>
                  {row.hash ? (
                    <AppText variant="caption" style={styles.rowHash} numberOfLines={1}>
                      {shortHash(row.hash)}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.rowRight}>
                  <AppText variant="numberSmall" style={styles.rowAmount} numberOfLines={1} adjustsFontSizeToFit>
                    {inr(row.amount)}
                  </AppText>
                  {statusBadge(row.status)}
                  {row.paymentId ? (
                    <Pressable
                      onPress={() => void removePayment(row.paymentId as string)}
                      accessibilityRole="button"
                      accessibilityLabel="Remove entry"
                      hitSlop={8}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <Ionicons name="trash-outline" size={15} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Record a demo entry */}
      <ExpandablePanel
        title="Record a demo payment"
        subtitle="Append to the simulated chain or save a self-reported entry"
        icon="add-circle-outline"
        badge={<Badge label="DEMO" tone="gold" />}
      >
        <View style={styles.modeRow}>
          <FilterChip
            label={`Simulated chain (${ledger?.chainLength ?? 0})`}
            selected={mode === 'chain'}
            onPress={() => setMode('chain')}
          />
          <FilterChip
            label={`Self-reported (${payments.length})`}
            selected={mode === 'payments'}
            onPress={() => setMode('payments')}
          />
        </View>

        <AppText variant="caption" style={styles.hint}>
          {mode === 'chain'
            ? 'The ledger is append-only — chain events cannot be edited or deleted. Use only an amount and date you already confirmed.'
            : 'These are your own demo notes, clearly marked unverified. Live DBT verification is not connected.'}
        </AppText>

        {schemeOptions.length > 0 ? (
          <SelectField
            label="Scheme"
            value={schemeId}
            options={schemeOptions}
            onChange={setSchemeId}
            placeholder="Choose a scheme"
          />
        ) : null}
        <InputField
          label="Amount (INR)"
          value={amount}
          onChangeText={setAmount}
          placeholder="5000"
          keyboardType="number-pad"
        />
        <InputField
          label="Date (YYYY-MM-DD)"
          value={eventDate}
          onChangeText={setEventDate}
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
        />
        <InputField
          label={mode === 'chain' ? 'Optional reference (stored only as a hash)' : 'Reference (optional)'}
          value={reference}
          onChangeText={setReference}
          placeholder={mode === 'chain' ? 'Bank or portal reference — never an OTP or PIN' : 'Your own reference'}
          maxLength={80}
        />
        {mode === 'payments' ? (
          <InputField
            label="Note (optional, kept off-chain)"
            value={note}
            onChangeText={setNote}
            placeholder="Example: Demo entry from my acknowledgement"
            maxLength={300}
          />
        ) : null}
        <CheckboxRow checked={acknowledged} onChange={setAcknowledged}>
          {mode === 'chain'
            ? 'I understand this is a simulated local demo entry, not a verified bank payment or an official government record.'
            : 'I confirm this is a self-reported demo entry, not a verified bank credit.'}
        </CheckboxRow>
        <Button
          title={mode === 'chain' ? 'Append to demo chain' : 'Save entry'}
          icon={mode === 'chain' ? 'link-outline' : 'wallet-outline'}
          onPress={() => void (mode === 'chain' ? appendLedgerEvent() : addPaymentEntry())}
          loading={busy}
          fullWidth
        />
      </ExpandablePanel>

      <AppText variant="caption" style={styles.footnote}>
        Status mapping: hash-verified chain events show as Successful; self-reported entries show as
        Pending until an official source verifies them. No failed credits exist in this demo.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  pressed: { opacity: 0.6 },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  demoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  demoNoteText: { flex: 1, minWidth: 0, color: colors.accentDark },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  integrityCard: { padding: spacing.md },
  integrityHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  integrityIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    flexShrink: 0,
  },
  integrityText: { flex: 1, minWidth: 0, gap: 2 },
  integrityTitle: { color: colors.text },
  section: { gap: spacing.sm },
  card: { padding: spacing.lg, gap: spacing.md },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    ...shadows.sm,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: colors.text },
  rowMeta: { color: colors.textMuted },
  rowHash: { color: colors.textSecondary, fontFamily: 'monospace' },
  rowRight: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
    maxWidth: '42%',
  },
  rowAmount: { color: colors.text },
  hint: { color: colors.textMuted },
  footnote: { color: colors.textMuted, textAlign: 'center' },
});
