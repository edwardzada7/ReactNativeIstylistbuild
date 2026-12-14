import React, { useCallback, useMemo, useState } from 'react';
import { sessionLabel } from '../../src/utils/sessionStatus';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button, withAuthGate, ProfileAvatar, VerifiedBadge } from '../../src/components/common';
import { peopleService } from '../../src/services/people.service';
import { screenCache } from '../../src/utils/screenCache';
import { bookingService } from '../../src/services/booking.service';
import { reviewService } from '../../src/services/review.service';
import { walletService } from '../../src/services/wallet.service';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { formatCurrency } from '../../src/utils/currency';
import { derivePaymentStatus, getPaymentStatusMeta, formatStatusLabel } from '../../src/utils/walletHelpers';
import { Booking, Transaction, Wallet } from '../../src/types';
import { CANCELLED_STATUSES, isNoShowStatus, noShowResolution } from '../../src/utils/noShow';
import { BookingSupportButton } from '../../src/components/booking/BookingSupportButton';
import { PlacedAt } from '../../src/components/common/LiveClock';

const tabs = ['Upcoming', 'Completed', 'Cancelled', 'No-Show'];

const statusColors: Record<string, string> = {
  pending_payment: Colors.warning,
  pending: Colors.info,
  confirmed: Colors.info,
  completed: Colors.success,
  canceled: Colors.error,
  declined: Colors.error,
  no_show_pending: Colors.warning,
  user_no_show: Colors.error,
  provider_no_show: Colors.error,
  disputed: Colors.warning,
};

const PAYMENT_TONE_COLOR: Record<string, string> = {
  success: Colors.success,
  error: Colors.error,
  warning: Colors.warning,
  info: Colors.info,
  neutral: Colors.textMuted,
};

export default withAuthGate(Bookings, {
  icon: 'calendar-outline',
  title: 'Your bookings live here',
  message: 'Sign in to book stylists, pay securely and track your appointments.',
});

function Bookings() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [selectedTab, setSelectedTab] = useState('Upcoming');
  const [bookings, setBookings] = useState<Booking[]>(() => screenCache.get<Booking[]>('customer-bookings') || []);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [reviewedBookingIds, setReviewedBookingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(() => !screenCache.get('customer-bookings'));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [reviewModal, setReviewModal] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [bookingList, myReviews, walletData, txnData] = await Promise.all([
        bookingService.getBookings({ role: 'customer' }),
        reviewService.getMyReviews().catch(() => []),
        user?.auth_id ? walletService.getWallet(user.auth_id).catch(() => null) : Promise.resolve(null),
        user?.auth_id ? walletService.getTransactions(user.auth_id).catch(() => []) : Promise.resolve([]),
      ]);
      setBookings(screenCache.set('customer-bookings', bookingList));
      peopleService.enrichBookingProviders(bookingList).then((list) => setBookings(screenCache.set('customer-bookings', list))).catch(() => undefined);
      setReviewedBookingIds(new Set(myReviews.map((r) => r.booking_id)));
      setWallet(walletData);
      setTransactions(txnData);
    } catch (err: any) {
      console.error('[bookings] failed to load', err);
      setError(err?.friendlyMessage || 'Could not load your bookings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.auth_id]);

  // Refresh wallet + bookings every time this screen regains focus so
  // balance/escrow/status reflect any change made elsewhere (Top Up,
  // a provider marking a booking completed, an admin-side refund/release,
  // etc.) - never a stale locally-cached figure. This also covers the
  // initial mount/focus, so no separate mount-only effect is needed.
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (selectedTab === 'Upcoming') return ['pending_payment', 'pending', 'confirmed'].includes(b.status);
      if (selectedTab === 'Completed') return b.status === 'completed';
      if (selectedTab === 'Cancelled') return CANCELLED_STATUSES.includes(String(b.status).toLowerCase());
      if (selectedTab === 'No-Show') return isNoShowStatus(b.status);
      return true;
    });
  }, [bookings, selectedTab]);

  const handleCancel = (booking: Booking) => {
    Alert.alert('Cancel booking?', 'This cannot be undone.', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, cancel',
        style: 'destructive',
        onPress: async () => {
          setBusyId(booking.id);
          try {
            const updated = await bookingService.cancelBooking(booking.id, 'customer', user?.auth_id || '');
            setBookings((prev) => prev.map((b) => (b.id === booking.id ? updated : b)));
          } catch (err: any) {
            Alert.alert('Error', err?.friendlyMessage || 'Could not cancel this booking.');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const openReviewModal = (booking: Booking) => {
    setReviewRating(5);
    setReviewComment('');
    setReviewModal(booking);
  };

  const submitReview = async () => {
    if (!reviewModal) return;

    const bookingId = String(reviewModal.id ?? '').trim();
    const providerId = String(reviewModal.provider_id ?? reviewModal.provider_auth_id ?? '').trim();
    const normalizedRating = Number(reviewRating);
    const sanitizedComment = String(reviewComment ?? '').trim();

    if (!bookingId) {
      Alert.alert('Missing booking', 'This review is missing the booking reference.');
      return;
    }
    if (!Number.isFinite(normalizedRating) || Math.round(normalizedRating) < 1 || Math.round(normalizedRating) > 5) {
      Alert.alert('Invalid rating', 'Please select a rating between 1 and 5.');
      return;
    }
    if (!sanitizedComment) {
      Alert.alert('Review required', 'Please write a short review before submitting.');
      return;
    }

    setSubmittingReview(true);
    try {
      await reviewService.createReview({
        booking_id: bookingId,
        provider_id: providerId || undefined,
        rating: Math.round(normalizedRating),
        comment: sanitizedComment,
      });
      setReviewedBookingIds((prev) => new Set(prev).add(bookingId));
      setReviewModal(null);
      Alert.alert('Thank you!', 'Your review has been submitted.');
    } catch (err: any) {
      Alert.alert('Error', err?.friendlyMessage || 'Could not submit your review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handlePayFromWallet = async (booking: Booking) => {
    setBusyId(booking.id);
    try {
      if ((wallet?.balance ?? 0) < booking.total_amount) {
        Alert.alert(
          'Insufficient balance',
          `Your wallet balance (${formatCurrency(wallet?.balance ?? 0)}) is less than ${formatCurrency(
            booking.total_amount
          )}. Top up your wallet to complete this payment.`,
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Top Up Wallet', onPress: () => router.push('/wallet/topup') },
          ]
        );
        return;
      }
      await bookingService.payWithWallet(booking.id, user?.auth_id || '');
      Alert.alert('Payment Successful', 'Your booking is now paid and held in escrow.');
      loadData();
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.friendlyMessage || 'Could not process payment.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: colors.text }]}>My Bookings</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/play' as any)} accessibilityRole="button" accessibilityLabel="Play Stylist Run while you wait" style={{ marginRight: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.primary + '22' }}>
          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>🎮 Play</Text>
        </TouchableOpacity>
        <BookingSupportButton compact />
      </View>

      <View style={styles.tabs}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabButton, { backgroundColor: colors.surface }, selectedTab === tab && { backgroundColor: colors.primary }]}
            onPress={() => setSelectedTab(tab)}
            accessibilityRole="button"
            accessibilityLabel={tab}
          >
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tabText, { color: colors.textSecondary }, selectedTab === tab && { color: colors.text }]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.bookingsList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
          }
        >
          {error ? (
            <View style={styles.emptyState}>
              <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{error}</Text>
            </View>
          ) : filteredBookings.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={64} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No bookings found</Text>
            </View>
          ) : (
            filteredBookings.map((item) => (
              <View key={item.id} style={[styles.bookingCard, { backgroundColor: colors.surface }]}>
                {item.is_group ? (
                  <TouchableOpacity
                    onPress={() => (item.group_for_me ? router.push('/party' as any) : router.push(`/party/${item.group_id}` as any))}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: `${colors.primary}20`, marginBottom: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Open group booking"
                  >
                    <Ionicons name="people" size={14} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
                      Group booking · {item.group_title || ''}{item.group_for_name ? ` · for ${item.group_for_name}` : ''}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                <View style={styles.bookingHeader}>
                  <TouchableOpacity
                    style={[styles.providerIcon, { backgroundColor: colors.surfaceLight }]}
                    onPress={() => router.push(`/provider/${item.provider_id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={item.provider_name}
                  >
                    <ProfileAvatar uri={item.provider_avatar} name={item.provider_name} size={48} type="provider" authId={item.provider_auth_id} />
                  </TouchableOpacity>
                  <View style={styles.bookingInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.providerName, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>{item.provider_name}</Text>
                      <VerifiedBadge verified={item.provider_verified} size={15} />
                    </View>
                    <Text style={[styles.serviceName, { color: colors.textSecondary }]}>{item.service_name}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${statusColors[item.status] || colors.textMuted}20` },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: statusColors[item.status] || colors.textMuted }]}
                    >
                      {sessionLabel(item)}
                    </Text>
                  </View>
                </View>

                <PlacedAt iso={item.created_at} style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 6 }} />
                <View style={styles.bookingDetails}>
                  <View style={styles.detailItem}>
                    <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                    <Text style={[styles.detailText, { color: colors.text }]}>{item.date}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                    <Text style={[styles.detailText, { color: colors.text }]}>{item.time}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Ionicons name="cash-outline" size={16} color={colors.textSecondary} />
                    <Text style={[styles.detailText, { color: colors.text }]}>{formatCurrency(item.total_amount)}</Text>
                  </View>
                </View>

                {isNoShowStatus(item.status) && (() => {
                  const res = noShowResolution(item, 'customer');
                  return (
                    <View style={[styles.paymentBadge, { backgroundColor: `${res.color}18`, flexDirection: 'column', alignItems: 'flex-start', gap: 2 }]}>
                      <Text style={[styles.paymentBadgeText, { color: res.color, fontWeight: '700' }]}>{res.label}</Text>
                      <Text style={[styles.paymentBadgeText, { color: colors.textSecondary }]}>{res.detail}</Text>
                      <BookingSupportButton booking={item} />
                    </View>
                  );
                })()}

                {(() => {
                  const paymentKey = derivePaymentStatus(item, transactions);
                  const paymentMeta = getPaymentStatusMeta(paymentKey);
                  return (
                    <View
                      style={[
                        styles.paymentBadge,
                        { backgroundColor: `${PAYMENT_TONE_COLOR[paymentMeta.tone]}18` },
                      ]}
                    >
                      <Ionicons name="shield-checkmark-outline" size={12} color={PAYMENT_TONE_COLOR[paymentMeta.tone]} />
                      <Text style={[styles.paymentBadgeText, { color: PAYMENT_TONE_COLOR[paymentMeta.tone] }]}>
                        {paymentMeta.label}
                      </Text>
                    </View>
                  );
                })()}

                {/* GROUND TRUTH (Phase 6.1): web's canCustomerPay is exactly
                    `booking.status === "pending_payment"` - "pending" means
                    already paid, awaiting the provider's confirmation, so
                    the Pay button must never show for it. */}
                {item.status === 'pending_payment' && !item.group_for_me && (
                  <TouchableOpacity
                    style={[styles.payNowButton, { backgroundColor: colors.primary }]}
                    onPress={() => handlePayFromWallet(item)}
                    disabled={busyId === item.id}
                    accessibilityRole="button"
                    accessibilityLabel="Pay from wallet"
                  >
                    {busyId === item.id ? (
                      <ActivityIndicator size="small" color={colors.text} />
                    ) : (
                      <>
                        <Ionicons name="wallet-outline" size={16} color={colors.text} />
                        <Text style={[styles.payNowButtonText, { color: colors.text }]}>Pay from Wallet</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {/* GROUND TRUTH (Phase 6.1): web's canCustomerCancel includes
                    pending_payment, pending AND confirmed. */}
                {['pending_payment', 'pending', 'confirmed'].includes(item.status) && !item.group_for_me && (
                  <View style={styles.bookingActions}>
                    <TouchableOpacity
                      style={[styles.actionButtonSecondary, { backgroundColor: colors.surfaceLight }]}
                      onPress={() => handleCancel(item)}
                      disabled={busyId === item.id}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel booking"
                    >
                      {busyId === item.id ? (
                        <ActivityIndicator size="small" color={colors.text} />
                      ) : (
                        <Text style={[styles.actionButtonTextSecondary, { color: colors.text }]}>Cancel</Text>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButtonSecondary, { backgroundColor: colors.surfaceLight }]}
                      onPress={() => {
                        const providerAuthId = item.provider_auth_id || item.provider_id;
                        if (!providerAuthId || !item.id) {
                          Alert.alert('Chat unavailable', 'We could not find this provider for chat. Please pull to refresh and try again.');
                          return;
                        }
                        router.push({
                          pathname: '/chat/[counterpartAuthId]',
                          params: {
                            counterpartAuthId: String(providerAuthId),
                            counterpartName: item.provider_name || '',
                            bookingId: String(item.id),
                            conversationType: 'booking',
                          },
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Chat with provider"
                    >
                      <Ionicons name="chatbubble-outline" size={16} color={colors.text} />
                      <Text style={[styles.actionButtonTextSecondary, { color: colors.text }]}>Chat</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButtonPrimary, { backgroundColor: colors.primary }]}
                      onPress={() => router.push(`/bookings/${item.id}`)}
                      accessibilityRole="button"
                      accessibilityLabel="View Details"
                    >
                      <Text style={[styles.actionButtonTextPrimary, { color: colors.text }]}>View Details</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {item.status === 'completed' && !reviewedBookingIds.has(item.id) && (
                  <TouchableOpacity
                    style={[styles.reviewButton, { backgroundColor: `${colors.primary}20` }]}
                    onPress={() => openReviewModal(item)}
                    accessibilityRole="button"
                    accessibilityLabel="Leave a review"
                  >
                    <Ionicons name="star-outline" size={16} color={colors.primary} />
                    <Text style={[styles.reviewButtonText, { color: colors.primary }]}>Leave a Review</Text>
                  </TouchableOpacity>
                )}
                {item.status === 'completed' && reviewedBookingIds.has(item.id) && (
                  <View style={styles.reviewedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                    <Text style={[styles.reviewedBadgeText, { color: colors.success }]}>Reviewed</Text>
                  </View>
                )}
                {['completed', 'cancelled', 'canceled'].includes(item.status) && !!item.provider_id && (
                  <TouchableOpacity
                    testID={`booking-rebook-${item.id}`}
                    style={[styles.reviewButton, { backgroundColor: colors.primary, marginTop: Spacing.sm }]}
                    onPress={() => router.push({
                      pathname: '/booking/[providerId]',
                      params: item.service_id
                        ? { providerId: String(item.provider_id), serviceId: String(item.service_id) }
                        : { providerId: String(item.provider_id) },
                    })}
                    accessibilityRole="button"
                    accessibilityLabel="Book again"
                  >
                    <Ionicons name="refresh" size={16} color="#fff" />
                    <Text style={[styles.reviewButtonText, { color: '#fff' }]}>Book Again</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal visible={!!reviewModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Rate your experience</Text>
              <TouchableOpacity
                onPress={() => setReviewModal(null)}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>{reviewModal?.provider_name}</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setReviewRating(star)}
                  accessibilityRole="button"
                  accessibilityLabel={`${star} star`}
                >
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={36}
                    color={colors.warning}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.commentInput, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="Share details of your experience..."
              placeholderTextColor={colors.textMuted}
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
            />
            <Button
              title="Submit Review"
              onPress={submitReview}
              loading={submittingReview}
              fullWidth
              size="large"
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: 'bold',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  tabText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  bookingsList: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  bookingCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  bookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  providerIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  bookingInfo: {
    flex: 1,
  },
  providerName: {
    fontSize: FontSizes.md,
    fontWeight: '600',
    marginBottom: 2,
  },
  serviceName: {
    fontSize: FontSizes.sm,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  statusText: {
    fontSize: FontSizes.xs,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  bookingDetails: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: FontSizes.sm,
  },
  paymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  paymentBadgeText: { fontSize: FontSizes.xs, fontWeight: '600' },
  payNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  payNowButtonText: { fontSize: FontSizes.sm, fontWeight: '700' },
  bookingActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButtonSecondary: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
  actionButtonTextSecondary: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  actionButtonPrimary: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
  },
  actionButtonTextPrimary: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  reviewButtonText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  reviewedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
  },
  reviewedBadgeText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: FontSizes.lg,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: FontSizes.sm,
    marginBottom: Spacing.md,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  commentInput: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: FontSizes.sm,
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: Spacing.lg,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl * 2,
  },
  emptyText: {
    fontSize: FontSizes.md,
    marginTop: Spacing.md,
  },
});