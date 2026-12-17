import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../src/contexts/AuthContext';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { countriesService, Country } from '../../src/services/countries.service';
import { aiService } from '../../src/services/ai.service';
import { AiAnswerLinks, AiLink } from '../../src/components/common/AiAnswerLinks';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { providerService } from '../../src/services/provider.service';
import { SERVICE_CATALOG } from '../../src/constants/serviceCatalog';
import { formatPriceRange, CURRENCY } from '../../src/utils/currency';
import { Provider, Category } from '../../src/types';
import { useTheme } from '../../src/contexts/ThemeContext';
import { FavoriteButton, ProfileAvatar, ProviderBadges, RatingStars, VerifiedBadge, isVerifiedProfile } from '../../src/components/common';
import { LevelBadge } from '../../src/components/growth/LevelBadge';
import { peopleService } from '../../src/services/people.service';
import { useBlockedUsers } from '../../src/hooks/useBlockedUsers';
import { ProBadge, SponsoredStrip } from '../../src/components/common';
import { useProIds, providerAuthIdOf } from '../../src/hooks/useProIds';

const PAGE_SIZE = 10;

export default function Search() {
  const proIds = useProIds();
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; ai?: string; q?: string; type?: string }>();
  const { colors } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [categories, setCategories] = useState<Category[]>([]);
  const { isBlocked } = useBlockedUsers();
  const [rawProviders, setAllProviders] = useState<Provider[]>([]);
  const allProviders = useMemo(() => rawProviders.filter((p) => !isBlocked(p.user_id)), [rawProviders, isBlocked]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { user } = useAuth();
  const [nearestFirst, setNearestFirst] = useState(false);
  const hasCoords = user?.latitude != null && user?.longitude != null;

  useEffect(() => {
    if (params.category) setSelectedFilter(params.category);
  }, [params.category]);

  useEffect(() => {
    if (params.q) setSearchQuery(String(params.q));
  }, [params.q]);

  useEffect(() => {
    (async () => {
      try {
        setError(null);
        const [providerList, categoryList] = await Promise.all([
          providerService.getProvidersWithServices(hasCoords ? { lat: Number(user?.latitude), lng: Number(user?.longitude) } : null, true),
          providerService.getCategories(),
        ]);
        setAllProviders(providerList);
        setCategories(categoryList);
        peopleService.withProviderRatings(providerList).then(setAllProviders).catch(() => undefined);
      } catch (err: any) {
        console.error('[search] failed to load providers', err);
        setError(err?.friendlyMessage || 'Could not load providers.');
      } finally {
        setLoading(false);
      }
    })();
  }, [hasCoords]);

  const filters = useMemo(() => ['All', ...categories.map((c) => c.name)], [categories]);

  // Every slug/name that belongs to each top-level category (category -> services -> sub-services),
  // so "Beauty & Grooming" also matches providers whose primary category is "makeup" or "haircut".
  const categoryTerms = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const norm = (v: any) => String(v ?? '').toLowerCase().trim();
    Object.values(SERVICE_CATALOG).forEach((cat: any) => {
      const terms = new Set<string>([norm(cat.id), norm(cat.name)]);
      Object.values(cat.services || {}).forEach((svc: any) => {
        terms.add(norm(svc.id));
        terms.add(norm(svc.name));
        (svc.subServices || []).forEach((sub: any) => {
          terms.add(norm(sub.id));
          terms.add(norm(sub.name));
        });
      });
      map.set(norm(cat.name), terms);
      map.set(norm(cat.id), terms);
    });
    categories.forEach((c) => {
      const terms = map.get(norm(c.id)) || map.get(norm(c.name)) || new Set<string>();
      terms.add(norm(c.id));
      terms.add(norm(c.name));
      map.set(norm(c.name), terms);
    });
    return map;
  }, [categories]);

  const [typeFilter, setTypeFilter] = useState<'all' | 'individual' | 'business' | 'creator' | 'event_planner'>(params.type === 'event_planner' ? 'event_planner' : 'all');
  useEffect(() => { if (params.type === 'event_planner') setTypeFilter('event_planner'); }, [params.type]);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [countryList, setCountryList] = useState<Country[]>([]);
  const [country, setCountry] = useState<string | undefined>();
  useEffect(() => {
    (async () => {
      const [{ countries }, mine] = await Promise.all([countriesService.load(), countriesService.viewerFilter()]);
      setCountryList(countries || []);
      setCountry(mine);
    })().catch(() => {});
  }, []);
  const pickCountry = async (code: string) => {
    await countriesService.setChoice(code);
    setCountry(code);
    try { setAllProviders(await providerService.getProvidersWithServices(null, true)); } catch { /* keep list */ }
  };
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [aiHelp, setAiHelp] = useState<{ reply: string; links: AiLink[] } | null>(null);
  const [aiMaxPrice, setAiMaxPrice] = useState<number | null>(null);

  const runAiSearch = async (q: string) => {
    const query = q.trim();
    if (query.length < 2 || aiBusy) return;
    setAiBusy(true);
    try {
      const r = await aiService.search(query);
      if (r.intent === 'help') {
        // A question, not a search: show the answer with buttons and leave the filters alone.
        setAiHelp({ reply: r.reply || '', links: r.links || [] });
        setAiSummary('');
        return;
      }
      setAiHelp(null);
      const cat = r.category_id ? categories.find((c) => String(c.id) === String(r.category_id)) : undefined;
      setSelectedFilter(cat ? cat.name : 'All');
      setSearchQuery(r.location || '');
      setTypeFilter(r.provider_type || 'all');
      setAiMaxPrice(r.max_price || null);
      setAiSummary(r.summary || 'Showing matching providers');
    } catch (e: any) {
      setAiSummary('');
      Alert.alert('AI search', e?.friendlyMessage || e?.message || 'AI search is unavailable right now. Use the normal search.');
    } finally {
      setAiBusy(false);
    }
  };
  const clearAi = () => { setSelectedFilter('All'); setSearchQuery(''); setTypeFilter('all'); setAiMaxPrice(null); setAiSummary(''); setAiHelp(null); setAiText(''); };

  const aiParamDone = React.useRef(false);
  useEffect(() => {
    if (params.ai && categories.length > 0 && !aiParamDone.current) {
      aiParamDone.current = true;
      setAiText(String(params.ai));
      runAiSearch(String(params.ai));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.ai, categories]);

  const filteredProviders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allProviders.filter((p: any) => {
      const biz = p.provider_type === 'business' || p.account_type === 'business';
      const creator = p.provider_type === 'creator';
      const planner = p.provider_type === 'event_planner';
      if (typeFilter === 'business' && !biz) return false;
      if (typeFilter === 'creator' && !creator) return false;
      if (typeFilter === 'event_planner' && !planner) return false;
      if (typeFilter === 'individual' && (biz || creator || planner)) return false;
      if (genderFilter !== 'all' && !(p.available_genders || []).includes(genderFilter)) return false;
      if (aiMaxPrice) {
        const nums = String(p.price_range ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/g);
        if (nums && nums.length && Math.min(...nums.map(Number)) > aiMaxPrice) return false;
      }
      const categoryValues = [
        typeof p.category === 'string' ? p.category : p.category?.name || '',
        p.primary_category,
        p.primary_service,
        ...(p.services || []).flatMap((service: any) => [service.category, service.name, service.service_id, service.sub_service_id]),
      ]
        .filter(Boolean)
        .map((value) => String(value).toLowerCase().trim());
      const terms = categoryTerms.get(selectedFilter.toLowerCase().trim());
      const matchesFilter =
        selectedFilter === 'All' ||
        categoryValues.some((v) => v === selectedFilter.toLowerCase().trim() || (terms ? terms.has(v) : false));
      if (!matchesFilter) return false;
      if (!query) return true;
      const haystack = [
        p.business_name,
        typeof p.category === 'string' ? p.category : '',
        p.primary_category,
        p.primary_service,
        p.location,
        ...(p.services || []).map((s: any) => s.name),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [allProviders, selectedFilter, searchQuery, categoryTerms, typeFilter, genderFilter, aiMaxPrice]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedFilter, searchQuery]);

  const sortedProviders = useMemo(
    () => (nearestFirst ? [...filteredProviders].sort((a: any, b: any) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity)) : filteredProviders),
    [filteredProviders, nearestFirst]
  );
  const visibleProviders = sortedProviders.slice(0, visibleCount);
  const hasMore = visibleCount < sortedProviders.length;

  const renderFilterChip = (filter: string) => (
    <TouchableOpacity
      key={filter}
      style={[
        styles.filterChip,
        { backgroundColor: colors.surface, borderColor: colors.border },
        selectedFilter === filter && { backgroundColor: colors.primary, borderColor: colors.primary },
      ]}
      onPress={() => setSelectedFilter(filter)}
      accessibilityRole="button"
      accessibilityLabel={filter}
    >
      <Text
        style={[
          styles.filterText,
          { color: colors.text },
          selectedFilter === filter && { color: colors.text },
        ]}
      >
        {filter}
      </Text>
    </TouchableOpacity>
  );

  const renderResultCard = ({ item }: { item: Provider }) => (
    <TouchableOpacity
      style={[styles.resultCard, { backgroundColor: colors.surface }]}
      onPress={() => router.push(`/provider/${item.id}`)}
      accessibilityRole="button"
      accessibilityLabel={item.business_name}
    >
      <FavoriteButton providerAuthId={item.user_id} style={{ position: 'absolute', top: 10, right: 10, zIndex: 2 }} />
      <View style={styles.resultPhotoContainer}>
        <ProfileAvatar 
          uri={item.avatarUrl || item.profileImage || item.profile_image_url || item.avatar}
          name={item.business_name} 
          size={48}
          type="provider"
          authId={(item as any).auth_id || item.user_id}
        />
      </View>
      <View style={styles.resultInfo}>
        <Text style={[styles.resultName, { color: colors.text, marginBottom: 2, paddingRight: 36 }]} numberOfLines={2}>{item.business_name}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <VerifiedBadge verified={isVerifiedProfile(item)} />
          <LevelBadge level={(item as any).growth_level} />
          <ProBadge pro={proIds.has(String(providerAuthIdOf(item)))} />
        </View>
        <ProviderBadges provider={item as any} />
        <Text style={[styles.resultCategory, { color: colors.textSecondary }]} numberOfLines={1}>
          {typeof item.category === 'string' ? item.category : item.location}
        </Text>
        <View style={styles.resultMeta}>
          <View style={styles.metaItem}>
            <RatingStars rating={item.rating} count={item.ratingCount ?? item.review_count} size={12} createdAt={(item as any).created_at} testID={`search-rating-${item.id}`} />
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="location" size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.area_name || item.location}{item.distance_km != null ? ` · ${item.distance_km} km` : ''}
            </Text>
          </View>
          {!!String(item.price_range ?? '').replace(/[₦$\s]/g, '') && (
            <Text style={[styles.priceText, { color: colors.primary }]}>{formatPriceRange(item.price_range)}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Search</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search services or providers..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {countryList.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
          {countryList.map((c) => (
            <TouchableOpacity key={c.code} onPress={() => pickCountry(c.code)} accessibilityRole="button" accessibilityLabel={`Show providers in ${c.name}`}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: country === c.code ? colors.primary : colors.surface }}>
              <Text style={{ color: country === c.code ? '#fff' : colors.text, fontSize: 13 }}>{c.flag} {c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* AI search */}
      <View style={[styles.searchContainer, { paddingTop: 0 }]}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Ionicons name="sparkles" size={20} color={colors.primary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder='Find a provider or ask "how do I book?"'
            placeholderTextColor={colors.textMuted}
            value={aiText}
            onChangeText={setAiText}
            maxLength={200}
            returnKeyType="search"
            onSubmitEditing={() => runAiSearch(aiText)}
          />
          {aiBusy ? <ActivityIndicator size="small" /> : (
            <TouchableOpacity onPress={() => runAiSearch(aiText)} accessibilityRole="button" accessibilityLabel="Ask AI">
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Ask AI</Text>
            </TouchableOpacity>
          )}
        </View>
        {aiHelp ? (
          <View style={{ marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: `${colors.primary}14`, borderWidth: 1, borderColor: `${colors.primary}40` }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: colors.text, flex: 1, lineHeight: 20 }}>{aiHelp.reply}</Text>
              <TouchableOpacity onPress={() => setAiHelp(null)} accessibilityLabel="Dismiss"><Ionicons name="close" size={18} color={colors.textMuted} /></TouchableOpacity>
            </View>
            <AiAnswerLinks links={aiHelp.links} />
          </View>
        ) : null}
        {!!aiSummary && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, paddingHorizontal: 4 }}>
            <Text style={{ color: colors.primary, fontSize: 12, flex: 1 }}>{aiSummary}{aiMaxPrice ? ` · up to ${CURRENCY.symbol}${aiMaxPrice.toLocaleString()}` : ''}</Text>
            <TouchableOpacity onPress={clearAi}><Ionicons name="close" size={18} color={colors.textMuted} /></TouchableOpacity>
          </View>
        )}
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroller}
        contentContainerStyle={styles.filtersContainer}
      >
        {hasCoords && (
          <TouchableOpacity
            testID="nearest-chip"
            style={[styles.filterChip, { borderColor: colors.border }, nearestFirst && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setNearestFirst((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Nearest first"
          >
            <Text style={[styles.filterText, { color: colors.text }]}>Nearest</Text>
          </TouchableOpacity>
        )}
        {(['individual', 'business', 'creator', 'event_planner'] as const).map((k) => (
          <TouchableOpacity
            key={k}
            style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }, typeFilter === k && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setTypeFilter(typeFilter === k ? 'all' : k)}
            accessibilityRole="button"
            accessibilityLabel={k === 'business' ? 'Business providers' : k === 'creator' ? 'Content creators' : k === 'event_planner' ? 'Event planners' : 'Independent professionals'}
          >
            <Text style={[styles.filterText, { color: typeFilter === k ? '#fff' : colors.text }]}>{k === 'business' ? 'Business' : k === 'creator' ? 'Creator' : k === 'event_planner' ? 'Event Planner' : 'Independent'}</Text>
          </TouchableOpacity>
        ))}
        {(['male', 'female'] as const).map((g) => (
          <TouchableOpacity
            key={g}
            style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }, genderFilter === g && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setGenderFilter(genderFilter === g ? 'all' : g)}
            accessibilityRole="button"
            accessibilityLabel={g === 'male' ? 'Male providers' : 'Female providers'}
          >
            <Text style={[styles.filterText, { color: genderFilter === g ? '#fff' : colors.text }]}>{g === 'male' ? 'Male' : 'Female'}</Text>
          </TouchableOpacity>
        ))}
        {filters.map(renderFilterChip)}
      </ScrollView>

      {/* Results */}
      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{error}</Text>
        </View>
      ) : visibleProviders.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="search-outline" size={32} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No providers found. Try a different search.</Text>
        </View>
      ) : (
        <FlashList
          data={visibleProviders}
          ListHeaderComponent={<SponsoredStrip types="profile" title="Sponsored providers" />}
          renderItem={renderResultCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.resultsList}
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore) setVisibleCount((c) => c + PAGE_SIZE);
          }}
          ListFooterComponent={
            hasMore ? (
              <ActivityIndicator style={{ marginVertical: Spacing.md }} color={colors.primary} />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: 'bold',
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSizes.md,
    paddingVertical: Spacing.sm,
  },
  filtersContainer: {
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  filtersScroller: { flexGrow: 0, flexShrink: 0, height: 56 },
  filterChip: {
    height: 36,
    flexShrink: 0,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  emptyText: {
    fontSize: FontSizes.sm,
    textAlign: 'center',
  },
  resultsList: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  resultCard: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  resultPhotoContainer: {
    marginRight: Spacing.md,
  },
  resultInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  resultName: {
    fontSize: FontSizes.md,
    fontWeight: '600',
    marginBottom: 4,
  },
  resultNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, flexShrink: 1 },
  resultCategory: {
    fontSize: FontSizes.sm,
    marginBottom: Spacing.sm,
  },
  resultMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  metaText: {
    fontSize: FontSizes.xs,
  },
  priceText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    marginLeft: 'auto',
  },
});