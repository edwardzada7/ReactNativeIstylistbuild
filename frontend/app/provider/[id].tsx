import React, { useCallback, useEffect, useState } from 'react';
import { ReportBlockButton } from '../../src/components/common/ReportBlockButton';
import { BundleItems } from '../../src/components/shop/BundleItems';
import { UsernameTag } from '../../src/components/profile/UsernameTag';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  FlatList,
  Image as RNImage,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Share } from 'react-native';
import { WebView } from 'react-native-webview';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button, FavoriteButton, PresenceDot, ProfileAvatar, RatingStars, VerifiedBadge, ProBadge, isVerifiedProfile } from '../../src/components/common';
import { providerService } from '../../src/services/provider.service';
import { peopleService } from '../../src/services/people.service';
import apiService from '../../src/services/api';
import { screenCache } from '../../src/utils/screenCache';
import { feedService } from '../../src/services/feed.service';
import { formatCurrency, formatPriceRange } from '../../src/utils/currency';
import { Provider, Review, Post, StaffMember } from '../../src/types';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { useBlockedUsers } from '../../src/hooks/useBlockedUsers';
import { BlockedNotice } from '../../src/components/common/BlockedNotice';
import { chatService } from '../../src/services/chat.service';
import { useProIds, providerAuthIdOf } from '../../src/hooks/useProIds';
import { growthService } from '../../src/services/growth.service';
import { ProfileExtrasSection } from '../../src/components/profile/ProfileExtrasSection';
import { LevelBadge } from '../../src/components/growth/LevelBadge';
import { CreatorKitCard } from '../../src/components/creator/CreatorKitCard';
import { RequestQuoteButton } from '../../src/components/events/RequestQuoteButton';

export default function ProviderProfile() {
  const proIds = useProIds();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { isBlocked, unblock } = useBlockedUsers();
  const { user } = useAuth();

  const [provider, setProvider] = useState<Provider | null>(() => screenCache.get<Provider>(`provider-${id}`) || null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [workspace, setWorkspace] = useState<{ url: string; caption?: string }[]>([]);
  const [growthPub, setGrowthPub] = useState<{ level: string; achievements: { key: string; emoji: string; title: string }[] } | null>(null);
  const [loading, setLoading] = useState(() => !screenCache.get(`provider-${id}`));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  // A package picked here keeps its own price (not the sum of its services)
  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(null);
  const [bundles, setBundles] = useState<any[]>([]);
  const [coverImageError, setCoverImageError] = useState(false);
  const [consultation, setConsultation] = useState<Provider['consultation'] | null>(null);
  const [certInfo, setCertInfo] = useState<{ name?: string | null; specialty?: string | null } | null>(null);
  const [contacting, setContacting] = useState(false);
  const isOwnProvider = Boolean(user && provider && (user.id === provider.id || user.auth_id === provider.user_id));

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      setError(null);
      const profile = await providerService.getProviderFullProfile(id);
      const pid = /^\d+$/.test(String(id)) ? String(id) : String(profile.id || id);
      const today = new Date().toISOString().slice(0, 10);
      const defaultDuration = profile.services[0]?.duration || 30;
      // Start everything that only needs the provider id at once, instead of one after another.
      const secondary = Promise.all([
        providerService.getProviderReviews(pid).catch(() => []),
        providerService.getAvailableSlots(pid, today, defaultDuration).catch(() => []),
        providerService.getProviderStaff(pid).catch(() => []),
        feedService.getProviderPosts(pid).catch(() => [] as Post[]),
      ]);
      // full-profile has no auth_id; inquiries/consultations/own-profile checks need it.
      if (!profile.user_id || /^\d+$/.test(String(profile.user_id))) {
        profile.user_id = (await peopleService.getProviderAuthId(pid)) || '';
      }
      setProvider(screenCache.set(`provider-${id}`, profile));
      setSelectedServiceIds((prev) => {
        const valid = prev.filter((x) => profile.services.some((service) => String(service.id) === String(x)));
        return valid.length || profile.services.length === 0 ? valid : [String(profile.services[0].id)];
      });
      void apiService.get<any>(`/providers/${pid}/bundles`).then((b) => setBundles(Array.isArray(b) ? b : [])).catch(() => setBundles([]));
      // The profile is usable now; reviews, slots, staff and posts fill in as they arrive.
      setLoading(false);
      if (profile.user_id) {
        void providerService.getConsultationEligibility(profile.user_id)
          .then((eligibility) => {
            setConsultation(eligibility?.eligible ? eligibility : null);
            setCertInfo(eligibility?.certified ? { name: eligibility.certification_name, specialty: eligibility.specialty } : null);
          })
          .catch(() => setConsultation(null));
      }
      providerService.getWorkspaceImages(String(id)).then(setWorkspace).catch(() => undefined);
      growthService.getPublic(String(id)).then(setGrowthPub).catch(() => undefined);
      const [reviewList, slotList, staffList, feedResponse] = await secondary;
      setCoverImageError(false);
      setReviews(reviewList);
      setSlots(slotList);
      setStaff(staffList);
      setPosts(feedResponse as Post[]);
    } catch (err: any) {
      console.error('[provider-profile] failed to load', err);
      setError(err?.friendlyMessage || 'Could not load this provider. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleBookNow = () => {
    if (isOwnProvider) return;
    if (!provider) return;
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (selectedServiceIds.length === 0) {
      Alert.alert('Choose a service', 'Please select a service before booking.');
      return;
    }
    router.push({
      pathname: '/booking/[providerId]',
      params: { providerId: provider.id, serviceId: selectedServiceIds[0], serviceIds: selectedServiceIds.join(','), ...(selectedBundleId ? { bundleId: selectedBundleId } : {}) },
    });
  };

  const handleAskQuestion = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (contacting) return;
    if (!provider?.user_id) {
      Alert.alert('Unavailable', 'This provider cannot receive questions right now. Please try again later.');
      return;
    }
    setContacting(true);
    try {
      const conversation = await chatService.createInquiry(provider.user_id);
      router.push({ pathname: '/chat/[counterpartAuthId]', params: { counterpartAuthId: String(provider.user_id), conversationId: String(conversation.id), conversationType: 'inquiry', counterpartName: provider.business_name || '' } });
    } catch (err: any) {
      Alert.alert('Could not start inquiry', err?.friendlyMessage || 'Please try again.');
    } finally {
      setContacting(false);
    }
  };

  const handleConsult = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (!provider?.user_id || !consultation || contacting) return;
    setContacting(true);
    try {
      const created = await chatService.createConsultation({
        provider_auth_id: provider.user_id,
        specialty: consultation.specialty || categoryLabel,
        fee: Number(consultation.consultation_fee),
        currency: consultation.currency || 'NGN',
      });
      router.push({ pathname: '/consultation/payment' as any, params: { consultationId: String(created.consultation.id), conversationId: String(created.conversation.id), providerAuthId: String(provider.user_id), providerName: provider.business_name || '', specialty: consultation.specialty || categoryLabel || '', fee: String(consultation.consultation_fee ?? ''), currency: consultation.currency || 'NGN' } });
    } catch (err: any) {
      Alert.alert('Could not start consultation', err?.friendlyMessage || 'Please try again.');
    } finally {
      setContacting(false);
    }
  };

  if (provider?.user_id && isBlocked(provider.user_id)) {
    return <BlockedNotice label="provider" onBack={() => router.back()} onUnblock={() => unblock(provider.user_id)} />;
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !provider) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <TouchableOpacity
          style={styles.backButtonFloating}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
          <Text style={[styles.emptyText, { color: colors.text }]}>{error || 'Provider not found.'}</Text>
          <Button title="Retry" onPress={loadData} variant="outline" />
        </View>
      </SafeAreaView>
    );
  }

  const categoryLabel = typeof provider.category === 'string' ? provider.category : '';
  const avatarUri = provider.avatarUrl || provider.user?.avatarUrl || provider.profileImage || provider.user?.profileImage || provider.profile_image_url || provider.avatar;
  const serviceNames = new Map(provider.services.map((service) => [Number(service.id), service.name]));
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const certName = certInfo?.name || (provider as any)?.certification_name || '';
  const certSpecialty = certInfo?.specialty || (provider as any)?.certification_specialty || '';
  const isCertified = !!(certInfo || (provider as any)?.is_certified);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Header / Cover */}
        <View style={styles.coverContainer}>
          {avatarUri ? (
            coverImageError ? (
              <View style={styles.coverFallback}>
                <Ionicons name="person" size={64} color={Colors.primary} />
              </View>
            ) : (
              <Image
                source={avatarUri.startsWith('http') ? { uri: avatarUri } : require('../../assets/images/app-icon.png')}
                style={styles.coverImage}
                contentFit="cover"
                onError={() => setCoverImageError(true)}
              />
            )
          ) : (
            <View style={styles.coverFallback}>
              <Ionicons name="person" size={64} color={Colors.primary} />
            </View>
          )}
          <TouchableOpacity
            style={styles.backButtonFloating}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <ReportBlockButton floating targetType="USER" targetId={provider.user_id} blockAuthId={provider.user_id} label="provider" />
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>{provider.business_name}</Text>
              <UsernameTag authId={provider.user_id} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <VerifiedBadge verified={isVerifiedProfile(provider)} size={18} />
                {(provider as any).provider_type === 'creator' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: `${colors.primary}18` }}>
                    <Ionicons name="camera-outline" size={13} color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>Content Creator</Text>
                  </View>
                ) : null}
                {isCertified ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: `${Colors.success}20` }}>
                    <Ionicons name="ribbon" size={13} color={Colors.success} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.success }}>Certified</Text>
                  </View>
                ) : null}
                <ProBadge pro={proIds.has(String(providerAuthIdOf(provider)))} size="md" />
                <LevelBadge level={growthPub?.level} size="md" />
                <FavoriteButton providerAuthId={provider.user_id} size={24} />
              </View>
              {!!categoryLabel && <Text style={[styles.category, { color: colors.textSecondary }]}>{categoryLabel}</Text>}
              <View style={{ marginTop: 4 }}><PresenceDot withLabel authId={providerAuthIdOf(provider)} /></View>
              <View style={{ marginTop: 6 }}>
                <RatingStars rating={provider.rating || provider.avgRating} count={provider.ratingCount ?? provider.reviewsCount ?? provider.review_count ?? reviews.length} createdAt={(provider as any).created_at} testID="provider-profile-rating" />
              </View>
            </View>
            <View style={[styles.titleActions, { marginLeft: 12 }]}>
              <TouchableOpacity onPress={() => Share.share({ title: provider.business_name, message: `${provider.business_name} on iStylist\n${provider.bio || ''}`, url: `https://app.istylist.online/provider/${provider.id}` })} accessibilityRole="button" accessibilityLabel="Share provider profile">
                <Ionicons name="share-social-outline" size={22} color={colors.text} />
              </TouchableOpacity>
              {!!String(provider.price_range ?? '').replace(/[₦$\s]/g, '') && (
                <Text style={[styles.priceRange, { color: colors.text }]}>{formatPriceRange(provider.price_range)}</Text>
              )}
            </View>
          </View>

          {!user && !isOwnProvider ? (
            <View testID="provider-guest-banner" style={[styles.guestBanner, { backgroundColor: `${Colors.primary}15`, borderColor: `${Colors.primary}40` }]}>
              <Ionicons name="sparkles-outline" size={20} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.guestBannerTitle, { color: colors.text }]}>Like what you see?</Text>
                <Text style={[styles.guestBannerText, { color: colors.textSecondary }]} numberOfLines={2}>
                  Sign up free to book {provider.business_name || 'this stylist'}, ask questions and pay securely.
                </Text>
              </View>
              <TouchableOpacity
                testID="provider-guest-banner-signup"
                style={[styles.guestBannerButton, { backgroundColor: Colors.primary }]}
                onPress={() => router.push('/(auth)/signup')}
                accessibilityRole="button"
                accessibilityLabel="Sign up to book"
              >
                <Text style={styles.guestBannerButtonText}>Sign up</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {isCertified ? (
            <View style={[styles.infoBanner, { backgroundColor: `${Colors.success}15` }]}>
              <Ionicons name="ribbon-outline" size={18} color={Colors.success} />
              <Text style={[styles.infoBannerText, { color: colors.text }]}>Certified: {certName || 'Verified professional'}{certSpecialty ? ` · ${certSpecialty}` : ''}</Text>
            </View>
          ) : null}

          {isOwnProvider ? (
            <View style={[styles.infoBanner, { backgroundColor: `${Colors.info}15` }]}>
              <Ionicons name="information-circle-outline" size={18} color={Colors.info} />
              <Text style={[styles.infoBannerText, { color: colors.text }]}>Providers cannot book their own services or purchase their own products.</Text>
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="star" size={16} color={Colors.warning} />
              <Text style={[styles.metaText, { color: colors.text }]}>
                {Number(provider.rating || provider.avgRating || 0).toFixed(1)} ({provider.ratingCount ?? provider.reviewsCount ?? provider.review_count ?? 0})
              </Text>
            </View>
            {(provider.location_address || provider.location) && provider.location !== 'Location not set' ? (
              <View style={styles.metaItem}>
                <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.metaText, { color: colors.text }]} numberOfLines={1}>
                  {provider.location_address || provider.location}
                </Text>
              </View>
            ) : null}
            {provider.gender === 'male' || provider.gender === 'female' ? (
              <View style={styles.metaItem}>
                <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.metaText, { color: colors.text }]}>{provider.gender === 'male' ? 'Male' : 'Female'}</Text>
              </View>
            ) : null}
          </View>

          {!!provider.bio && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>About</Text>
              <Text style={[styles.bio, { color: colors.textSecondary }]}>{provider.bio}</Text>
            </View>
          )}

          {!isOwnProvider && (
            <View style={styles.contactActions}>
              <Button title={contacting ? 'Opening...' : 'Ask a Question'} onPress={handleAskQuestion} variant="outline" disabled={contacting} loading={contacting} fullWidth />
              {consultation && <Button title={`Consult a Professional — ${formatCurrency(Number(consultation.consultation_fee))}`} onPress={handleConsult} disabled={contacting} fullWidth />}
            </View>
          )}

          {!!growthPub?.achievements?.length && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Achievements</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {growthPub.achievements.map((a) => (
                  <View key={a.key} style={{ backgroundColor: `${Colors.primary}15`, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 }}>
                    <Text style={{ color: colors.text, fontSize: 12 }}>{a.emoji} {a.title}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {workspace.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Our space</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {workspace.map((im, i) => (
                  <View key={i} style={{ width: 240 }}>
                    <RNImage source={{ uri: im.url }} style={{ width: 240, height: 170, borderRadius: 12 }} />
                    {im.caption ? <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>{im.caption}</Text> : null}
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {(provider as any).provider_type === 'creator' ? <CreatorKitCard authId={(provider as any).user_id} /> : null}
          {(provider as any).provider_type === 'event_planner' ? <RequestQuoteButton providerUserId={Number(id)} providerName={(provider as any).business_name || (provider as any).name} /> : null}

          {(((provider as any).provider_type === 'business') || (provider as any).account_type === 'business' || staff.length > 0) && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Staff</Text>
            {staff.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No staff members listed yet.</Text>
            ) : staff.map((member) => (
              <View key={member.id} style={[styles.staffCard, { backgroundColor: colors.surface }]}>
                <View style={styles.staffHeader}>
                  <ProfileAvatar uri={member.photo_url} name={member.name} size={64} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.staffName, { color: colors.text }]}>{member.name}</Text>
                    {!!member.role && <Text style={[styles.staffRole, { color: colors.textSecondary }]}>{member.role}</Text>}
                    {!!member.gender && ['male', 'female'].includes(String(member.gender).toLowerCase()) && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: `${colors.primary}18` }}>
                        <Ionicons name="people-outline" size={12} color={colors.primary} />
                        <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>{String(member.gender).toLowerCase() === 'male' ? 'Male' : 'Female'}</Text>
                      </View>
                    )}
                  </View>
                </View>
                {!!member.bio && <Text style={[styles.staffBio, { color: colors.textSecondary }]}>{member.bio}</Text>}
                <Text style={[styles.staffMeta, { color: colors.textSecondary }]}>Services: {
                  // Only services this provider still offers; an unknown id (a deleted service) is never shown as a number.
                  (member.service_ids || []).map((serviceId) => serviceNames.get(serviceId)).filter(Boolean).join(', ') || 'All services'
                }</Text>
                <Text style={[styles.staffMeta, { color: colors.textSecondary }]}>Schedule: {
                  (member.weekly || []).length === 0
                    ? 'Same as business hours'
                    : (member.weekly || []).filter((day) => day.is_available).map((day) => `${dayNames[day.day_of_week]} ${day.start_time || ''}-${day.end_time || ''}`).join(', ') || 'Not working at the moment'
                }</Text>
              </View>
            ))}
          </View>
          )}

          {/* Services */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Services</Text>
            {provider.services.length > 1 && (
              <Text style={[styles.emptyInline, { color: colors.textSecondary, marginBottom: 6 }]}>Tap more than one to book them together.</Text>
            )}
            {bundles.length > 0 && bundles.map((b) => (
              <TouchableOpacity
                key={`bundle-${b.id}`}
                style={[styles.serviceRow, { borderColor: Colors.primary }, selectedBundleId === String(b.id) && styles.serviceRowSelected]}
                onPress={() => { setSelectedServiceIds((b.service_ids || []).map((x: any) => String(x))); setSelectedBundleId(String(b.id)); }}
                accessibilityRole="button"
                accessibilityLabel={`Package ${b.name}`}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.serviceName, { color: colors.text }]}>Package: {b.name}</Text>
                  {b.description ? <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>{b.description}</Text> : null}
                  <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>
                    {(b.services || []).length} services · {b.minutes} min in total
                  </Text>
                  <BundleItems services={b.services} price={Number(b.price)} fullPrice={Number(b.full_price)} saving={Number(b.saving)} />
                </View>
                <Text style={[styles.servicePrice, { color: colors.text }]}>{formatCurrency(b.price)}</Text>
              </TouchableOpacity>
            ))}
            {provider.services.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No services listed yet.</Text>
            ) : (
              provider.services.map((service) => (
                <TouchableOpacity
                  key={service.id}
                  style={[
                    styles.serviceRow,
                    selectedServiceIds.includes(service.id) && styles.serviceRowSelected,
                    { borderColor: selectedServiceIds.includes(service.id) ? Colors.primary : colors.border },
                  ]}
                  onPress={() => { setSelectedBundleId(null); setSelectedServiceIds((cur) => (cur.includes(service.id) ? cur.filter((x) => x !== service.id) : [...cur, service.id])); }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${service.name}`}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.serviceName, { color: colors.text }]}>{service.name}</Text>
                    {!!service.description && (
                      <Text style={[styles.serviceDescription, { color: colors.textSecondary }]} numberOfLines={2}>
                        {service.description}
                      </Text>
                    )}
                    <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>
                      {service.duration} min
                      {service.in_store ? ' · In-store' : ''}
                      {service.home_service ? ' · Home service' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.servicePrice, { color: colors.text }]}>{formatCurrency(service.price)}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Portfolio, opening times and location */}
          <ProfileExtrasSection providerAuthId={providerAuthIdOf(provider)} />

          {/* Availability */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Availability</Text>
            {slots.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No open slots right now.</Text>
            ) : (
              <View style={styles.slotsWrap}>
                {slots.slice(0, 12).map((slot, idx) => (
                  <View key={`${slot}-${idx}`} style={[styles.slotChip, { borderColor: colors.border }]}>
                    <Text style={[styles.slotText, { color: colors.text }]}>{slot}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Reviews */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Reviews ({reviews.length})</Text>
            {reviews.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No reviews yet.</Text>
            ) : (
              reviews.map((review) => (
                <View key={review.id} style={[styles.reviewCard, { backgroundColor: colors.surface }]}>
                  <View style={styles.reviewHeader}>
                    <Text style={[styles.reviewer, { color: colors.text }]}>{review.customer_name}</Text>
                    <View style={styles.metaItem}>
                      <Ionicons name="star" size={14} color={Colors.warning} />
                      <Text style={[styles.metaText, { color: colors.text }]}>{review.rating}</Text>
                    </View>
                  </View>
                  {!!review.comment && <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>{review.comment}</Text>}
                </View>
              ))
            )}
          </View>

          {/* Feed Posts */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Feed Posts ({posts.length})</Text>
            {posts.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No posts yet.</Text>
            ) : (
              <FlatList
                data={posts}
                scrollEnabled={false}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <View style={[styles.postCard, { backgroundColor: colors.surface }]}>
                    {item.video_url ? (
                      <WebView
                        source={{ html: `<video controls playsinline style="width:100%;height:100%;object-fit:contain" src=${JSON.stringify(item.video_url)}></video>` }}
                        style={styles.postVideo}
                        allowsInlineMediaPlayback
                        mediaPlaybackRequiresUserAction
                      />
                    ) : item.image_url && (
                      <RNImage source={{ uri: item.image_url }} style={styles.postImage} resizeMode="cover" />
                    )}
                    {item.caption && (
                      <Text style={[styles.postCaption, { color: colors.textSecondary }]} numberOfLines={3}>
                        {item.caption}
                      </Text>
                    )}
                    <View style={styles.postMeta}>
                      <Text style={[styles.postMetaText, { color: colors.textSecondary }]}>
                        {item.likes_count || 0} likes · {item.comments_count || 0} comments
                      </Text>
                    </View>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Button title={isOwnProvider ? 'Unavailable' : 'Book Now'} onPress={handleBookNow} disabled={isOwnProvider} fullWidth size="large" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  emptyText: {
    fontSize: FontSizes.sm,
    textAlign: 'center',
  },
  emptyInline: {
    fontSize: FontSizes.sm,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  coverContainer: {
    width: '100%',
    height: 220,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonFloating: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    padding: Spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  titleActions: { alignItems: 'flex-end', gap: Spacing.sm },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  name: {
    fontSize: FontSizes.xl,
    fontWeight: 'bold',
  },
  category: {
    fontSize: FontSizes.sm,
    marginTop: 4,
  },
  priceRange: {
    fontSize: FontSizes.lg,
    fontWeight: '700',
  },
  guestBanner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: BorderRadius.md, borderWidth: 1, marginTop: Spacing.md },
  guestBannerTitle: { fontSize: FontSizes.sm, fontWeight: '700' },
  guestBannerText: { fontSize: FontSizes.xs, marginTop: 2 },
  guestBannerButton: { paddingHorizontal: Spacing.md, height: 36, borderRadius: BorderRadius.full, alignItems: 'center', justifyContent: 'center' },
  guestBannerButtonText: { color: '#fff', fontSize: FontSizes.sm, fontWeight: '700' },
  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm, borderRadius: BorderRadius.md, marginTop: Spacing.md },
  infoBannerText: { flex: 1, fontSize: FontSizes.sm, lineHeight: 19 },
  staffCard: { borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  staffHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  staffImage: { width: 64, height: 64, borderRadius: 32 },
  staffName: { fontSize: FontSizes.md, fontWeight: '700' },
  staffRole: { fontSize: FontSizes.sm, marginTop: 4 },
  staffBio: { fontSize: FontSizes.sm, lineHeight: 20, marginTop: Spacing.sm },
  staffMeta: { fontSize: FontSizes.xs, lineHeight: 18, marginTop: Spacing.xs },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  metaText: {
    fontSize: FontSizes.sm,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: FontSizes.md,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  bio: {
    fontSize: FontSizes.sm,
    lineHeight: 20,
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
  },
  serviceRowSelected: {
    backgroundColor: Colors.primary + '20',
    borderColor: Colors.primary,
  },
  serviceDescription: {
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  serviceName: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  serviceMeta: {
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  servicePrice: {
    fontSize: FontSizes.md,
    fontWeight: '700',
  },
  portfolioImage: {
    width: 120,
    height: 120,
    borderRadius: BorderRadius.md,
    marginRight: Spacing.sm,
  },
  slotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  slotChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  slotText: {
    fontSize: FontSizes.xs,
    fontWeight: '600',
  },
  reviewCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewer: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  reviewComment: {
    fontSize: FontSizes.sm,
  },
  postCard: {
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  postImage: {
    width: '100%',
    height: 200,
  },
  postVideo: { width: '100%', height: 220, backgroundColor: '#000' },
  postCaption: {
    fontSize: FontSizes.sm,
    padding: Spacing.sm,
    lineHeight: 20,
  },
  postMeta: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  postMetaText: {
    fontSize: FontSizes.xs,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
  },
  contactActions: { gap: Spacing.sm, marginBottom: Spacing.lg },
});
