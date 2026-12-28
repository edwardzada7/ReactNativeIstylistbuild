import { CreatorCalendar } from '../../src/components/creator/CreatorCalendar';
import { UsernameShowcase } from '../../src/components/profile/UsernameShowcase';
import { UsernamePrompt } from '../../src/components/profile/UsernamePrompt';
import { LiveClock } from '../../src/components/common/LiveClock';
import { CreatorDashboardCard } from '../../src/components/creator/CreatorDashboardCard';
import { EventPlannerCard } from '../../src/components/events/EventPlannerCard';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ProviderQueue } from '../../src/components/booking/ProviderQueue';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { CustomRequestBanner } from '../../src/components/customRequests/CustomRequestBanner';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { BrandLogo } from '../../src/components/branding';
import { ProfileAvatar } from '../../src/components/common';
import { LocationChip } from '../../src/components/common/LocationChip';
import { useAuth } from '../../src/contexts/AuthContext';
import { AppTour } from '../../src/components/onboarding/AppTour';
import { setIsCreator } from '../../src/utils/accountKind';
import { useTheme } from '../../src/contexts/ThemeContext';
import { bookingService } from '../../src/services/booking.service';
import { peopleService } from '../../src/services/people.service';
import { providerService } from '../../src/services/provider.service';
import { notificationService } from '../../src/services/notification.service';
import { ChatIconWithBadge } from '../../src/components/chat/ChatIconWithBadge';
import { shopService, Order } from '../../src/services/shop.service';
import { walletService } from '../../src/services/wallet.service';
import apiService from '../../src/services/api';
import { isVerifiedProfile } from '../../src/components/common';
import { formatCurrency } from '../../src/utils/currency';
import { Booking, Provider } from '../../src/types';
import { formatRating } from '../../src/utils/display';
import { screenCache } from '../../src/utils/screenCache';
import { EventsStrip, ProBadge } from '../../src/components/common';
import { ProviderChecklist } from '../../src/components/onboarding/ProviderChecklist';
import { SeasonBanner } from '../../src/components/season/SeasonBanner';
import { growthService, GrowthMe } from '../../src/services/growth.service';
import { useDashboardLayout, BLOCK_NAMES } from '../../src/hooks/useDashboardLayout';

const isSameDay = (isoDate: string) => {
  if (!isoDate) return false;
  const today = new Date();
  const d = new Date(isoDate);
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
};

const serviceModes = (description?: string | null) => {
  const text = (description || '').trim();
  if (!/^modes:/i.test(text)) return text;
  const labels: Record<string, string> = { in_store: 'In store', home: 'Home visit', travel: 'Travel' };
  return text.replace(/^modes:/i, '').split(',').map((m) => labels[m.trim()] || m.trim()).filter(Boolean).join(' · ');
};

const bookingTitle = (b: Booking) => (b.service_name && b.service_name !== 'Service' ? b.service_name : b.services?.[0]?.service_name || 'Booking');
const bookingAmount = (b: Booking) => b.total_amount || (b.services || []).reduce((sum: number, line: any) => sum + Number(line.price || 0), 0);
const bookingWhen = (b: Booking) => [b.date, b.time].filter(Boolean).join(' · ');

export default function ProviderDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const providerId = user?.id;

  const cachedDash = screenCache.get<{ bookingList: Booking[]; providerProfile: Provider | null; providerOrders: Order[] }>('provider-dashboard');
  const [growth, setGrowth] = useState<GrowthMe | null>(null);
  const layout = useDashboardLayout();
  useEffect(() => { growthService.getMine().then(setGrowth).catch(() => undefined); }, []);
  const [certLine, setCertLine] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<'individual' | 'business' | 'creator' | 'event_planner' | null>(null);
  useEffect(() => {
    if (!user?.auth_id) return;
    providerService.getCertification(user.auth_id).then((r) => {
      const c = r?.certification;
      setCertLine(r?.status === 'approved' ? `${c?.certification_name || 'Verified professional'}${c?.specialty ? ` · ${c.specialty}` : ''}` : null);
    }).catch(() => undefined);
  }, [user?.auth_id]);
  const [bookings, setBookings] = useState<Booking[]>(cachedDash?.bookingList || []);
  const [shopOrders, setShopOrders] = useState<Order[]>(cachedDash?.providerOrders || []);
  const [profile, setProfile] = useState<Provider | null>(cachedDash?.providerProfile || null);
  const [loading, setLoading] = useState(!cachedDash);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ plan?: string; planEnds?: string; boosts: number } | null>(null);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.count || 0);
    } catch (err) {
      console.error('[provider-dashboard] failed to load unread count', err);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!providerId) return;
    try {
      setError(null);
      const [bookingList, providerProfile, providerOrders] = await Promise.all([
        bookingService.getBookings({ role: 'provider' }),
        providerService.getProviderFullProfile(providerId).catch(() => null),
        user?.auth_id ? shopService.getProviderOrders(user.auth_id).catch(() => [] as Order[]) : Promise.resolve([] as Order[]),
      ]);
      setBookings(bookingList);
      peopleService.enrichBookingCustomers(bookingList).then(setBookings).catch(() => undefined);
      setShopOrders(providerOrders);
      setProfile(providerProfile);
      screenCache.set('provider-dashboard', { bookingList, providerProfile, providerOrders });
      refreshUnreadCount();
      apiService.get<{ account_type?: string; provider_type?: string }>('/me/account-type').then((r) => { setIsCreator(r?.provider_type === 'creator'); setAccountType(r?.provider_type === 'creator' ? 'creator' : r?.provider_type === 'event_planner' ? 'event_planner' : r?.account_type === 'business' ? 'business' : 'individual'); }).catch(() => undefined);
      // Read-only plan/boost status. Plans and boosts are bought on the website, never in the app.
      apiService.get<any>('/promo/me').then((r) => {
        const sub = r?.subscription;
        setPromo({ plan: sub?.plan_name, planEnds: sub?.ends_at, boosts: (r?.promotions || []).filter((p: any) => p.live).length });
      }).catch(() => undefined);
      if (user?.auth_id) walletService.getWallet(user.auth_id).then((w) => setWalletBalance(Number(w?.balance ?? 0))).catch(() => undefined);
    } catch (err: any) {
      console.error('[provider-dashboard] failed to load', err);
      setError(err?.friendlyMessage || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [providerId, user?.auth_id, refreshUnreadCount]);

  // Refresh dashboard stats every time it regains focus - covers a
  // just-paid booking, a status change made on the Bookings tab, or an
  // escrow release that happened while this screen wasn't visible. Also
  // covers the initial mount/focus, so no separate mount-only effect is
  // needed.
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Statuses that mean the booking did not go ahead (used to hide them from today's schedule).
  const cancelledStatuses = ['canceled', 'cancelled', 'declined', 'rejected', 'no_show_pending', 'user_no_show', 'provider_no_show', 'disputed', 'no_response'];
  // Truly cancelled/declined bookings only - no-shows and disputes are counted separately.
  const cancelledOnly = ['canceled', 'cancelled', 'declined', 'rejected'];
  const { todays, pending, upcoming, completed, cancelled, totalEarnings, pendingPayout } = useMemo(() => {
    const todays = bookings.filter((b) => isSameDay(b.scheduled_at) && !cancelledStatuses.includes((b.status || '').toLowerCase()));
    const pending = bookings.filter((b) => b.status === 'pending');
    const upcoming = bookings.filter((b) => ['confirmed', 'arrived'].includes((b.status || '').toLowerCase()));
    const completed = bookings.filter((b) => b.status === 'completed');
    const cancelled = bookings.filter((b) => cancelledOnly.includes((b.status || '').toLowerCase()));
    const totalEarnings = completed.reduce((sum, b) => sum + bookingAmount(b), 0);
    // Real earnings still tied up in active (unfinished) bookings - a
    // best-effort "pending" figure derived from real booking data since the
    // API has no dedicated earnings/escrow endpoint.
    const pendingPayout = upcoming.reduce((sum, b) => sum + (b.total_amount || 0), 0);
    return { todays, pending, upcoming, completed, cancelled, totalEarnings, pendingPayout };
  }, [bookings]);

  const analytics = useMemo(() => {
    const total = bookings.length;
    const pendingCount = bookings.filter((b) => (b.status || '').toLowerCase() === 'pending').length;
    const unpaidCount = bookings.filter((b) => (b.status || '').toLowerCase() === 'pending_payment').length;
    const completedCount = bookings.filter((b) => (b.status || '').toLowerCase() === 'completed').length;
    const cancelledCount = bookings.filter((b) => cancelledOnly.includes((b.status || '').toLowerCase())).length;
    const noShowCount = bookings.filter((b) => ['no_show_pending', 'user_no_show', 'provider_no_show', 'disputed'].includes((b.status || '').toLowerCase())).length;
    const noResponseCount = bookings.filter((b) => (b.status || '').toLowerCase() === 'no_response').length;
    const cancelRate = total ? Math.round((cancelledCount / total) * 100) : 0;
    return { total, pendingCount, unpaidCount, completedCount, cancelledCount, noShowCount, noResponseCount, cancelRate };
  }, [bookings]);

  const servicePreview = useMemo(() => (profile?.services || []).slice(0, 3), [profile?.services]);

  const orderStats = useMemo(() => {
    const total = shopOrders.length;
    const pending = shopOrders.filter((order) => ['pending', 'accepted'].includes((order.status || '').toLowerCase())).length;
    const processing = shopOrders.filter((order) => ['processing', 'ready'].includes((order.status || '').toLowerCase())).length;
    const delivered = shopOrders.filter((order) => (order.status || '').toLowerCase() === 'delivered').length;
    return { total, pending, processing, delivered };
  }, [shopOrders]);

  const actionItems = [
    { key: 'bookings', count: pending.length, label: pending.length === 1 ? 'booking waiting for you' : 'bookings waiting for you', onPress: () => router.push('/(provider)/bookings') },
    { key: 'noshow', count: analytics.noShowCount, label: analytics.noShowCount === 1 ? 'no-show to review' : 'no-shows to review', onPress: () => router.push('/(provider)/bookings') },
    { key: 'orders', count: orderStats.pending, label: orderStats.pending === 1 ? 'shop order to process' : 'shop orders to process', onPress: () => router.push('/(provider)/orders') },
  ].filter((item) => item.count > 0);

  const checklist = [
    { key: 'kyc', done: isVerifiedProfile(profile) || isVerifiedProfile(user), label: 'Verify your identity', onPress: () => router.push('/(provider)/kyc') },
    { key: 'photo', done: !!(user?.profile_image_url || user?.avatar || (profile as any)?.profile_image_url || (profile as any)?.avatarUrl || (profile as any)?.profileImage || (profile as any)?.avatar || (profile as any)?.user?.profile_image_url || (profile as any)?.user?.avatarUrl), label: 'Add a profile photo', onPress: () => router.push('/(provider)/profile') },
    { key: 'services', done: (profile?.services?.length ?? 0) > 0, label: 'Add your services', onPress: () => router.push('/(provider)/services') },
  ];
  const checklistOpen = checklist.filter((item) => !item.done);

  const isBusiness = accountType === 'business' || (user as any)?.account_type === 'business' || (profile as any)?.provider_type === 'business';

  const quickActions = [
    { icon: 'time-outline', label: 'Availability', onPress: () => router.push('/(provider)/availability') },
    ...(isBusiness ? [
      { icon: 'people-outline', label: 'Manage Staff', onPress: () => router.push('/(provider)/staff') },
      { icon: 'storefront-outline', label: 'Shop Photos', onPress: () => router.push('/(provider)/workspace' as any) },
    ] : []),
    { icon: 'calendar-outline', label: 'My Events', onPress: () => router.push('/events/manage' as any) },
    { icon: 'cut-outline', label: 'Services', onPress: () => router.push('/(provider)/services') },
    { icon: 'star-outline', label: 'Reviews', onPress: () => router.push('/(provider)/reviews') },
    { icon: 'wallet-outline', label: 'Wallet', onPress: () => router.push('/(provider)/wallet') },
    { icon: 'person-outline', label: 'Profile', onPress: () => router.push('/(provider)/profile') },
    { icon: 'settings-outline', label: 'Settings', onPress: () => router.push('/settings') },
    { icon: 'add-circle-outline', label: 'Create Post', onPress: () => router.push('/(provider)/create-post') },
    { icon: 'share-social-outline', label: 'Share & Grow', onPress: () => router.push('/(provider)/share-kit' as any) },
    { icon: 'trending-up-outline', label: 'Referrals', onPress: () => router.push('/(provider)/referral-earnings' as any) },
  ];

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const renderBlock = (id: string): React.ReactNode => {
    switch (id) {
      case 'queue':
        return (
          <>
        {accountType === 'creator' ? <CreatorDashboardCard /> : null}
        {accountType === 'event_planner' ? <EventPlannerCard /> : null}
        <ProviderChecklist />
        <CustomRequestBanner variant="provider" />
        {accountType === 'creator' ? <CreatorCalendar /> : null}
        <ProviderQueue />
          </>
        );
      case 'events':
        return (
          <>
        <SeasonBanner />
        <EventsStrip />
          </>
        );
      case 'stats':
        return (
          <>
        {/* Stats */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{formatCurrency(totalEarnings)}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Earnings</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{formatCurrency(pendingPayout)}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Pending Payout</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{completed.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Completed Services</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {formatRating(profile?.rating)}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Average Rating</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{profile?.review_count ?? profile?.ratingCount ?? 0}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Reviews</Text>
          </View>
        </View>

          </>
        );
      case 'wallet':
        return (
          <>
        {/* Wallet */}
        {walletBalance !== null && (
          <View style={[styles.walletCard, { backgroundColor: colors.surface }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Wallet balance</Text>
              <Text style={[styles.statValue, { color: colors.text }]}>{formatCurrency(walletBalance)}</Text>
            </View>
            <TouchableOpacity style={[styles.walletButton, { backgroundColor: colors.primary }]} onPress={() => router.push('/(provider)/withdraw')} accessibilityRole="button" accessibilityLabel="Withdraw">
              <Text style={styles.walletButtonText}>Withdraw</Text>
            </TouchableOpacity>
          </View>
        )}

          </>
        );
      case 'plan':
        return (
          <>
        {promo && (promo.plan || promo.boosts > 0) && (
          <View style={styles.section} testID="promo-status">
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Your plan</Text>
            <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
              {promo.plan ? `${promo.plan} active until ${new Date(promo.planEnds as string).toLocaleDateString()}.` : 'Free plan.'}
              {promo.boosts > 0 ? ` ${promo.boosts} boost${promo.boosts > 1 ? 's' : ''} running.` : ''}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: FontSizes.xs, marginTop: 4 }}>Manage your plan at istylist.online</Text>
          </View>
        )}

          </>
        );
      case 'attention':
        return (
          <>
        {/* Needs your attention */}
        {actionItems.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Needs your attention</Text>
            {actionItems.map((item) => (
              <TouchableOpacity key={item.key} style={[styles.bookingRow, { backgroundColor: colors.surface }]} onPress={item.onPress} accessibilityRole="button">
                <View style={[styles.attentionCount, { backgroundColor: colors.error }]}><Text style={styles.badgeText}>{item.count}</Text></View>
                <Text style={[styles.bookingService, { color: colors.text, flex: 1, marginLeft: Spacing.md }]}>{item.count} {item.label}</Text>
                <Ionicons name="chevron-forward-outline" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

          </>
        );
      case 'today':
        return (
          <>
        {/* Today */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Today</Text>
            <Text style={[styles.sectionCount, { color: colors.primary, backgroundColor: colors.surface }]}>{todays.length}</Text>
          </View>
          {todays.length === 0 ? (
            <TouchableOpacity onPress={() => router.push('/(provider)/availability')}>
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No appointments today. Tap to review your availability.</Text>
            </TouchableOpacity>
          ) : (
            todays.slice(0, 3).map((booking) => (
              <TouchableOpacity key={booking.id} style={[styles.bookingRow, { backgroundColor: colors.surface }]} onPress={() => router.push('/(provider)/bookings')} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bookingService, { color: colors.text }]}>{booking.time || 'Today'} · {bookingTitle(booking)}</Text>
                  <Text style={[styles.bookingMeta, { color: colors.textSecondary }]}>{booking.customer_name || 'Customer'}</Text>
                </View>
                <Text style={[styles.bookingAmount, { color: colors.text }]}>{formatCurrency(bookingAmount(booking))}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

          </>
        );
      case 'checklist':
        return (
          <>
        {/* Setup checklist (hidden once everything is done) */}
        {checklistOpen.length > 0 && (
          <View style={[styles.analyticsCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Finish setting up</Text>
            {checklist.map((item) => (
              <TouchableOpacity key={item.key} style={styles.checkRow} onPress={item.onPress} disabled={item.done} accessibilityRole="button">
                <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={item.done ? Colors.success : colors.textSecondary} />
                <Text style={[styles.bookingService, { color: item.done ? colors.textSecondary : colors.text, marginLeft: Spacing.md, flex: 1, textDecorationLine: item.done ? 'line-through' : 'none' }]}>{item.label}</Text>
                {!item.done && <Ionicons name="chevron-forward-outline" size={18} color={colors.textSecondary} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

          </>
        );
      case 'growth':
        return (
          <>
        {/* Games */}
        <TouchableOpacity onPress={() => router.push('/play' as any)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Play Stylist Run" testID="provider-play-card" style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <Ionicons name="game-controller-outline" size={26} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>Games</Text>
            <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>iStylist Run and Match. Play while you wait for your next client.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Growth / level */}
        <TouchableOpacity
          style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: `${Colors.primary}40` }}
          onPress={() => router.push('/(provider)/growth' as any)}
          accessibilityRole="button"
          accessibilityLabel="Open My Growth"
        >
          <Text style={{ color: colors.text, fontWeight: '700' }}>
            {growth?.level_info ? `${growth.level_info.emoji} ${growth.level_info.name} provider` : 'Your growth'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs, marginTop: 2 }}>
            {growth
              ? growth.next_info
                ? `${growth.growth.progress_pct}% of the way to ${growth.next_info.name} · profile ${growth.profile.percent}% complete`
                : "You're at the top level"
              : 'See your level, badges and profile progress'}
          </Text>
          {growth?.next_info && (
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E5E7EB', marginTop: 8, overflow: 'hidden' }}>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: Colors.primary, width: `${Math.max(3, growth.growth.progress_pct)}%` }} />
            </View>
          )}
        </TouchableOpacity>

          </>
        );
      case 'quick':
        return (
          <>
        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
          <View style={styles.actionsRow}>
            {quickActions.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={[styles.actionButton, { backgroundColor: colors.surface }]}
                onPress={action.onPress}
                accessibilityRole="button"
                accessibilityLabel={action.label}
              >
                <View style={[styles.actionIcon, { backgroundColor: colors.primary }]}>
                  <Ionicons name={action.icon as any} size={22} color="#fff" />
                </View>
                <Text style={[styles.actionLabel, { color: colors.text }]}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

          </>
        );
      case 'analytics':
        return (
          <>
        <View style={[styles.analyticsCard, { backgroundColor: colors.surface }]}> 
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Booking Analytics</Text>
            <Text style={[styles.sectionCount, { color: colors.primary, backgroundColor: colors.background }]}>{analytics.total}</Text>
          </View>
          <View style={styles.analyticsGrid}>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.total}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Total</Text>
            </View>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.pendingCount}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Pending</Text>
            </View>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.completedCount}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Completed</Text>
            </View>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.cancelledCount}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Cancelled</Text>
            </View>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.noShowCount}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>No-Show</Text>
            </View>
            <View style={styles.analyticsMetric}>
              <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.noResponseCount}</Text>
              <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>No Response</Text>
            </View>
            {analytics.unpaidCount > 0 && (
              <View style={styles.analyticsMetric}>
                <Text style={[styles.analyticsValue, { color: colors.text }]}>{analytics.unpaidCount}</Text>
                <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Unpaid</Text>
              </View>
            )}
          </View>
          <Text style={[styles.bookingMeta, { color: colors.textSecondary, marginTop: Spacing.sm }]}>Cancellation rate: {analytics.cancelRate}%</Text>
        </View>

          </>
        );
      case 'services':
        return (
          <>
        <View style={[styles.trayCard, { backgroundColor: colors.surface }]}> 
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Services</Text>
            <Text style={[styles.sectionCount, { color: colors.primary, backgroundColor: colors.background }]}>{profile?.services?.length ?? 0}</Text>
          </View>
          {servicePreview.length === 0 ? (
            <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>No services added yet.</Text>
          ) : (
            servicePreview.map((service, index) => (
              <View
                key={service.id}
                style={[styles.trayItem, index < servicePreview.length - 1 && { borderBottomColor: colors.border }]}
              >
                <View style={styles.trayItemDetails}>
                  <Text style={[styles.bookingService, { color: colors.text }]}>{service.name}</Text>
                  {!!serviceModes(service.description) && (
                    <Text style={[styles.bookingMeta, { color: colors.textSecondary }]} numberOfLines={2}>{serviceModes(service.description)}</Text>
                  )}
                </View>
                <Text style={[styles.bookingAmount, { color: colors.text }]}>{formatCurrency(service.price)}</Text>
              </View>
            ))
          )}
        </View>

          </>
        );
      case 'orders':
        return (
          <>
        <TouchableOpacity
          style={[styles.ordersCard, { backgroundColor: colors.surface }]}
          onPress={() => router.push('/(provider)/orders')}
          accessibilityRole="button"
          accessibilityLabel="Orders"
        >
          <View style={styles.ordersCardHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Orders</Text>
            <Ionicons name="chevron-forward-outline" size={18} color={colors.textSecondary} />
          </View>
          <View style={styles.ordersMetrics}>
            <View style={[styles.ordersMetricBlock, { backgroundColor: colors.background }]}>
              <Text style={[styles.ordersMetricValue, { color: colors.primary }]}>{orderStats.total}</Text>
              <Text style={[styles.ordersMetricLabel, { color: colors.textSecondary }]}>Total Orders</Text>
            </View>
            <View style={[styles.ordersMetricBlock, { backgroundColor: colors.background }]}>
              <Text style={[styles.ordersMetricValue, { color: colors.primary }]}>{orderStats.pending}</Text>
              <Text style={[styles.ordersMetricLabel, { color: colors.textSecondary }]}>Pending Orders</Text>
            </View>
            <View style={[styles.ordersMetricBlock, { backgroundColor: colors.background }]}>
              <Text style={[styles.ordersMetricValue, { color: colors.primary }]}>{orderStats.processing}</Text>
              <Text style={[styles.ordersMetricLabel, { color: colors.textSecondary }]}>Processing Orders</Text>
            </View>
            <View style={[styles.ordersMetricBlock, { backgroundColor: colors.background }]}>
              <Text style={[styles.ordersMetricValue, { color: colors.primary }]}>{orderStats.delivered}</Text>
              <Text style={[styles.ordersMetricLabel, { color: colors.textSecondary }]}>Delivered Orders</Text>
            </View>
          </View>
        </TouchableOpacity>

          </>
        );
      case 'bookings':
        return (
          <>
        {/* Booking summary rows */}
        {[
          { title: "Today's Bookings", data: todays },
          { title: 'Pending Bookings', data: pending },
          { title: 'Upcoming Bookings', data: upcoming },
          { title: 'Completed Bookings', data: completed },
          { title: 'Cancelled Bookings', data: cancelled },
        ].map((group) => (
          <View key={group.title} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{group.title}</Text>
              <Text style={[styles.sectionCount, { color: colors.primary, backgroundColor: colors.surface }]}>{group.data.length}</Text>
            </View>
            {group.data.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>Nothing here yet.</Text>
            ) : (
              group.data.slice(0, 3).map((booking) => (
                <TouchableOpacity
                  key={booking.id}
                  style={[styles.bookingRow, { backgroundColor: colors.surface }]}
                  onPress={() => router.push('/(provider)/bookings')}
                  accessibilityRole="button"
                  accessibilityLabel={`${bookingTitle(booking)} booking`}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bookingService, { color: colors.text }]}>{bookingTitle(booking)}</Text>
                    <Text style={[styles.bookingMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                      {[booking.customer_name, bookingWhen(booking)].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={[styles.bookingAmount, { color: colors.text }]}>{formatCurrency(bookingAmount(booking))}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        ))}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {accountType ? <AppTour role={accountType === 'creator' ? 'creator' : accountType === 'event_planner' ? 'event_planner' : 'provider'} /> : null}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <BrandLogo size={36} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.greeting, { color: colors.text }]} numberOfLines={1}>Hi, {user?.full_name?.split(' ')[0] || 'there'} 👋</Text>
              <View style={{ marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {promo?.plan ? <ProBadge pro size="md" /> : null}
                {accountType ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: `${colors.primary}18` }}>
                    <Ionicons name={accountType === 'business' ? 'business-outline' : accountType === 'creator' ? 'camera-outline' : accountType === 'event_planner' ? 'balloon-outline' : 'person-outline'} size={12} color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>{accountType === 'business' ? 'Business' : accountType === 'creator' ? 'Creator' : accountType === 'event_planner' ? 'Event Planner' : 'Independent Professional'}</Text>
                  </View>
                ) : null}
              </View>
              <LiveClock style={[styles.subGreeting, { color: colors.text, fontWeight: '800' }] as any} />
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: colors.surface }]}
              onPress={() => router.push('/messages')}
              accessibilityRole="button"
              accessibilityLabel="Chat"
            >
              <ChatIconWithBadge size={24} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: colors.surface }]}
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={24} color={colors.text} />
              {unreadCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.error }]}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: colors.surface }]}
              onPress={() => router.push('/(provider)/profile')}
              accessibilityRole="button"
              accessibilityLabel="Profile"
            >
              <ProfileAvatar uri={user?.profile_image_url || user?.avatar} size={26} type="provider" self />
            </TouchableOpacity>
          </View>
        </View>
        <UsernamePrompt profilePath="/(provider)/profile" />
        <UsernameShowcase displayName={(user as any)?.business_name || user?.full_name || 'You'} profilePath="/(provider)/profile" />
        <View style={{ paddingHorizontal: Spacing.lg, marginBottom: Spacing.md }}>
          <LocationChip wide target="/(provider)/profile" />
          {certLine ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <Ionicons name="ribbon-outline" size={16} color={colors.success} />
              <Text style={{ color: colors.text, fontSize: FontSizes.sm, fontWeight: '600', flexShrink: 1 }}>Certified: {certLine}</Text>
            </View>
          ) : null}
        </View>

        {layout.editing ? (
          <View style={styles.customizeBar}>
            <Text style={{ flex: 1, color: colors.textSecondary, fontSize: FontSizes.xs }}>Use the arrows to move a card, or hide it.</Text>
            <TouchableOpacity onPress={layout.reset} accessibilityRole="button"><Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Reset</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => layout.setEditing(false)} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '700' }}>Done</Text></TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.customizeBar} onPress={() => layout.setEditing(true)} accessibilityRole="button" accessibilityLabel="Customize dashboard">
            <Ionicons name="options-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600', marginLeft: 6 }}>Customize</Text>
          </TouchableOpacity>
        )}

        {error && (
          <View style={[styles.errorBanner, { backgroundColor: colors.surface }]}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
            <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          </View>
        )}

        {layout.order.map((id, idx) => {
          const isHidden = layout.hidden.includes(id);
          if (isHidden && !layout.editing) return null;
          return (
            <View key={id} style={layout.editing ? { marginHorizontal: Spacing.sm, marginBottom: Spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md } : { marginBottom: Spacing.md }}>
              {layout.editing ? (
                <View style={styles.blockHeader}>
                  <Text style={{ flex: 1, color: colors.text, fontWeight: '600' }}>{BLOCK_NAMES[id]}</Text>
                  <TouchableOpacity disabled={idx === 0} onPress={() => layout.move(id, -1)} style={styles.blockBtn} accessibilityLabel={`Move ${BLOCK_NAMES[id]} up`}><Ionicons name="arrow-up" size={20} color={idx === 0 ? colors.border : colors.text} /></TouchableOpacity>
                  <TouchableOpacity disabled={idx === layout.order.length - 1} onPress={() => layout.move(id, 1)} style={styles.blockBtn} accessibilityLabel={`Move ${BLOCK_NAMES[id]} down`}><Ionicons name="arrow-down" size={20} color={idx === layout.order.length - 1 ? colors.border : colors.text} /></TouchableOpacity>
                  <TouchableOpacity onPress={() => layout.toggle(id)} style={styles.blockBtn} accessibilityLabel={isHidden ? `Show ${BLOCK_NAMES[id]}` : `Hide ${BLOCK_NAMES[id]}`}><Ionicons name={isHidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={isHidden ? colors.textSecondary : colors.text} /></TouchableOpacity>
                </View>
              ) : null}
              <View style={isHidden ? { opacity: 0.4 } : undefined} pointerEvents={layout.editing ? 'none' : 'auto'}>{renderBlock(id)}</View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingBottom: Spacing.xl },
  customizeBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 16, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  blockHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: 6 },
  blockBtn: { padding: 8 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  profileAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  greeting: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  subGreeting: { fontSize: FontSizes.xs, marginTop: 2 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  errorText: { flex: 1, fontSize: FontSizes.sm },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flexBasis: '31%',
    flexGrow: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
  },
  statValue: { fontSize: FontSizes.md, fontWeight: 'bold' },
  statLabel: {
    fontSize: FontSizes.xs,
    textAlign: 'center',
    marginTop: 4,
  },
  section: { marginBottom: Spacing.lg, paddingHorizontal: Spacing.lg },
  analyticsCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  analyticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  analyticsMetric: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 80,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(0,0,0,0.02)',
    alignItems: 'center',
  },
  analyticsValue: { fontSize: FontSizes.md, fontWeight: '700' },
  analyticsLabel: { fontSize: FontSizes.xs, marginTop: 2 },
  trayCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  trayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  trayItemDetails: {
    flex: 1,
    minWidth: 0,
  },
  ordersCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  ordersCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  ordersMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  ordersMetricBlock: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
  },
  ordersMetricValue: {
    fontSize: FontSizes.md,
    fontWeight: '700',
  },
  ordersMetricLabel: {
    fontSize: FontSizes.xs,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '700' },
  sectionCount: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  emptyInline: { fontSize: FontSizes.sm },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.md },
  actionButton: { alignItems: 'center', justifyContent: 'flex-start', width: '31%', minHeight: 104, paddingVertical: Spacing.md, paddingHorizontal: 4, borderRadius: BorderRadius.lg },
  actionIcon: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  actionLabel: { fontSize: FontSizes.xs, textAlign: 'center', marginTop: 6 },
  walletCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.lg, borderRadius: BorderRadius.lg },
  walletButton: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 22 },
  walletButtonText: { color: '#fff', fontWeight: '700' },
  attentionCount: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  checkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm },
  bookingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  bookingService: { fontSize: FontSizes.sm, fontWeight: '600' },
  bookingMeta: { fontSize: FontSizes.xs, marginTop: 2 },
  bookingAmount: { fontSize: FontSizes.sm, fontWeight: '700', flexShrink: 0 },
});
