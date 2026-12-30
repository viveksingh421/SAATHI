import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { FilterChip } from '../../components/ui/FilterChip';
import { SelectField } from '../../components/ui/SelectField';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { TextButton } from '../../components/ui/Button';
import { schemeApi } from '../../services/schemeApi';
import { errorMessage, useRecentlyViewed, useSavedSchemes, useSchemeCatalogue, useSchemeRecommendations } from '../../hooks/useSchemes';
import { schemeCategories, schemeFilterOptions, schemeNotice } from '../../data/schemes';
import { INDIAN_STATES_AND_UTS } from '../../data/locations';
import type { Scheme, SchemeQueryParams } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

type SortMode = 'Relevance' | 'Deadline' | 'A–Z';
const SORT_VALUES: Record<SortMode, string> = { Relevance: 'relevance', Deadline: 'deadline', 'A–Z': 'title' };

const INCOME_OPTIONS = [
  { value: 'any', label: 'Any income' },
  { value: 'none', label: 'No income limit' },
  { value: 'under_2_5_lakh', label: 'Income up to ₹2.5 lakh' },
  { value: 'under_5_lakh', label: 'Income up to ₹5 lakh' },
  { value: 'under_8_lakh', label: 'Income up to ₹8 lakh' },
];

const AVAILABILITY_OPTIONS = [
  { value: '', label: 'Any availability' },
  ...schemeFilterOptions.availabilities.map((a) => ({ value: a, label: a })),
];

const EDUCATION_OPTIONS = [
  { value: '', label: 'Any education' },
  { value: 'no_requirement', label: 'No education requirement' },
  ...schemeFilterOptions.educationLevels.map((l) => ({ value: l, label: l })),
];

const BENEFICIARY_OPTIONS = [
  { value: '', label: 'Any beneficiary' },
  ...schemeFilterOptions.beneficiaryTags.map((t) => ({ value: t, label: t })),
];

const STATE_OPTIONS = [{ value: '', label: 'All states (incl. central)' }, ...INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s }))];

/** Scheme discovery: full-text search, category chips, structured filters, sorting and empty/loading states. */
export default function DiscoverScreen() {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sort, setSort] = useState<SortMode>('Relevance');
  const [showFilters, setShowFilters] = useState(false);
  const [level, setLevel] = useState<string>('');
  const [scholarshipsOnly, setScholarshipsOnly] = useState(false);
  const [incomeCap, setIncomeCap] = useState('any');
  const [education, setEducation] = useState('');
  const [availability, setAvailability] = useState('');
  const [beneficiary, setBeneficiary] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [pendingSave, setPendingSave] = useState<string | null>(null);

  const recommendations = useSchemeRecommendations({ reloadOnFocus: true });
  const saved = useSavedSchemes();
  const recent = useRecentlyViewed();

  const params = useMemo<SchemeQueryParams>(
    () => ({
      q: query,
      category: category === 'All' ? null : category,
      level: level || null,
      scholarshipsOnly,
      incomeCap: incomeCap === 'any' ? null : incomeCap,
      education: education || null,
      availability: availability || null,
      beneficiary: beneficiary || null,
      state: stateFilter || null,
      sort: SORT_VALUES[sort],
    }),
    [query, category, level, scholarshipsOnly, incomeCap, education, availability, beneficiary, stateFilter, sort],
  );

  const { items, total, loading, error, data, reload } = useSchemeCatalogue(params);
  const savedIds = new Set(saved.schemeIds);

  const filtersActive =
    level !== '' || scholarshipsOnly || incomeCap !== 'any' || education !== '' || availability !== '' || beneficiary !== '' || stateFilter !== '';

  const clearFilters = () => {
    setLevel('');
    setScholarshipsOnly(false);
    setIncomeCap('any');
    setEducation('');
    setAvailability('');
    setBeneficiary('');
    setStateFilter('');
    setCategory('All');
    setQuery('');
  };

  const toggleSave = async (scheme: Scheme) => {
    setPendingSave(scheme.id);
    try {
      if (savedIds.has(scheme.id)) {
        await schemeApi.unsave(scheme.id);
      } else {
        await schemeApi.save(scheme.id);
      }
      await saved.reload();
    } catch (e) {
      // The next reload will reconcile; surface nothing destructive here.
      void errorMessage(e);
    } finally {
      setPendingSave(null);
    }
  };

  const bestRec = recommendations.data?.matchingEnabled ? recommendations.data.items[0] : undefined;
  const showHero = bestRec && !query && category === 'All' && !filtersActive;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Discover Schemes"
        subtitle={loading && !data ? 'Searching…' : `${total} scheme${total === 1 ? '' : 's'} available`}
        back={false}
      />

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, department, beneficiary, state…"
        onClear={() => setQuery('')}
      />

      <View style={styles.controlsRow}>
        <FilterChip label="Scholarships only" icon="🎓" selected={scholarshipsOnly} onPress={() => setScholarshipsOnly((v) => !v)} />
        <FilterChip
          label={showFilters ? 'Hide filters' : filtersActive ? 'Filters active' : 'Filters'}
          icon="options-outline"
          selected={showFilters}
          onPress={() => setShowFilters((v) => !v)}
        />
      </View>

      {showFilters ? (
        <Card style={styles.filterPanel}>
          <AppText variant="smallBold" style={styles.filterPanelTitle}>
            Refine results
          </AppText>
          <View style={styles.levelRow}>
            {['', 'Central', 'State'].map((value) => (
              <FilterChip
                key={value || 'all'}
                label={value || 'All levels'}
                selected={level === value}
                onPress={() => setLevel(value)}
              />
            ))}
          </View>
          <SelectField label="State" value={stateFilter} options={STATE_OPTIONS} onChange={setStateFilter} placeholder="All states" />
          <SelectField label="Beneficiary type" value={beneficiary} options={BENEFICIARY_OPTIONS} onChange={setBeneficiary} placeholder="Any beneficiary" />
          <SelectField label="Education requirement" value={education} options={EDUCATION_OPTIONS} onChange={setEducation} placeholder="Any education" />
          <SelectField label="Income requirement" value={incomeCap === 'any' ? '' : incomeCap} options={[...INCOME_OPTIONS]} onChange={(v) => setIncomeCap(v || 'any')} placeholder="Any income" />
          <SelectField label="Application availability" value={availability} options={AVAILABILITY_OPTIONS} onChange={setAvailability} placeholder="Any availability" />
          {filtersActive ? (
            <TextButton title="Clear all filters" icon="close-circle-outline" onPress={clearFilters} color={colors.danger} />
          ) : null}
        </Card>
      ) : null}

      {showHero && bestRec?.schemeId ? (
        <BestMatchCard
          schemeId={bestRec.schemeId}
          score={bestRec.score}
          label={bestRec.label}
          onPress={() => navigation.navigate('SchemeDetail', { schemeId: bestRec.schemeId })}
        />
      ) : null}

      {recent.items.length > 0 && !query ? (
        <View style={styles.section}>
          <AppText variant="overline" style={styles.sectionLabel}>
            RECENTLY VIEWED
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
            {recent.items.map((scheme) => (
              <Pressable
                key={scheme.id}
                onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
                style={({ pressed }) => [styles.recentCard, pressed && { opacity: 0.85 }]}
              >
                <AppText variant="smallBold" style={styles.recentTitle} numberOfLines={2}>
                  {scheme.shortTitle}
                </AppText>
                <Badge label={scheme.level} tone="neutral" />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.filterRow}>
        {['All', ...schemeCategories].map((item) => (
          <FilterChip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
        ))}
      </View>

      <View style={styles.sortRow}>
        <AppText variant="caption" style={styles.sortLabel}>
          Sort by
        </AppText>
        <View style={styles.sortChips}>
          {(Object.keys(SORT_VALUES) as SortMode[]).map((mode) => (
            <FilterChip key={mode} label={mode} selected={sort === mode} onPress={() => setSort(mode)} />
          ))}
        </View>
      </View>

      {loading && !data ? (
        <LoadingState label="Loading schemes" />
      ) : error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load schemes"
          description={error}
          actionLabel="Try again"
          onAction={() => reload()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No schemes found"
          description="Try a different search term, or clear the filters to browse the full catalogue."
          icon="search-outline"
          actionLabel="Clear all filters"
          onAction={clearFilters}
        />
      ) : (
        <View style={styles.list}>
          {items.map((scheme) => (
            <SchemeCard
              key={scheme.id}
              scheme={scheme}
              saved={savedIds.has(scheme.id)}
              onToggleSave={() => void toggleSave(scheme)}
              onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
            />
          ))}
          <AppText variant="caption" style={styles.notice}>
            {schemeNotice}
          </AppText>
        </View>
      )}
    </Screen>
  );
}

function BestMatchCard({ schemeId, score, label, onPress }: { schemeId: string; score: number; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.heroCard, pressed && { opacity: 0.96 }]}>
      <View style={styles.heroBody}>
        <AppText variant="overline" style={styles.heroEyebrow}>
          TOP PROFILE MATCH
        </AppText>
        <AppText variant="subtitle" style={styles.heroTitle}>
          Indicative match score {score}%
        </AppText>
        <AppText variant="caption" style={styles.heroSub}>
          {label} — open the scheme to see why it matches and what is still missing. Not an eligibility decision.
        </AppText>
      </View>
      <View style={styles.heroScore}>
        <AppText variant="number" style={styles.heroScoreValue}>
          {score}
        </AppText>
        <AppText variant="caption" style={styles.heroScoreLabel}>
          / 100
        </AppText>
      </View>
      <View style={styles.heroChevron}>
        <Ionicons name="chevron-forward" size={20} color={colors.textOnDark} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterPanel: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  filterPanelTitle: {
    color: colors.text,
  },
  levelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
  },
  recentRow: {
    gap: spacing.md,
    paddingRight: spacing.lg,
  },
  recentCard: {
    width: 180,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
  recentTitle: {
    color: colors.text,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 22,
    padding: spacing.xl,
    gap: spacing.lg,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 6,
  },
  heroBody: {
    flex: 1,
  },
  heroEyebrow: {
    color: colors.accentBright,
  },
  heroTitle: {
    color: colors.textOnDark,
    marginTop: spacing.xs,
  },
  heroSub: {
    color: colors.textOnDarkMuted,
    marginTop: spacing.sm,
  },
  heroScore: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  heroScoreValue: {
    color: colors.textOnDark,
  },
  heroScoreLabel: {
    color: colors.textOnDarkMuted,
  },
  heroChevron: {
    alignItems: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sortLabel: {
    color: colors.textMuted,
  },
  sortChips: {
    flexDirection: 'row',
    gap: spacing.sm,
    flex: 1,
    flexWrap: 'wrap',
  },
  list: {
    gap: spacing.md,
  },
  notice: {
    color: colors.textMuted,
  },
});
