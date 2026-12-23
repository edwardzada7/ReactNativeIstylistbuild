// Booking Details screen. GROUND TRUTH (Phase 6.3 - verified against
// production web app source, frontend/src/screens/BookingDetailsScreen.jsx):
// mirrors the web's exact sections (Status, Person Info, Date & Time,
// Services, Notes, Actions) and exact action-visibility flags. The web
// screen has NO "escrow" or "wallet transaction reference" section/field
// anywhere - it was verified absent in the source, so none is invented
// here either.
import { SessionProgress } from '../../src/components/booking/SessionProgress';
import { sessionLabel } from '../../src/utils/sessionStatus';
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Linking, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { RescheduleCard } from '../../src/components/booking/RescheduleCard';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button } from '../../src/components/common';
import apiService from '../../src/services/api';
import { bookingService } from '../../src/services/booking.service';
import { peopleService } from '../../src/services/people.service';
import { walletService } from '../../src/services/wallet.service';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { formatCurrency } from '../../src/utils/currency';
import { formatStatusLabel } from '../../src/utils/walletHelpers';
import { parseServerDate } from '../../src/utils/date';
import { Booking } from '../../src/types';
import { CreatorProject } from '../../src/components/creator/CreatorProject';
import { SafetyPanel, inSafetyWindow } from '../../src/components/safety/SafetyPanel';
import { PlacedAt } from '../../src/components/common/LiveClock';
import { RatingPrompt } from '../../src/components/feedback/RatingPrompt';
import { TipButton } from '../../src/components/tips/TipButton';

// Matches web's formatDate exactly (booking_date is "YYYY-MM-DD").
function formatDate(dateStr?: string) {
  if (!dateStr) return 'Date TBD';
  const date = new Date(`${dateStr}T00:00:00`);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

// Matches web's formatTime exactly (booking_time is a raw "HH:MM" string).
function formatTime(timeStr?: string) {
  if (!timeStr) return 'Time TBD';
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10);
  const minutes = parts[1];
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes} ${ampm}`;
}

// One labelled line (icon + small label + value). Tappable when `onPress` is given (call / email).
function DetailRow({
  icon,
  label,
  value,
  onPress,
  muted,
  textColor,
  labelColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onPress?: () => void;
  muted?: boolean;
  textColor: string;
  labelColor: string;
}) {
  const content = (
    <View style={detailStyles.row}>
      <Ionicons name={icon} size={18} color={Colors.primary} style={detailStyles.icon} />
      <View style={detailStyles.textWrap}>
        <Text style={[detailStyles.label, { color: labelColor }]}>{label}</Text>
        <Text style={[detailStyles.value, { color: muted ? labelColor : textColor }]}>{value}</Text>
      </View>
    </View>
  );
  return onPress ? (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      {content}
    </TouchableOpacity>
  ) : (
    content
  );
}

const detailStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: Spacing.sm },
  icon: { marginTop: 2, marginRight: Spacing.sm },
  textWrap: { flex: 1 },
  label: { fontSize: FontSizes.xs },
  value: { fontSize: FontSizes.md, fontWeight: '600', marginTop: 2 },
});

const STATUS_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  pending_payment: 'time-outline',
  pending: 'time-outline',
  confirmed: 'checkmark-circle-outline',
  completed: 'checkmark-done-circle-outline',
  canceled: 'close-circle-outline',
  declined: 'close-circle-outline',
  no_response: 'close-circle-outline',
  no_show_pending: 'alert-circle-outline',
  user_no_show: 'alert-circle-outline',
  provider_no_show: 'alert-circle-outline',
  disputed: 'warning-outline',
};

export default function BookingDetails() {
  const router = useRouter();
  const { id, reschedule } = useLocalSearchParams<{ id: string; reschedule?: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isProvider = user?.role === 'provider';
  const cap = (v?: string | null) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : '');
  const role: 'customer' | 'provider' = isProvider ? 'provider' : 'customer';

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchBooking = useCallback(async () => {
    if (!id) return;
    try {
      setError(null);
      const data = await bookingService.getBooking(String(id), role);
      setBooking(data);
      if (role === 'provider') {
        const [enriched] = await peopleService.enrichBookingCustomers([data]);
        setBooking(enriched);
      }
    } catch (err: any) {
      setError(err?.friendlyMessage || 'This booking does not exist or you do not have access to it.');
    } finally {
      setLoading(false);
    }
  }, [id, role]);

  useFocusEffect(
    useCallback(() => {
      fetchBooking();
    }, [fetchBooking])
  );

  const handleBack = () => {
    router.replace(isProvider ? '/(provider)/bookings' : '/(tabs)/bookings');
  };

  // The party who did NOT report the no-show can accept it or dispute it with a reason.
  const respondToNoShow = async (action: 'confirm' | 'dispute', reason?: string) => {
    if (!booking) return;
    const authId = String(user?.auth_id ?? '').trim();
    if (!authId) return;
    setUpdating(true);
    try {
      await apiService.post(`/bookings/${booking.id}/no-show/${action}`, { auth_id: authId, ...(reason ? { reason } : {}) });
      setDisputeOpen(false);
      setDisputeReason('');
      Alert.alert(
        action === 'confirm' ? 'No-show accepted' : 'Dispute sent',
        action === 'confirm'
          ? 'The booking has been finalised.'
          : 'Your reason was sent. An admin will review the dispute and the booking is on hold until then.'
      );
      await fetchBooking();
    } catch (err: any) {
      Alert.alert('Could not send your response', err?.friendlyMessage || err?.message || 'Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const confirmAcceptNoShow = () =>
    Alert.alert('Accept no-show?', 'You agree you did not attend. This finalises the booking and cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Accept', style: 'destructive', onPress: () => void respondToNoShow('confirm') },
    ]);

  const submitDispute = () => {
    const reason = disputeReason.trim();
    if (reason.length < 5) {
      Alert.alert('Add a reason', 'Please explain why you are disputing the no-show (at least a few words).');
      return;
    }
    void respondToNoShow('dispute', reason);
  };

  // Customer cancel: show the cancellation policy (free / late fee) before confirming.
  const confirmCustomerCancel = async () => {
    const authId = String(user?.auth_id ?? '').trim();
    if (!booking || !authId) return;
    try {
      setUpdating(true);
      const pol = await bookingService.cancelPolicy(booking.id, authId);
      setUpdating(false);
      if (pol?.state === 'closed') {
        Alert.alert('Cannot cancel now', pol.message);
        return;
      }
      const late = pol?.state === 'late';
      const money = late && pol.amount > 0
        ? `\n\nFee to provider: ${formatCurrency(pol.penalty_amount)}\nRefunded to your wallet: ${formatCurrency(pol.refund_amount)}`
        : '';
      Alert.alert(
        late ? 'Late cancellation fee applies' : 'Cancel this booking?',
        `${pol?.message || ''}${money}`,
        [
          { text: 'Keep booking', style: 'cancel' },
          { text: late ? 'Cancel and pay fee' : 'Yes, cancel', style: 'destructive', onPress: () => void handleStatusUpdate('canceled') },
        ]
      );
    } catch (err: any) {
      setUpdating(false);
      Alert.alert('Error', err?.friendlyMessage || 'Could not check the cancellation policy');
    }
  };

  const handleStatusUpdate = async (newStatus: string) => {
    if (!booking) return;

    const status = String(newStatus ?? '').trim();
    const authId = String(user?.auth_id ?? '').trim();
    if (!status) {
      Alert.alert('Missing status', 'A valid booking status is required.');
      return;
    }
    if (!authId) {
      Alert.alert('Missing profile', 'Your account is not available for this action.');
      return;
    }

    setUpdating(true);
    try {
      if (status === 'provider_no_show') {
        // Not a plain status change: it opens a report with a grace period
        // (POST /bookings/{id}/no-show/report) and the booking becomes no_show_pending.
        await apiService.post(`/bookings/${booking.id}/no-show/report`, { auth_id: authId });
        Alert.alert('No-show reported', 'The customer has been notified and can respond before the booking is finalised.');
      } else {
        const updated = await bookingService.updateBookingStatus(booking.id, status, role, authId);
        if (status === 'completed' && updated.awaiting_customer_confirmation) {
          Alert.alert('Sent for confirmation', `${updated.confirmer_name || 'The customer'} has been asked to confirm. Payment is released when they confirm, or automatically 24 hours after the session ends.`);
        }
      }
      await fetchBooking();
    } catch (err: any) {
      Alert.alert('Error', err?.friendlyMessage || 'Failed to update booking');
    } finally {
      setUpdating(false);
    }
  };

  const handlePayNow = async () => {
    if (!booking || !user?.auth_id) {
      Alert.alert('Error', 'Unable to process payment. Please try again.');
      return;
    }
    setProcessingPayment(true);
    try {
      const wallet = await walletService.getWallet(user.auth_id).catch(() => null);
      if ((wallet?.balance ?? 0) < booking.total_amount) {
        Alert.alert(
          'Insufficient balance',
          `Need ${formatCurrency(booking.total_amount)}, have ${formatCurrency(wallet?.balance ?? 0)}.`,
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Top Up', onPress: () => router.push('/wallet/topup') },
          ]
        );
        return;
      }
      await bookingService.payWithWallet(booking.id, user.auth_id);
      Alert.alert('Payment Successful', 'Your booking has been confirmed.');
      await fetchBooking();
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.friendlyMessage || 'Payment failed. Please try again.');
    } finally {
      setProcessingPayment(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.warning} />
          <Text style={[styles.notFoundTitle, { color: colors.text }]}>Booking Not Found</Text>
          <Text style={[styles.notFoundText, { color: colors.textSecondary }]}>{error || 'This booking does not exist or you do not have access to it.'}</Text>
          <Button title="Go Back" onPress={handleBack} />
        </View>
      </SafeAreaView>
    );
  }

  // GROUND TRUTH (web BookingDetailsScreen.jsx) - exact action-visibility flags.
  const forGroupMember = !!booking.group_for_me; // booked for me by a group organiser: view only
  const canCustomerCancel = !isProvider && !forGroupMember && ['pending', 'confirmed', 'pending_payment'].includes(booking.status);
  const canCustomerPay = !isProvider && !forGroupMember && booking.status === 'pending_payment';
  const canProviderConfirm = isProvider && booking.status === 'pending';
  const canProviderDecline = isProvider && booking.status === 'pending';
  const startMs = (() => {
    const t = new Date(`${String(booking.date || '').slice(0, 10)}T${String(booking.time || '').slice(0, 5)}:00+01:00`).getTime();
    return Number.isFinite(t) ? t : null;
  })();
  const completeOpensAt = startMs != null ? startMs + 15 * 60 * 1000 : null;
  const awaitingConfirmation = isProvider && booking.status === 'confirmed' && !!booking.awaiting_customer_confirmation;
  const canProviderComplete = isProvider && booking.status === 'confirmed' && !awaitingConfirmation && (completeOpensAt == null || Date.now() >= completeOpensAt);
  const canProviderCancel = isProvider && ['pending', 'confirmed'].includes(booking.status) && booking.status !== 'pending';
  const canProviderMarkNoShow = isProvider && booking.status === 'confirmed';
  const noShowPending = booking.status === 'no_show_pending';
  const iReportedNoShow = booking.no_show_reporter_role
    ? booking.no_show_reporter_role === role
    : booking.no_show_reported_by === user?.auth_id;
  const canRespondNoShow = noShowPending && !iReportedNoShow;
  const noShowDeadline = booking.no_show_deadline ? parseServerDate(booking.no_show_deadline) : null;
  const noShowDeadlineText =
    noShowDeadline && !Number.isNaN(noShowDeadline.getTime())
      ? noShowDeadline.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : null;
  const reporterLabel = booking.no_show_reporter_role === 'provider' ? 'The provider' : booking.no_show_reporter_role === 'customer' ? 'The customer' : 'The other party';
  const canRebook = !isProvider && ['completed', 'canceled', 'declined'].includes(booking.status);

  const services = booking.services && booking.services.length > 0 ? booking.services : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Booking Details</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {inSafetyWindow(booking) && <SafetyPanel booking={booking} isProvider={isProvider} />}
        <CreatorProject bookingId={booking.id} />
        {booking.is_group ? (
          <TouchableOpacity
            onPress={() => router.push((forGroupMember ? '/party' : `/party/${booking.group_id}`) as any)}
            disabled={isProvider}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, marginBottom: 12, backgroundColor: `${Colors.primary}18` }}
            accessibilityRole="button"
            accessibilityLabel="Open group booking"
          >
            <Ionicons name="people" size={18} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: Colors.primary, fontWeight: '700' }}>Group booking{booking.group_title ? ` · ${booking.group_title}` : ''}</Text>
              {booking.group_for_name ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>For {booking.group_for_name}{forGroupMember ? ' (booked for you)' : ''}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
          </TouchableOpacity>
        ) : null}
        {/* Status Card */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.statusRow}>
            <View style={styles.statusLeft}>
              <Ionicons name={STATUS_ICON[booking.status] || 'help-circle-outline'} size={32} color={Colors.primary} />
              <View>
                <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Status</Text>
                <Text style={[styles.statusBadgeText, { color: colors.text }]}>{sessionLabel(booking)}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Booking ID</Text>
              <Text style={[styles.bookingIdText, { color: colors.text }]}>#{booking.id}</Text>
            </View>
          </View>
        </View>

        {['confirmed', 'completed'].includes(booking.status) && (
          <SessionProgress booking={booking} isProvider={isProvider} onChanged={fetchBooking} />
        )}

        {['pending', 'confirmed'].includes(booking.status) && (
          <RescheduleCard bookingId={booking.id} autoOpen={reschedule === '1'} onChanged={fetchBooking} />
        )}

        {/* Person Info Card */}
        <TouchableOpacity
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={() => router.push(`/provider/${booking.provider_id}`)}
          disabled={isProvider}
          accessibilityRole="button"
          accessibilityLabel="View provider profile"
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{isProvider ? 'Customer' : 'Provider'}</Text>
              <Text style={[styles.personName, { color: colors.text }]}>{isProvider ? booking.customer_name || 'Customer' : booking.provider_name}</Text>
            </View>
            {!!(isProvider ? booking.customer_auth_id : booking.provider_auth_id) && (
              <TouchableOpacity
                style={styles.messageBtn}
                onPress={() =>
                  router.push({
                    pathname: '/chat/[counterpartAuthId]',
                    params: {
                      counterpartAuthId: String((isProvider ? booking.customer_auth_id : booking.provider_auth_id) ?? ''),
                      counterpartName: (isProvider ? booking.customer_name || 'Customer' : booking.provider_name) || '',
                      bookingId: String(booking.id),
                      conversationType: 'booking',
                    },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Message"
              >
                <Ionicons name="chatbubble-outline" size={18} color={Colors.primary} />
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>

        {/* Customer Details Card (provider view): who is booked and where to go */}
        {isProvider && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Customer Details</Text>
            <DetailRow
              icon="person-outline"
              label="Full name"
              value={booking.customer_name || 'Customer'}
              textColor={colors.text}
              labelColor={colors.textSecondary}
            />
            <DetailRow
              icon="location-outline"
              label="Location"
              value={booking.customer_address || booking.location || 'Location not provided'}
              muted={!(booking.customer_address || booking.location)}
              textColor={colors.text}
              labelColor={colors.textSecondary}
            />
            {!!booking.customer_area && (
              <DetailRow icon="map-outline" label="Area" value={booking.customer_area} textColor={colors.text} labelColor={colors.textSecondary} />
            )}
            {!!booking.customer_gender && (
              <DetailRow icon="male-female-outline" label="Gender" value={cap(booking.customer_gender)} textColor={colors.text} labelColor={colors.textSecondary} />
            )}
            {!!booking.customer_phone && (
              <DetailRow
                icon="call-outline"
                label="Phone"
                value={booking.customer_phone}
                onPress={() => Linking.openURL(`tel:${String(booking.customer_phone).replace(/\s+/g, '')}`).catch(() => undefined)}
                textColor={colors.text}
                labelColor={colors.textSecondary}
              />
            )}
            {!!booking.customer_email && (
              <DetailRow
                icon="mail-outline"
                label="Email"
                value={booking.customer_email}
                onPress={() => Linking.openURL(`mailto:${booking.customer_email}`).catch(() => undefined)}
                textColor={colors.text}
                labelColor={colors.textSecondary}
              />
            )}
          </View>
        )}

        {/* Date & Time Card */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Appointment</Text>
          <View style={styles.rowGap}>
            <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
            <Text style={[styles.rowText, { color: colors.text }]}>{formatDate(booking.date)}</Text>
          </View>
          <View style={styles.rowGap}>
            <Ionicons name="time-outline" size={18} color={Colors.primary} />
            <Text style={[styles.rowText, { color: colors.text }]}>{formatTime(booking.time)}</Text>
          </View>
          <PlacedAt iso={booking.created_at} label="Booking placed" style={{ color: colors.textSecondary, fontSize: 13, marginTop: 8 }} />
        </View>

        {/* Services Card */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Services</Text>
          {services ? (
            <>
              {services.map((s, idx) => (
                <View key={s.service_id ?? idx} style={styles.serviceLine}>
                  <View>
                    <Text style={[styles.serviceName, { color: colors.text }]}>{s.service_name}</Text>
                    {!!s.duration_minutes && <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>{s.duration_minutes} minutes</Text>}
                  </View>
                  {s.price != null && <Text style={[styles.servicePrice, { color: colors.text }]}>{formatCurrency(s.price)}</Text>}
                </View>
              ))}
              {(() => {
                const travel = Number(booking.travel_fee || 0);
                const fee = Number(booking.platform_fee_amount || 0);
                const vat = Number(booking.vat_amount || 0);
                const subtotal = services.reduce((n, s) => n + Number(s.price || 0), 0);
                const line = (label: string, value: string, muted?: boolean) => (
                  <View key={label} style={[styles.serviceLine, { marginTop: 2 }]}>
                    <Text style={[styles.serviceMeta, { color: muted ? colors.textSecondary : colors.text }]}>{label}</Text>
                    <Text style={[styles.serviceMeta, { color: muted ? colors.textSecondary : colors.text }]}>{value}</Text>
                  </View>
                );
                const taken = fee + (booking.vat_mode === 'added' ? vat : 0);
                return (
                  <View style={{ marginTop: 6 }}>
                    {travel > 0 ? line('Services', formatCurrency(subtotal)) : null}
                    {travel > 0 ? line('Travel fee', formatCurrency(travel)) : null}
                    {line('Tax', `${formatCurrency(0)} · none added to the price`, true)}
                    {isProvider && fee > 0 ? line("iStylist fee", `-${formatCurrency(fee)}`, true) : null}
                    {isProvider && vat > 0 ? line(booking.vat_mode === 'added' ? 'VAT on fee (taken from you)' : 'VAT on fee (inside the fee)', booking.vat_mode === 'added' ? `-${formatCurrency(vat)}` : formatCurrency(vat), true) : null}
                    {isProvider && fee > 0 ? line('You receive', formatCurrency(Math.max(0, Number(booking.total_amount) - taken))) : null}
                  </View>
                );
              })()}
              <View style={styles.totalLine}>
                <View>
                  <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
                  {!!booking.total_duration && (
                    <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>{booking.total_duration} minutes total</Text>
                  )}
                </View>
                <Text style={[styles.totalValue, { color: colors.text }]}>{formatCurrency(booking.total_amount)}</Text>
              </View>
            </>
          ) : (
            <View style={styles.serviceLine}>
              <Text style={[styles.serviceName, { color: colors.text }]}>{booking.service_name}</Text>
              <Text style={[styles.servicePrice, { color: colors.text }]}>{formatCurrency(booking.total_amount)}</Text>
            </View>
          )}
          {!!(booking.service_category || booking.service_type || booking.staff_name || booking.payment_status || booking.provider_gender || booking.provider_area) && (
            <View style={{ marginTop: Spacing.md }}>
              {!!booking.service_category && (
                <DetailRow icon="pricetag-outline" label="Category" value={booking.service_category} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
              {!!booking.service_type && (
                <DetailRow icon="home-outline" label="Service type" value={booking.service_type} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
              {!!booking.staff_name && (
                <DetailRow icon="people-outline" label="Staff" value={booking.staff_gender ? `${booking.staff_name} (${cap(booking.staff_gender)})` : booking.staff_name} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
              {!isProvider && !!booking.provider_gender && (
                <DetailRow icon="male-female-outline" label="Provider gender" value={cap(booking.provider_gender)} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
              {!isProvider && !!booking.provider_area && (
                <DetailRow icon="location-outline" label="Provider area" value={booking.provider_area} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
              {!!booking.payment_status && (
                <DetailRow icon="card-outline" label="Payment" value={formatStatusLabel(String(booking.payment_status))} textColor={colors.text} labelColor={colors.textSecondary} />
              )}
            </View>
          )}
        </View>

        {/* Notes Card */}
        {!!booking.notes && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Notes</Text>
            <Text style={[styles.rowText, { color: colors.text }]}>{booking.notes}</Text>
          </View>
        )}

        {/* Actions Card */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Actions</Text>
          <View style={{ height: Spacing.sm }} />

          {canCustomerPay && (
            <Button
              title={`Pay from Wallet - ${formatCurrency(booking.total_amount)}`}
              onPress={handlePayNow}
              loading={processingPayment}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {canCustomerCancel && (
            <Button
              title="Cancel Booking"
              variant="outline"
              onPress={() => confirmCustomerCancel()}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {!isProvider && booking.status === 'completed' ? (
            <RatingPrompt refType="booking" refId={booking.id} kind="booking" title="How was your booking experience?" />
          ) : null}

          {!isProvider && !forGroupMember && booking.status === 'completed' ? (
            <TipButton bookingId={Number(booking.id)} baseAmount={Number(booking.total_amount) || null} />
          ) : null}

          {canRebook && !isProvider && (
            <Button
              title="Book Again"
              variant="outline"
              onPress={() =>
                // Go straight to the booking screen (date + the provider's open time
                // slots) with the same service preselected, instead of bouncing the
                // customer through the provider profile first.
                router.push({
                  pathname: '/booking/[providerId]',
                  params: {
                    providerId: String(booking.provider_id),
                    ...(booking.service_id ? { serviceId: String(booking.service_id) } : {}),
                  },
                })
              }
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {booking.status !== 'pending_payment' && (
            <Button
              title="Report a problem"
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/settings/help',
                  params: { category: 'booking', subject: `Problem with booking #${booking.id}` },
                } as any)
              }
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {canProviderConfirm && (
            <Button
              title="Confirm Booking"
              onPress={() => handleStatusUpdate('confirmed')}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {canProviderDecline && (
            <Button
              title="Decline Booking"
              variant="outline"
              onPress={() => handleStatusUpdate('declined')}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {isProvider && booking.status === 'confirmed' && !canProviderComplete && completeOpensAt != null && (
            <Text style={[styles.rowText, { color: colors.textSecondary }]}>
              You can mark this session completed 15 minutes after it starts ({new Date(completeOpensAt).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}).
            </Text>
          )}

          {awaitingConfirmation && (
            <View style={{ padding: 12, borderRadius: 12, backgroundColor: `${Colors.warning}20`, marginBottom: 8 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Awaiting {booking.confirmer_name || 'customer'} to confirm</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>Payment is released when they confirm, or automatically 24 hours after the session ends.</Text>
              <Button
                title="Remind customer"
                variant="outline"
                onPress={async () => {
                  try { await bookingService.remindConfirmation(booking.id, String(user?.auth_id ?? '')); Alert.alert('Reminder sent', 'We reminded them to confirm the service.'); }
                  catch (err: any) { Alert.alert('Could not send reminder', err?.response?.data?.detail || err?.friendlyMessage || 'Please try again later.'); }
                }}
                fullWidth
                style={{ marginTop: 8 }}
              />
            </View>
          )}

          {canProviderComplete && (
            <Button
              title="Mark as Completed"
              onPress={() => handleStatusUpdate('completed')}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {canProviderCancel && (
            <Button
              title="Cancel Booking"
              variant="outline"
              onPress={() => handleStatusUpdate('canceled')}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {noShowPending && (
            <View style={[styles.noShowBox, { borderColor: Colors.warning, backgroundColor: colors.surface }]}>
              <Text style={[styles.noShowTitle, { color: colors.text }]}>
                {iReportedNoShow ? 'You reported a no-show' : `${reporterLabel} reported you as a no-show`}
              </Text>
              {!!booking.no_show_reason && (
                <Text style={[styles.rowText, { color: colors.textSecondary }]}>Reason: {booking.no_show_reason}</Text>
              )}
              <Text style={[styles.rowText, { color: colors.textSecondary }]}>
                {iReportedNoShow
                  ? 'Waiting for the other party to accept or dispute.'
                  : 'Accept it, or dispute it with your reason.'}
                {noShowDeadlineText ? ` It is finalised automatically after ${noShowDeadlineText} if there is no response.` : ''}
              </Text>
              {canRespondNoShow && (
                <>
                  <Button title="Accept no-show" onPress={confirmAcceptNoShow} loading={updating} fullWidth style={styles.actionSpacing} />
                  <Button title="Dispute with a reason" variant="outline" onPress={() => setDisputeOpen(true)} disabled={updating} fullWidth />
                </>
              )}
            </View>
          )}

          {canProviderMarkNoShow && (
            <Button
              title="Mark as No-Show"
              variant="outline"
              onPress={() => handleStatusUpdate('provider_no_show')}
              loading={updating}
              fullWidth
              style={styles.actionSpacing}
            />
          )}

          {!canCustomerPay &&
            !canCustomerCancel &&
            !canRebook &&
            !canProviderConfirm &&
            !canProviderDecline &&
            !canProviderComplete &&
            !canProviderCancel &&
            !canProviderMarkNoShow &&
            !noShowPending && <Text style={[styles.rowText, { color: colors.text }]}>No actions available for this booking.</Text>}
        </View>
      </ScrollView>
      <Modal visible={disputeOpen} transparent animationType="fade" onRequestClose={() => setDisputeOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.noShowTitle, { color: colors.text }]}>Dispute this no-show</Text>
            <Text style={[styles.rowText, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>
              Tell us what happened. An admin will review your reason.
            </Text>
            <TextInput
              value={disputeReason}
              onChangeText={setDisputeReason}
              placeholder="Write your reason here"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={500}
              style={[styles.disputeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
            />
            <Button title="Submit dispute" onPress={submitDispute} loading={updating} fullWidth style={styles.actionSpacing} />
            <Button title="Cancel" variant="outline" onPress={() => setDisputeOpen(false)} disabled={updating} fullWidth />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  messageBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: { flex: 1 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  notFoundTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginTop: Spacing.sm },
  notFoundText: { fontSize: FontSizes.sm, textAlign: 'center', marginBottom: Spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardTitle: { fontSize: FontSizes.sm, fontWeight: '700' },
  cardLabel: { fontSize: FontSizes.xs },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  statusBadgeText: { fontSize: FontSizes.md, fontWeight: '700' },
  bookingIdText: { fontSize: FontSizes.md, fontWeight: '700' },
  personName: { fontSize: FontSizes.lg, fontWeight: '700' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowText: { fontSize: FontSizes.sm, fontWeight: '500' },
  serviceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  serviceName: { fontSize: FontSizes.sm, fontWeight: '600' },
  serviceMeta: { fontSize: FontSizes.xs },
  servicePrice: { fontSize: FontSizes.sm, fontWeight: '700' },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
  },
  totalLabel: { fontSize: FontSizes.sm, fontWeight: '700' },
  totalValue: { fontSize: FontSizes.lg, fontWeight: '800' },
  actionSpacing: { marginBottom: Spacing.sm },
  noShowBox: { borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md, gap: Spacing.sm },
  noShowTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: Spacing.lg },
  modalCard: { borderRadius: BorderRadius.lg, padding: Spacing.lg },
  disputeInput: { minHeight: 110, borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, textAlignVertical: 'top', marginBottom: Spacing.md, fontSize: FontSizes.md },
});
