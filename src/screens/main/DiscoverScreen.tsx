import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { FilterChip } from '../../components/ui/FilterChip';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { EmptyState } from '../../components/ui/States';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { schemeCategories, sampleSchemes } from '../../data/schemes';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

type SortMode = 'Match' | 'Deadline' | 'Benefit';

const sorters: SortMode[] = ['Match', 'Deadline', 'Benefit'];

/** Scheme discovery: search, category filtering, sorting and empty states. */
export default function DiscoverScreen() {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sort, setSort] = useState<SortMode>('Match');

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const base = sampleSchemes.filter((scheme) => {
      const matchesCategory = category === 'All' || scheme.category === category;
      const matchesQuery =
        !normalized ||
        scheme.title.toLowerCase().includes(normalized) ||
        scheme.ministry.toLowerCase().includes(normalized) ||
        scheme.tagline.toLowerCase().includes(normalized) ||
        scheme.category.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });

    const sorted = [...base];
    if (sort === 'Match') {
      sorted.sort((a, b) => b.matchPercent - a.matchPercent);
    } else if (sort === 'Deadline') {
      sorted.sort((a, b) => (a.deadline ? a.deadline : '').localeCompare(b.deadline ?? ''));
    } else {
      sorted.sort((a, b) => b.matchPercent - a.matchPercent);
    }
    return sorted;
  }, [query, category, sort]);

  const bestMatch = filtered[0];

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Discover Schemes" subtitle={`${filtered.length} opportunities available`} back={false} />

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search schemes, scholarships, ministries" />

      {bestMatch ? (
        <View style={styles.heroCard}>
          <View style={styles.heroBody}>
            <AppText variant="overline" style={styles.heroEyebrow}>
              HIGHEST PROFILE MATCH
            </AppText>
            <AppText variant="subtitle" style={styles.heroTitle} numberOfLines={2}>
              {bestMatch.title}
            </AppText>
            <AppText variant="caption" style={styles.heroSub} numberOfLines={2}>
              {bestMatch.tagline}
            </AppText>
            <View style={styles.heroBadges}>
              <Badge label={bestMatch.benefitAmount} tone="primary" icon="cash-outline" />
              <Badge label={bestMatch.matchLabel} tone="gold" icon="trending-up" />
            </View>
          </View>
          <View style={styles.heroMatch}>
            <AppText variant="number" style={styles.heroPercent}>
              {bestMatch.matchPercent}
            </AppText>
            <AppText variant="caption" style={styles.heroPercentLabel}>
              match
            </AppText>
          </View>
        </View>
      ) : null}

      <View style={styles.filterRow}>
        {schemeCategories.map((item) => (
          <FilterChip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
        ))}
      </View>

      <View style={styles.sortRow}>
        <AppText variant="caption" style={styles.sortLabel}>
          Sort by
        </AppText>
        <View style={styles.sortChips}>
          {sorters.map((mode) => (
            <FilterChip key={mode} label={mode} selected={sort === mode} onPress={() => setSort(mode)} />
          ))}
        </View>
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          title="No schemes found"
          description="Try a different search term or category."
          icon="search-outline"
          actionLabel="Clear filters"
          onAction={() => {
            setQuery('');
            setCategory('All');
          }}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((scheme) => (
            <SchemeCard
              key={scheme.id}
              scheme={scheme}
              onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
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
    gap: spacing.lg,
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
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  heroMatch: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignSelf: 'stretch',
  },
  heroPercent: {
    color: colors.textOnDark,
  },
  heroPercentLabel: {
    color: colors.textOnDarkMuted,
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
  },
  list: {
    gap: spacing.md,
  },
});
