import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { schemeApi } from '../../services/schemeApi';
import { ledgerApi, type LedgerResponse } from '../../services/ledgerApi';
import { trackingApi, type TrackedPayment } from '../../services/trackingApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

/** Feature 6 (local simulated hash chain) + Feature 5 self-reported payment entries. */
export default function PaymentLedgerScreen() {
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;
  const presetAmount: number | undefined = route.params?.amountInr;

  const [tab, setTab] = useState<'ledger' | 'payments'>('ledger');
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

  useEffect(() => { void load(); }, [load]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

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
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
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
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not append to the demo chain.'));
    } finally {
      setBusy(false);
    }
  };

  const addPaymentEntry = async () => {
    const problem = validate();
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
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
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not record this payment entry.'));
    } finally {
      setBusy(false);
    }
  };

  const removePayment = async (id: string) => {
    try {
      await trackingApi.deletePayment(id);
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this entry.'));
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Payment history" subtitle="Simulated ledger & self-reported entries" />

      <StatusBanner
        tone="info"
        message="SIMULATED LOCAL DEMO: not a public blockchain and not proof of a bank credit. No documents, bank details, Aadhaar numbers or free-text notes are stored on the chain — only a scheme id, amount, date and a one-way hash of an optional reference."
      />

      <View style={styles.filterRow}>
        <FilterChip
          label={`Simulated chain (${ledger?.chainLength ?? 0})`}
          selected={tab === 'ledger'}
          onPress={() => setTab('ledger')}
        />
        <FilterChip
          label={`My entries (${payments.length})`}
          selected={tab === 'payments'}
          onPress={() => setTab('payments')}
        />
      </View>

      {error ? <StatusBanner tone="error" message={error} /> : null}

      {loading ? (
        <LoadingState label="Loading payment history" />
      ) : tab === 'ledger' ? (
        <>
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="heading" style={styles.title}>Local hash chain</AppText>
              <Badge
                label={ledger?.integrity.valid ? 'Chain intact' : 'Tamper detected'}
                tone={ledger?.integrity.valid ? 'success' : 'danger'}
                icon={ledger?.integrity.valid ? 'shield-checkmark-outline' : 'alert-circle-outline'}
              />
            </View>
            <AppText variant="caption" style={styles.hint}>
              {ledger?.integrity.valid
                ? `SHA-256 hashes verified across ${ledger.integrity.count} event(s). This proves internal consistency only — not an official payment.`
                : `Hash linkage failed at event #${ledger?.integrity.brokenAtSequence}. The chain is no longer internally consistent.`}
            </AppText>
            <StatusBanner tone="info" message={ledger?.disclaimer ?? ''} />
          </Card>

          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>APPEND A SIMULATED EVENT</AppText>
            <AppText variant="caption" style={styles.hint}>
              Use only an amount and date you already confirmed. The ledger is append-only — events cannot be edited or deleted.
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
              label="Optional reference (stored only as a hash)"
              value={reference}
              onChangeText={setReference}
              placeholder="Bank or portal reference — never an OTP or PIN"
              maxLength={80}
            />
            <CheckboxRow checked={acknowledged} onChange={setAcknowledged}>
              I understand this is a simulated local demo entry, not a verified bank payment or an official government record.
            </CheckboxRow>
            <Button
              title="Append to demo chain"
              icon="link-outline"
              onPress={() => void appendLedgerEvent()}
              loading={busy}
              fullWidth
            />
          </Card>

          <View style={styles.section}>
            <AppText variant="overline" style={styles.label}>CHAIN EVENTS</AppText>
            {!ledger || ledger.items.length === 0 ? (
              <Card style={styles.card}>
                <EmptyState
                  icon="link-outline"
                  title="No demo events yet"
                  description="Append a simulated event above to see hash chaining and integrity verification in action."
                />
              </Card>
            ) : (
              ledger.items.map((event) => (
                <Card key={event.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <AppText variant="smallBold" style={styles.title} numberOfLines={1}>
                      #{event.sequence} · ₹{event.amountInr.toLocaleString('en-IN')}
                    </AppText>
                    <Badge label="SIMULATED" tone="gold" />
                  </View>
                  <AppText variant="caption" style={styles.hint}>
                    {event.eventDate} · Local hash-chain entry
                  </AppText>
                  <View style={styles.hashBox}>
                    <AppText variant="caption" style={styles.hashText}>HASH: {shortHash(event.hash)}</AppText>
                    <AppText variant="caption" style={styles.hashText}>PREV: {shortHash(event.prevHash)}</AppText>
                    <AppText variant="caption" style={styles.hashText}>REF:  {shortHash(event.referenceHash)}</AppText>
                  </View>
                </Card>
              ))
            )}
          </View>
        </>
      ) : (
        <>
          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>SELF-REPORTED PAYMENT ENTRIES</AppText>
            <AppText variant="caption" style={styles.hint}>
              These are your own demo notes, clearly marked unverified. Live DBT verification is not connected.
            </AppText>
          </Card>

          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>RECORD AN ENTRY</AppText>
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
              label="Reference (optional)"
              value={reference}
              onChangeText={setReference}
              placeholder="Your own reference"
              maxLength={80}
            />
            <InputField
              label="Note (optional, kept off-chain)"
              value={note}
              onChangeText={setNote}
              placeholder="Example: Demo entry from my acknowledgement"
              maxLength={300}
            />
            <CheckboxRow checked={acknowledged} onChange={setAcknowledged}>
              I confirm this is a self-reported demo entry, not a verified bank credit.
            </CheckboxRow>
            <Button
              title="Save entry"
              icon="wallet-outline"
              onPress={() => void addPaymentEntry()}
              loading={busy}
              fullWidth
            />
          </Card>

          {payments.length === 0 ? (
            <Card style={styles.card}>
              <EmptyState
                icon="wallet-outline"
                title="No self-reported entries"
                description="Record a clearly labelled demo payment entry above."
              />
            </Card>
          ) : (
            payments.map((item) => (
              <Card key={item.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <AppText variant="smallBold" style={styles.title} numberOfLines={1}>
                    ₹{item.amountInr.toLocaleString('en-IN')} · {item.schemeTitle}
                  </AppText>
                  <Badge label="UNVERIFIED DEMO" tone="warning" />
                </View>
                <AppText variant="caption" style={styles.hint}>{item.paidOn} · {item.notice}</AppText>
                <TextButton
                  title="Remove entry"
                  icon="trash-outline"
                  color={colors.danger}
                  onPress={() => void removePayment(item.id)}
                />
              </Card>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  label: {
    color: colors.textMuted,
    letterSpacing: 1.2,
  },
  title: {
    color: colors.text,
    flexShrink: 1,
  },
  hint: {
    color: colors.textMuted,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  hashBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: 4,
  },
  hashText: {
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
});
