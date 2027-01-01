import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { SearchBar } from '../../components/ui/SearchBar';
import { FilterChip } from '../../components/ui/FilterChip';
import { SelectField } from '../../components/ui/SelectField';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { TextButton } from '../../components/ui/Button';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { schemeApi } from '../../services/schemeApi';
import {
  errorMessage,
  useRecentlyViewed,
  useSavedSchemes,
  useSchemeCatalogue,
  useSchemeRecommendations,
} from '../../hooks/useSchemes';
import { schemeCategories, schemeFilterOptions, schemeNotice } from '../../data/schemes';
import { INDIAN_STATES_AND_UTS } from '../../data/locations';
import type { Scheme, SchemeQueryParams } from '../../types/models';
import { colors, gradients } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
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

const STATE_OPTIONS = [
  { value: '', label: 'All states (incl. central)' },
  ...INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
];

/** Scheme discovery: heritage header, full-text search, category chips, structured filters and sorting. */
export default function DiscoverScreen() {
  const navigation = useNavigation<any>();
  const { isMobile, cardColumns } = useResponsive();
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
    level !== '' ||
    scholarshipsOnly ||
    incomeCap !== 'any' ||
    education !== '' ||
    availability !== '' ||
    beneficiary !== '' ||
    stateFilter !== '';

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
      <HeritageScene
        variant={scholarshipsOnly ? 'scholarship' : 'redFort'}
        aspect={isMobile ? 2.3 : 3.6}
        maxHeight={isMobile ? 160 : 240}
      >
        <View style={styles.headerContent}>
          <AppText variant="overline" style={styles.headerEyebrow}>
            SCHEME DIRECTORY
          </AppText>
          <AppText variant="title" style={styles.headerTitle}>
            Discover Schemes
          </AppText>
          <View style={styles.headerMeta}>
            <Ionicons name="layers-outline" size={13} color={colors.textSecondary} />
            <AppText variant="caption" style={styles.headerSub} numberOfLines={1}>
              {loading && !data ? 'Searching…' : `${total} scheme${total === 1 ? '' : 's'} available`}
            </AppText>
          </View>
        </View>
      </HeritageScene>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, department, beneficiary, state…"
        onClear={() => setQuery('')}
      />

      <View style={styles.controlsRow}>
        <FilterChip
          label="Scholarships only"
          icon="school-outline"
          selected={scholarshipsOnly}
          onPress={() => setScholarshipsOnly((v) => !v)}
        />
        <FilterChip
          label={showFilters ? 'Hide filters' : filtersActive ? 'Filters active' : 'Filters'}
          icon="options-outline"
          selected={showFilters}
          onPress={() => setShowFilters((v) => !v)}
        />
        {savedIds.size > 0 ? (
          <Badge label={`${savedIds.size} saved`} tone="gold" icon="bookmark-outline" />
        ) : null}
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
          <SelectField
            label="State"
            value={stateFilter}
            options={STATE_OPTIONS}
            onChange={setStateFilter}
            placeholder="All states"
          />
          <SelectField
            label="Beneficiary type"
            value={beneficiary}
            options={BENEFICIARY_OPTIONS}
            onChange={setBeneficiary}
            placeholder="Any beneficiary"
          />
          <SelectField
            label="Education requirement"
            value={education}
            options={EDUCATION_OPTIONS}
            onChange={setEducation}
            placeholder="Any education"
          />
          <SelectField
            label="Income requirement"
            value={incomeCap === 'any' ? '' : incomeCap}
            options={[...INCOME_OPTIONS]}
            onChange={(v) => setIncomeCap(v || 'any')}
            placeholder="Any income"
          />
          <SelectField
            label="Application availability"
            value={availability}
            options={AVAILABILITY_OPTIONS}
            onChange={setAvailability}
            placeholder="Any availability"
          />
          {filtersActive ? (
            <TextButton
              title="Clear all filters"
              icon="close-circle-outline"
              onPress={clearFilters}
              color={colors.danger}
            />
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

      {/* Categories */}
      <View style={styles.section}>
        <SectionHeader title="Browse by category" icon="grid-outline" />
        {isMobile ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {['All', ...schemeCategories].map((item) => (
              <FilterChip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.chipWrap}>
            {['All', ...schemeCategories].map((item) => (
              <FilterChip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
            ))}
          </View>
        )}
      </View>

      {recent.items.length > 0 && !query ? (
        <View style={styles.section}>
          <SectionHeader title="Recently viewed" icon="time-outline" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
            {recent.items.map((scheme) => (
              <Pressable
                key={scheme.id}
                onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.recentCard, pressed && styles.recentPressed]}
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

      <View style={styles.sortRow}>
        <AppText variant="caption" style={styles.sortLabel}>
          Sort by
        </AppText>
        <View style={styles.chipWrap}>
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
        <Columns columns={cardColumns} gap={spacing.md}>
          {items.map((scheme) => (
            <SchemeCard
              key={scheme.id}
              scheme={scheme}
              saved={savedIds.has(scheme.id)}
              onToggleSave={pendingSave === scheme.id ? undefined : () => void toggleSave(scheme)}
              onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
            />
          ))}
          <AppText variant="caption" style={styles.notice}>
            {schemeNotice}
          </AppText>
        </Columns>
      )}
    </Screen>
  );
}

function BestMatchCard({
  score,
  label,
  onPress,
}: {
  schemeId: string;
  score: number;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.heroWrap, pressed && styles.heroPressed]}>
      <LinearGradient
        colors={gradients.emeraldDusk}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroBody}>
          <View style={styles.heroEyebrowRow}>
            <Ionicons name="sparkles" size={12} color={colors.accentBright} />
            <AppText variant="overline" style={styles.heroEyebrow}>
              TOP PROFILE MATCH
            </AppText>
          </View>
          <AppText variant="subtitle" style={styles.heroTitle} numberOfLines={2}>
            Indicative match score {score}%
          </AppText>
          <AppText variant="caption" style={styles.heroSub} numberOfLines={4}>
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
        <Ionicons name="chevron-forward" size={20} color={colors.textOnDark} />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  headerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 2,
  },
  headerEyebrow: { color: colors.accentDark },
  headerTitle: { color: colors.primaryDeep },
  headerMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  headerSub: { color: colors.textSecondary, flexShrink: 1 },

  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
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
    gap: spacing.sm,
  },
  chipRow: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
    alignItems: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  recentRow: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  recentCard: {
    width: 172,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.sm,
  },
  recentPressed: { opacity: 0.85 },
  recentTitle: {
    color: colors.text,
  },

  heroWrap: { borderRadius: radii.xxl, ...shadows.md },
  heroPressed: { opacity: 0.95 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.xxl,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  heroBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroEyebrow: {
    color: colors.accentBright,
  },
  heroTitle: {
    color: colors.textOnDark,
  },
  heroSub: {
    color: colors.textOnDarkMuted,
  },
  heroScore: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexShrink: 0,
  },
  heroScoreValue: {
    color: colors.textOnDark,
  },
  heroScoreLabel: {
    color: colors.textOnDarkMuted,
  },

  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sortLabel: {
    color: colors.textMuted,
    flexShrink: 0,
  },
  list: {
    gap: spacing.md,
  },
  notice: {
    color: colors.textMuted,
  },
});
