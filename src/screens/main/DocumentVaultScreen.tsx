import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { StatTile } from '../../components/ui/StatTile';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { SearchBar } from '../../components/ui/SearchBar';
import { DocumentCard } from '../../components/domain/DocumentCard';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { useDocuments } from '../../hooks/useDocuments';
import { attentionCount, toVaultDocument } from '../../utils/documentView';
import type { VaultDocument } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

/** Document vault: search, category filters, verification status and upload entry points. */
export default function DocumentVaultScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns } = useResponsive();
  const [filter, setFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(id);
  }, [query]);

  const { items, summary, categories, loading, error, reload } = useDocuments(
    {
      category: filter === 'All' ? null : filter,
      q: debouncedQuery || null,
    },
    { reloadOnFocus: true },
  );

  const viewDocs = useMemo(() => items.map(toVaultDocument), [items]);
  const attention = attentionCount(summary);
  const totalDocs = summary?.total ?? items.length;
  const categoryOptions = useMemo(
    () => ['All', ...(categories?.categories.map((c) => c.key) ?? [])],
    [categories],
  );
  const labelFor = (key: string) =>
    key === 'All' ? 'All' : categories?.categories.find((c) => c.key === key)?.label ?? key;

  const openDocument = (document: VaultDocument) =>
    navigation.navigate('DocumentDetail', { documentId: document.id });

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={980}>
      <ScreenHeader title="Document Vault" subtitle="Encrypted storage, only you can open these" />

      <View style={styles.summaryRow}>
        <StatTile label="Documents" value={summary ? String(summary.total) : '—'} tone="emerald" icon="folder-open-outline" />
        <StatTile label="Verified" value={summary ? String(summary.verified) : '—'} tone="mint" icon="shield-checkmark-outline" />
        <StatTile
          label="Attention"
          value={summary ? String(attention) : '—'}
          tone={attention > 0 ? 'gold' : 'plain'}
          icon="alert-circle-outline"
        />
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchFlex}>

          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name, certificate or issuer"
          />
        </View>
        <Pressable
          onPress={() => navigation.navigate('DocumentUpload')}
          accessibilityRole="button"
          accessibilityLabel="Upload a document"
          style={({ pressed }) => [styles.uploadButton, pressed && styles.pressed]}
        >
          <Ionicons name="cloud-upload-outline" size={20} color={colors.textOnDark} />
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        {categoryOptions.map((key) => (
          <FilterChip
            key={key}
            label={labelFor(key)}
            selected={filter === key}
            onPress={() => setFilter(key)}
          />
        ))}
      </View>

      {attention > 0 ? (
        <Card style={styles.attentionCard}>
          <Badge label={`${attention} need${attention === 1 ? 's' : ''} attention`} tone="warning" icon="alert-circle-outline" />
          <AppText variant="caption" style={styles.attentionText}>
            Some documents are expired, unreadable or have details that do not match your profile.
            Open them to see exactly what to fix.
          </AppText>
        </Card>
      ) : null}

      {loading && items.length === 0 ? (
        <LoadingState label="Loading your vault" />
      ) : error && items.length === 0 ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Vault unavailable"
          description={error}
          actionLabel="Try again"
          onAction={reload}
        />
      ) : totalDocs === 0 && !debouncedQuery && filter === 'All' ? (
        <>
          <HeritageScene variant="vault" aspect={3} maxHeight={180} />
          <EmptyState
            title="Your vault is empty"
            description="Upload your Aadhaar, income certificate, marksheets and other documents once — then reuse them for every scheme. Files are encrypted on the server and only visible to you."
            icon="folder-open-outline"
            actionLabel="Upload your first document"
            onAction={() => navigation.navigate('DocumentUpload')}
          />
        </>
      ) : viewDocs.length === 0 ? (
        <EmptyState
          title="No documents match"
          description="Try a different search or category."
          icon="search-outline"
          actionLabel="Clear search"
          onAction={() => {
            setQuery('');
            setFilter('All');
          }}
        />
      ) : (
        <Columns columns={cardColumns > 2 ? 2 : cardColumns} gap={spacing.md}>
          {viewDocs.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onPress={() => openDocument(document)}
              onAction={openDocument}
            />
          ))}
        </Columns>
      )}

      <Button
        title="Upload new document"
        onPress={() => navigation.navigate('DocumentUpload')}
        variant="secondary"
        fullWidth
        icon="cloud-upload-outline"
      />
      <Button
        title="Check documents for a scheme"
        onPress={() => navigation.navigate('DocumentChecker')}
        variant="ghost"
        fullWidth
        icon="clipboard-outline"
      />
      <Button
        title="Prepare an application with smart autofill"
        onPress={() => navigation.navigate('ApplicationAutofill')}
        variant="ghost"
        fullWidth
        icon="sparkles-outline"
      />

      <Card style={styles.noteCard}>
        <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
        <AppText variant="caption" style={styles.noteText}>
          {categories?.consent_notice ??
            'Documents are encrypted on the server and only visible to you. Reading a document (OCR) does not prove it is officially genuine.'}
        </AppText>
      </Card>

      <TextButton title="Learn how documents are verified" icon="information-circle-outline" onPress={() => navigation.navigate('HelpAndSupport')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchFlex: { flex: 1, minWidth: 0 },
  uploadButton: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  attentionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.warningSoft,
  },
  attentionText: {
    color: colors.textSecondary,
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceAlt,
  },
  noteText: {
    color: colors.textSecondary,
    flex: 1,
  },
});
