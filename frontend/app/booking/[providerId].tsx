import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button, ProfileAvatar } from '../../src/components/common';
import { providerService } from '../../src/services/provider.service';
import { bookingService } from '../../src/services/booking.service';
import { walletService } from '../../src/services/wallet.service';
import staffService from '../../src/services/staff.service';
import { dropPastSlots, toLocalDateString } from '../../src/utils/time';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { resolveCurrentLocation } from '../../src/services/location.service';
import { formatCurrency } from '../../src/utils/currency';
import { Provider, Service, StaffMember } from '../../src/types';
import apiService from '../../src/services/api';
import { partyDraft, usePartyDraft } from '../../src/utils/partyDraft';

const NEXT_DAYS = 14;

function buildNextDays(count: number, startOffset = 0) {
  const days = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + startOffset + i);
    days.push(d);
  }
  return days;
}

export default function CreateBooking() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const party = usePartyDraft();
  const partyMember = party.addingFor ? party.members.find((m) => m.key === party.addingFor) : null;
  const { providerId, serviceId, serviceIds, bundleId } = useLocalSearchParams<{
    providerId: string;
    serviceId?: string;
    serviceIds?: string;
    bundleId?: string;
  }>();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [staffOptions, setStaffOptions] = useState<StaffMember[]>([]);
  // One or more services from this provider, booked together; a package fixes the price
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bundle, setBundle] = useState<any | null>(null);
  const [bundles, setBundles] = useState<any[]>([]);
  const selectedService = useMemo<Service | null>(() => {
    const list = (provider?.services || []).filter((sv) => selectedIds.includes(String(sv.id)));
    if (list.length === 0) return null;
    if (list.length === 1 && !bundle) return list[0];
    const full = list.reduce((n, sv) => n + Number(sv.price || 0), 0);
    return {
      ...list[0],
      name: bundle ? bundle.name : list.map((sv) => sv.name).join(' + '),
      price: bundle ? Math.min(Number(bundle.price), full) : full,
      duration: list.reduce((n, sv) => n + Number(sv.duration || sv.duration_minutes || 30), 0),
      home_service: list.every((sv) => sv.home_service),
      in_store: list.every((sv) => sv.in_store),
    } as Service;
  }, [provider, selectedIds, bundle]);
  const toggleService = (id: string) => {
    setBundle(null);
    setSelectedIds((cur) => (cur.includes(id) ? (cur.length > 1 ? cur.filter((x) => x !== id) : cur) : [...cur, id]));
  };
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState(false);
  const [eventBlocked, setEventBlocked] = useState(false); // the date is taken by a paid event
  const [slotsReloadKey, setSlotsReloadKey] = useState(0);
  // The signed-in person's own busy ranges that day (minutes since midnight), used to grey out clashing times.
  const [busy, setBusy] = useState<{ s: number; e: number; home: boolean }[]>([]);
  const [travelGap, setTravelGap] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [paymentOutcome, setPaymentOutcome] = useState<'paid' | 'payment_failed' | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletChecked, setWalletChecked] = useState(false);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedBookingId, setFailedBookingId] = useState<string | null>(null);
  const [atHome, setAtHome] = useState(false);
  const [rates, setRates] = useState<{ id: number; destination: string; fee: number }[]>([]);
  const [rateId, setRateId] = useState<number | null>(null); // flat-rate travel destination; null = priced by distance
  const [homeAddress, setHomeAddress] = useState('');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinSource, setPinSource] = useState<'gps' | 'saved' | 'typed' | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');
  const [quote, setQuote] = useState<{ available: boolean; distance_km?: number; travel_fee?: number; reason?: string | null } | null>(null);

  // Set right before navigating to Top Up so we know to auto-complete this
  // exact booking attempt (no re-selecting service/date/time) once the
  // customer returns with a sufficient balance - fulfills "without forcing
  // the customer to restart the booking".
  const awaitingTopUpRef = useRef(false);

  // Content Creator packages (not event coverage) take days, not a calendar slot
  const [creatorLimits, setCreatorLimits] = useState<{ turnaround_days: number; accepting_projects: boolean } | null>(null);
  // Staff who can't take this booking are shown greyed out and can't be picked
  const staffUnavailableReason = (member: StaffMember): string | null => {
    if (member.is_active === false) return 'Not available right now';
    if ((member as any).has_schedule === false) return 'No working hours set';
    const ids = (member.service_ids || []).map(Number);
    if (selectedIds.length > 0 && ids.length > 0 && !selectedIds.every((x) => ids.includes(Number(x)))) return "Doesn't offer these services";
    return null;
  };
  useEffect(() => {
    const m = staffOptions.find((s) => String(s.id) === String(selectedStaffId));
    if (m && staffUnavailableReason(m)) setSelectedStaffId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedService, staffOptions]);

  // Open times of each staff member on the chosen date, so staff who are booked at the chosen time are greyed out
  const [staffDaySlots, setStaffDaySlots] = useState<Record<string, string[] | null>>({});
  useEffect(() => {
    if (!selectedService || staffOptions.length === 0) return undefined;
    let cancelled = false;
    const dateStr = toLocalDateString(selectedDate);
    const duration = selectedService.duration || 30;
    (async () => {
      const entries = await Promise.all(
        staffOptions.filter((m) => !staffUnavailableReason(m)).map(async (m): Promise<[string, string[] | null]> => {
          try {
            return [String(m.id), dropPastSlots(await staffService.getAvailableSlots(String(m.id), dateStr, duration), selectedDate)];
          } catch {
            return [String(m.id), null]; // unknown: don't grey out
          }
        })
      );
      if (!cancelled) setStaffDaySlots(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, selectedService, staffOptions, slotsReloadKey]);

  const staffTimeReason = (member: StaffMember): string | null => {
    const base = staffUnavailableReason(member);
    if (base) return base;
    const list = staffDaySlots[String(member.id)];
    if (!Array.isArray(list)) return null;
    if (selectedSlot && !list.includes(selectedSlot)) return `Booked at ${selectedSlot}`;
    if (!selectedSlot && list.length === 0) return 'Fully booked on this date';
    return null;
  };

  const nearbyOffered = Number((provider as any)?.travel_radius_km) > 0;
  const homeOffered = Boolean(selectedService?.home_service) && (nearbyOffered || rates.length > 0);
  const chosenRate = atHome && rateId != null ? rates.find((r) => r.id === rateId) || null : null;
  const travelFee = chosenRate ? Number(chosenRate.fee || 0) : atHome && quote?.available ? Number(quote.travel_fee || 0) : 0;
  const payableTotal = (selectedService?.price || 0) + travelFee;
  const homeBlocked = atHome && (chosenRate ? !homeAddress.trim() : !quote?.available || !homeAddress.trim() || !pin);
  const hasSufficientBalance = selectedService ? walletBalance >= payableTotal : true;
  const isProject = provider?.provider_type === 'creator' && !!selectedService && selectedService.category_id === 'content-creators' && selectedService.service_group !== 'event-coverage';
  const turnaround = creatorLimits?.turnaround_days || 7;
  const projectsFull = isProject && creatorLimits?.accepting_projects === false;
  const days = useMemo(() => (isProject ? buildNextDays(60, turnaround) : buildNextDays(NEXT_DAYS)), [isProject, turnaround]);
  const timeReady = isProject ? !projectsFull : !!selectedSlot;
  const isOwnProvider = Boolean(user && provider && (user.id === provider.id || user.auth_id === provider.user_id));

  useEffect(() => {
    (async () => {
      if (!providerId) return;
      try {
        const profile = await providerService.getProviderFullProfile(providerId);
        setProvider(profile);
        const preselected = profile.services.find((s) => s.id === serviceId);
        const first = preselected || profile.services[0];
        const wanted = String(serviceIds || '').split(',').filter((x) => profile.services.some((sv) => String(sv.id) === x));
        setSelectedIds(wanted.length ? wanted : first ? [String(first.id)] : []);
        apiService.get<any>(`/providers/${providerId}/travel-rates`).then((r) => {
          const list = Array.isArray(r) ? r : [];
          setRates(list);
          // a provider with destinations but no nearby radius: pick the first destination for the customer to confirm
          if (list.length && !(Number((profile as any).travel_radius_km) > 0)) setRateId(list[0].id);
        }).catch(() => setRates([]));
        apiService.get<any>(`/providers/${providerId}/bundles`).then((b) => {
          const list = Array.isArray(b) ? b : [];
          setBundles(list);
          // arrived by tapping a package: keep the package price
          if (bundleId) { const hit = list.find((x: any) => String(x.id) === String(bundleId)); if (hit) setBundle(hit); }
        }).catch(() => setBundles([]));
      } catch (err: any) {
        setError(err?.friendlyMessage || 'Could not load this provider.');
      } finally {
        setLoading(false);
      }
    })();
  }, [providerId, serviceId, serviceIds, bundleId]);

  useEffect(() => {
    if (provider?.provider_type !== 'creator' || !provider.user_id) return;
    apiService.get<any>(`/creator/limits/${provider.user_id}`).then((r) => setCreatorLimits(r)).catch(() => setCreatorLimits(null));
  }, [provider?.provider_type, provider?.user_id]);

  // A package needs a "needed by" date at least the turnaround away
  useEffect(() => {
    if (isProject && days.length && selectedDate < days[0] && selectedDate.toDateString() !== days[0].toDateString()) setSelectedDate(days[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProject, days]);

  useEffect(() => {
    (async () => {
      if (!providerId) return;
      try {
        const activeStaff = await providerService.getProviderStaff(providerId, false);
        setStaffOptions(activeStaff);
      } catch {
        setStaffOptions([]);
      }
    })();
  }, [providerId]);

  // Load the provider's (or the chosen staff member's) real open time slots for
  // the selected date + service. Uses the LOCAL calendar date - toISOString()
  // is UTC and picked the wrong day for users east of UTC right after midnight.
  useEffect(() => {
    if (!providerId || !selectedService || isProject) return;
    let cancelled = false;
    (async () => {
      setSlotsLoading(true);
      setSlotsError(false);
      setEventBlocked(false);
      setSelectedSlot(null);
      const dateStr = toLocalDateString(selectedDate);
      const duration = selectedService.duration || 30;
      try {
        let slotList: string[];
        if (selectedStaffId) {
          try {
            slotList = await staffService.getAvailableSlots(selectedStaffId, dateStr, duration);
          } catch {
            // Staff endpoint unavailable - fall back to the provider's overall availability.
            slotList = await providerService.getAvailableSlots(providerId, dateStr, duration);
          }
        } else {
          slotList = await providerService.getAvailableSlots(providerId, dateStr, duration);
        }
        if (!cancelled) {
          setEventBlocked((slotList as any).blockedReason === 'event');
          setSlots(dropPastSlots(slotList, selectedDate));
        }
      } catch {
        if (!cancelled) {
          setSlots([]);
          setSlotsError(true);
        }
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [providerId, selectedDate, selectedService, selectedStaffId, slotsReloadKey, isProject]);

  useEffect(() => {
    let cancelled = false;
    const toMin = (t: string) => { const [h, m] = String(t).split(':'); return Number(h) * 60 + Number(m); };
    (async () => {
      try {
        const res: any = await apiService.get(`/busy-times?date=${toLocalDateString(selectedDate)}`);
        if (cancelled) return;
        setTravelGap(Number(res?.travel_gap_min) || 30);
        setBusy((res?.busy || []).map((b: any) => ({ s: toMin(b.start), e: toMin(b.end), home: !!b.home })));
      } catch {
        if (!cancelled) setBusy([]);
      }
    })();
    return () => { cancelled = true; };
  }, [selectedDate, slotsReloadKey]);

  const slotClashes = (slot: string) => {
    if (partyMember) return false;
    const [h, m] = slot.split(':');
    const start = Number(h) * 60 + Number(m);
    if (!Number.isFinite(start)) return false;
    const end = start + (selectedService?.duration || 30);
    return busy.some((b) => {
      const gap = atHome || b.home ? travelGap : 0;
      return start < b.e + gap && b.s < end + gap;
    });
  };

  // Real contract: wallet balance comes from GET /api/wallets (see
  // wallet.service.ts). Fetched up-front so the Booking Summary can show
  // "Wallet Balance" / "Escrow Amount" and gate whether "Confirm Booking"
  // or the insufficient-balance panel is shown - never a locally invented
  // balance.
  const refreshWallet = useCallback(async () => {
    if (!user?.auth_id) return 0;
    try {
      const wallet = await walletService.getWallet(user.auth_id);
      const balance = wallet?.balance ?? 0;
      setWalletBalance(balance);
      return balance;
    } catch {
      return walletBalance;
    } finally {
      setWalletChecked(true);
    }
  }, [user?.auth_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const runQuote = async (lat: number, lng: number) => {
    try {
      const q = await bookingService.homeQuote(Number((provider as any).id), lat, lng);
      setQuote(q);
    } catch (err: any) {
      Alert.alert('Could not check range', err?.friendlyMessage || err?.message || 'Please try again.');
    }
  };

  const sharePin = async () => {
    setPinLoading(true);
    setQuote(null);
    setGeoMsg('');
    try {
      const res = await resolveCurrentLocation();
      if (!res.success || res.latitude == null || res.longitude == null) {
        Alert.alert('Location needed', res.message || 'Could not get your location.');
        return;
      }
      setPin({ lat: res.latitude, lng: res.longitude });
      setPinSource('gps');
      if (!homeAddress.trim() && res.location_address && res.location_address !== 'Shared Location') setHomeAddress(res.location_address);
      await runQuote(res.latitude, res.longitude);
    } finally {
      setPinLoading(false);
    }
  };

  const savedLat = (user as any)?.latitude;
  const savedLng = (user as any)?.longitude;
  const hasSaved = typeof savedLat === 'number' && typeof savedLng === 'number';

  const useSavedLocation = async () => {
    if (!hasSaved) return;
    setGeoMsg('');
    setQuote(null);
    setPin({ lat: savedLat, lng: savedLng });
    setPinSource('saved');
    const saved = (user as any)?.location_address;
    if (saved && saved !== 'Shared Location') setHomeAddress(saved);
    await runQuote(savedLat, savedLng);
  };

  // Typing an address makes it the source of truth: the old pin no longer applies.
  const onAddressChange = (text: string) => {
    setHomeAddress(text);
    setGeoMsg('');
    setPinSource('typed');
    setPin(null);
    setQuote(null);
  };

  const checkTypedAddress = useCallback(async () => {
    const text = homeAddress.trim();
    if (text.length < 5) { setGeoMsg('Type your full address first.'); return; }
    setGeoBusy(true);
    setGeoMsg('');
    try {
      const r = await bookingService.geocodeAddress(text);
      if (r?.found && r.latitude != null && r.longitude != null) {
        setPin({ lat: r.latitude, lng: r.longitude });
        setPinSource('typed');
        await runQuote(r.latitude, r.longitude);
      } else {
        setGeoMsg(r?.message || "We couldn't find that address. Add the area or city, or use your current location.");
      }
    } catch (err: any) {
      setGeoMsg(err?.friendlyMessage || 'Address lookup failed. Try again or use your current location.');
    } finally {
      setGeoBusy(false);
    }
  }, [homeAddress]); // eslint-disable-line react-hooks/exhaustive-deps

  // Look the typed address up automatically once the customer pauses typing.
  useEffect(() => {
    if (!atHome || pinSource !== 'typed' || pin || homeAddress.trim().length < 8) return undefined;
    const t = setTimeout(() => { void checkTypedAddress(); }, 1200);
    return () => clearTimeout(t);
  }, [homeAddress, pinSource, pin, atHome, checkTypedAddress]);

  const handleConfirm = async () => {
    if (!provider || !selectedService || !timeReady) {
      Alert.alert('Incomplete', isProject ? 'This creator is fully booked with projects right now.' : 'Please select a service and time slot.');
      return;
    }
    const providerIdText = String((provider as any).id || (provider as any)._id || '').trim();
    const serviceIdText = String((selectedService as any).id || (selectedService as any)._id || '').trim();
    const providerIdValue = Number(providerIdText);
    const serviceIdValue = Number(serviceIdText);
    const serviceIdValues = selectedIds.map(Number).filter((n) => Number.isFinite(n));
    const selectedDateValue = toLocalDateString(selectedDate);
    const selectedTimeSlot = isProject ? '' : String(selectedSlot).trim();
    const servicePrice = Number(selectedService.price);
    if (!Number.isFinite(providerIdValue) || !Number.isFinite(serviceIdValue) || !selectedDateValue || (!isProject && !selectedTimeSlot) || !Number.isFinite(servicePrice) || servicePrice <= 0) {
      Alert.alert('Incomplete', 'Please select a valid provider, service, date, and time slot.');
      return;
    }
    if (!user?.auth_id) {
      Alert.alert('Sign in required', 'Please sign in again before confirming this booking.');
      return;
    }
    if (homeBlocked) {
      Alert.alert('Home visit', chosenRate ? 'Enter the address for the visit, or choose "Go to provider".' : 'Share your location pin and enter your address for a home visit, or choose "Go to provider".');
      return;
    }
    setSubmitting(true);
    setAutoCompleting(false);
    try {
      const bookingDate = selectedDateValue;
      const scheduledAt = new Date(`${bookingDate}T${selectedTimeSlot || '09:00'}:00`).toISOString();
      const selectedStaff = staffOptions.find((staff) => String(staff.id) === String(selectedStaffId));
      const bookingPayload = {
        providerId: providerIdText,
        serviceId: serviceIdText,
        bookingDate,
        timeSlot: selectedTimeSlot,
        amount: payableTotal,
        staffId: selectedStaff?.id || null,
        scheduledAt,
        totalAmount: payableTotal,
        notes: notes.trim() || '',
        paymentMethod: 'WALLET',
        provider_id: providerIdValue,
        customer_id: user?.id,
        customer_auth_id: user?.auth_id,
        booking_date: bookingDate,
        ...(isProject ? {} : { booking_time: selectedTimeSlot }),
        service_ids: serviceIdValues.length ? serviceIdValues : [serviceIdValue],
        ...(bundle ? { bundle_id: bundle.id } : {}),
        service_duration_minutes: selectedService.duration || 30,
        status: 'pending_payment',
        ...(atHome && chosenRate
          ? { service_mode: 'home', customer_address: homeAddress.trim(), travel_rate_id: chosenRate.id }
          : atHome && pin
          ? {
              service_mode: 'home',
              customer_address: homeAddress.trim(),
              customer_latitude: pin.lat,
              customer_longitude: pin.lng,
            }
          : { service_mode: 'in_store' }),
        ...(selectedStaffId ? { staff_id: selectedStaffId } : {}),
      };
      console.log('[booking] create payload', bookingPayload);
      const booking = await bookingService.createBooking(bookingPayload);

      // Bug 3 guard: only attempt wallet payment if the booking response
      // actually parsed a valid booking id - otherwise fail loudly instead
      // of calling pay-with-wallet with an empty/invalid id.
      if (!booking?.id) {
        throw new Error('Booking was created but no booking id was returned by the server.');
      }

      // Booking Payment Flow: pay from the wallet immediately, moving the
      // funds into escrow (see POST /api/bookings/{id}/pay-with-wallet -
      // there is no separate per-booking Flutterwave checkout endpoint on
      // the production API; Top Up Wallet is the only place Flutterwave is
      // used, per product spec).
      try {
        await bookingService.payWithWallet(booking.id, user?.auth_id || '');
        setPaymentOutcome('paid');
      } catch (payErr: any) {
        console.error('[booking] pay-with-wallet failed', payErr);
        setPaymentOutcome('payment_failed');
        setFailedBookingId(booking.id);
      }
      setConfirmed(true);
    } catch (err: any) {
      console.error('[booking] create failed', {
        status: err?.response?.status,
        data: err?.response?.data,
        message: err?.message,
        friendlyMessage: err?.friendlyMessage,
      });
      Alert.alert('Booking Failed', err?.friendlyMessage || err?.message || 'Could not create this booking.');
    } finally {
      setSubmitting(false);
      awaitingTopUpRef.current = false;
    }
  };

  // Refresh the wallet balance every time this screen regains focus -
  // covers the customer returning from Top Up Wallet. If they had tapped
  // "Top Up Wallet" from here (awaitingTopUpRef) and the balance is now
  // sufficient, automatically complete the exact same booking attempt.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const balance = await refreshWallet();
        if (!active) return;
        if (
          awaitingTopUpRef.current &&
          !confirmed &&
          selectedService &&
          balance >= payableTotal
        ) {
          awaitingTopUpRef.current = false;
          setAutoCompleting(true);
          await handleConfirm();
          if (active) setAutoCompleting(false);
        }
      })();
      return () => {
        active = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshWallet, selectedService, confirmed, payableTotal])
  );

  // Leaving this screen without adding must not leave the next booking in party mode
  useEffect(() => () => { partyDraft.patch({ addingFor: null }); }, []);

  const addToParty = () => {
    if (partyMember && selectedIds.length > 1) {
      Alert.alert('One service per line', 'In a group, add each service as its own line. Pick a single service here.');
      return;
    }
    if (!partyMember || !provider || !selectedService || !selectedSlot) {
      Alert.alert('Incomplete', 'Please select a service and time slot.');
      return;
    }
    if (homeBlocked) {
      Alert.alert('Home visit', 'Share your location pin and enter your address for a home visit, or choose "Go to provider".');
      return;
    }
    if (chosenRate) {
      Alert.alert('Group booking', 'Flat-rate travel destinations are not available for group bookings yet. Book this visit on its own, or choose "Go to provider".');
      return;
    }
    partyDraft.addLine(partyMember.key, {
      provider_id: Number((provider as any).id || (provider as any)._id),
      provider_name: String((provider as any).business_name || (provider as any).name || 'Provider'),
      service_id: Number((selectedService as any).id || (selectedService as any)._id),
      service_name: String((selectedService as any).name || 'Service'),
      price: Number(selectedService.price) + travelFee,
      duration: Number(selectedService.duration || 30),
      booking_date: toLocalDateString(selectedDate),
      booking_time: String(selectedSlot).trim(),
      ...(selectedStaffId ? { staff_id: selectedStaffId } : {}),
      ...(atHome && pin
        ? { service_mode: 'home' as const, customer_address: homeAddress.trim(), customer_latitude: pin.lat, customer_longitude: pin.lng }
        : { service_mode: 'in_store' as const }),
    });
    router.replace('/party/new' as any);
  };

  const handlePrimaryPress = () => {
    if (isOwnProvider) return;
    if (!selectedService || !timeReady) {
      Alert.alert('Incomplete', isProject ? 'This creator is fully booked with projects right now.' : 'Please select a service and time slot.');
      return;
    }
    if (walletBalance >= payableTotal) {
      handleConfirm();
    } else {
      awaitingTopUpRef.current = true;
      router.push('/wallet/topup');
    }
  };

  const handleRetryPayment = async () => {
    if (!failedBookingId) return;
    setSubmitting(true);
    try {
      await bookingService.payWithWallet(failedBookingId, user?.auth_id || '');
      setPaymentOutcome('paid');
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.friendlyMessage || 'Could not process payment.');
    } finally {
      setSubmitting(false);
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

  if (confirmed) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.centerState}>
          <View
            style={[
              styles.successIcon,
              { backgroundColor: paymentOutcome === 'payment_failed' ? Colors.error : Colors.success },
            ]}
          >
            <Ionicons
              name={paymentOutcome === 'paid' ? 'checkmark' : 'alert'}
              size={48}
              color={colors.text}
            />
          </View>
          <Text style={[styles.successTitle, { color: colors.text }]}>
            {paymentOutcome === 'paid' ? 'Booking Confirmed - Paid (Escrow)' : 'Payment Could Not Be Completed'}
          </Text>
          <Text style={[styles.successSubtitle, { color: colors.textSecondary }]}>
            {paymentOutcome === 'paid' &&
              `Your booking with ${provider?.business_name} is paid and securely held in escrow until the service is completed. ${provider?.business_name} has been notified.`}
            {paymentOutcome === 'payment_failed' &&
              `Your booking with ${provider?.business_name} was created, but payment from your wallet failed. Please retry or top up your wallet.`}
          </Text>
          {paymentOutcome === 'payment_failed' && (
            <>
              <Button
                title="Retry Payment"
                onPress={handleRetryPayment}
                loading={submitting}
                fullWidth
                size="large"
              />
              <View style={{ height: Spacing.sm }} />
              <Button
                title="Top Up Wallet"
                variant="outline"
                onPress={() => router.push('/wallet/topup')}
                fullWidth
                size="large"
              />
            </>
          )}
          <TouchableOpacity
            style={{ marginTop: Spacing.md }}
            onPress={() => router.replace('/(tabs)/bookings')}
            accessibilityRole="button"
            accessibilityLabel="View my bookings"
          >
            <Text style={[styles.linkText, { color: Colors.primary }]}>View My Bookings</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !provider) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.centerState}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{error || 'Provider not found.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Book Appointment</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.providerName, { color: colors.textSecondary }]}>{provider.business_name}</Text>
        {isOwnProvider ? (
          <View style={[styles.infoBanner, { backgroundColor: `${Colors.info}15` }]}>
            <Ionicons name="information-circle-outline" size={18} color={Colors.info} />
            <Text style={[styles.infoBannerText, { color: colors.text }]}>Providers cannot book their own services or purchase their own products.</Text>
          </View>
        ) : null}

        {/* Service selection */}
        {bundles.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Packages</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
              {bundles.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.serviceChip, { backgroundColor: colors.surface, borderColor: colors.border }, bundle?.id === b.id && styles.serviceChipActive]}
                  onPress={() => {
                    if (bundle?.id === b.id) { setBundle(null); return; }
                    setBundle(b);
                    setSelectedIds((b.service_ids || []).map((x: any) => String(x)));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Package ${b.name}`}
                >
                  <Text style={[styles.serviceChipText, { color: colors.text }, bundle?.id === b.id && styles.serviceChipTextActive]}>{b.name}</Text>
                  <Text style={[styles.serviceChipPrice, { color: colors.textSecondary }, bundle?.id === b.id && styles.serviceChipTextActive]}>
                    {formatCurrency(b.price)}{b.saving > 0 ? `  · save ${formatCurrency(b.saving)}` : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Select Services</Text>
        <Text style={{ color: colors.textSecondary, marginBottom: Spacing.sm, fontSize: FontSizes.sm }}>Tap to pick more than one. They are booked together, one after another.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.lg }}>
          {provider.services.map((service) => (
            <TouchableOpacity
              key={service.id}
              style={[
                styles.serviceChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                selectedIds.includes(String(service.id)) && styles.serviceChipActive,
              ]}
              onPress={() => toggleService(String(service.id))}
              accessibilityRole="button"
              accessibilityLabel={service.name}
            >
              <Text
                style={[
                  styles.serviceChipText,
                  { color: colors.text },
                  selectedIds.includes(String(service.id)) && styles.serviceChipTextActive,
                ]}
              >
                {service.name}
              </Text>
              <Text
                style={[
                  styles.serviceChipPrice,
                  { color: colors.textSecondary },
                  selectedIds.includes(String(service.id)) && styles.serviceChipTextActive,
                ]}
              >
                {formatCurrency(service.price)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Date selection */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{isProject ? 'Needed by' : 'Select Date'}</Text>
        {isProject ? (
          <Text style={{ color: colors.textSecondary, marginBottom: Spacing.sm }}>
            Delivered in about {turnaround} days. No time slot is needed. Pick the date you need it by.
          </Text>
        ) : null}
        {projectsFull ? (
          <Text style={{ color: Colors.error, marginBottom: Spacing.sm }}>This creator is fully booked with projects right now. Please check back soon.</Text>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.lg }}>
          {days.map((d) => {
            const isSelected = d.toDateString() === selectedDate.toDateString();
            return (
              <TouchableOpacity
                key={d.toISOString()}
                style={[styles.dateChip, { backgroundColor: colors.surface }, isSelected && styles.dateChipActive]}
                onPress={() => setSelectedDate(d)}
                accessibilityRole="button"
                accessibilityLabel={d.toDateString()}
              >
                <Text style={[styles.dateChipDay, { color: colors.textSecondary }, isSelected && styles.serviceChipTextActive]}>
                  {d.toLocaleDateString('en-US', { weekday: 'short' })}
                </Text>
                <Text style={[styles.dateChipDate, { color: colors.text }, isSelected && styles.serviceChipTextActive]}>
                  {d.getDate()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Time slots (not needed for creator packages) */}
        {!isProject ? <Text style={[styles.sectionTitle, { color: colors.text }]}>Select Time</Text> : null}
        {isProject ? null : slotsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginBottom: Spacing.lg }} />
        ) : slotsError ? (
          <View style={{ marginBottom: Spacing.lg }}>
            <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>
              We couldn't load this provider's availability.
            </Text>
            <TouchableOpacity
              onPress={() => setSlotsReloadKey((key) => key + 1)}
              accessibilityRole="button"
              accessibilityLabel="Retry loading time slots"
              style={{ marginTop: Spacing.sm }}
            >
              <Text style={{ color: Colors.primary, fontWeight: '600' }}>Tap to retry</Text>
            </TouchableOpacity>
          </View>
        ) : slots.length === 0 ? (
          <Text style={[styles.emptyInline, { color: colors.textSecondary }]}>
            {eventBlocked
              ? 'This provider is working a private event on this date. Please pick another day.'
              : selectedStaffId
                ? 'This staff member has no open slots on this date. Try another day or choose "Any staff".'
                : 'No available slots on this date. Try another day.'}
          </Text>
        ) : (
          <View style={styles.slotsWrap}>
            {slots.map((slot) => {
              const clash = slotClashes(slot);
              return (
              <TouchableOpacity
                key={slot}
                disabled={clash}
                style={[
                  styles.slotChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  selectedSlot === slot && styles.slotChipActive,
                  clash && { opacity: 0.35 },
                ]}
                onPress={() => setSelectedSlot(slot)}
                accessibilityRole="button"
                accessibilityLabel={slot}
              >
                <Text
                  style={[styles.slotChipText, { color: colors.text }, selectedSlot === slot && styles.serviceChipTextActive]}
                >
                  {slot}
                </Text>
              </TouchableOpacity>
              );
            })}
          </View>
        )}
        {!partyMember && slots.some(slotClashes) && (
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: Spacing.md }}>
            Greyed-out times clash with another booking you already have.
          </Text>
        )}

        {!isProject && staffOptions.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: Spacing.lg }]}>Choose Staff (optional)</Text>
            <View style={[styles.staffPicker, { backgroundColor: colors.surface, borderColor: colors.border }]}> 
              <TouchableOpacity
                style={[
                  styles.staffOption,
                  { borderColor: colors.border },
                  selectedStaffId === null && styles.staffOptionSelected,
                ]}
                onPress={() => setSelectedStaffId(null)}
                accessibilityRole="button"
                accessibilityLabel="No staff preference"
              >
                <Text style={[styles.staffOptionText, { color: colors.text }, selectedStaffId === null && styles.staffOptionTextSelected]}>
                  Any staff / No preference
                </Text>
              </TouchableOpacity>

              {staffOptions.map((member) => {
                const why = staffTimeReason(member);
                return (
                <TouchableOpacity
                  key={member.id}
                  disabled={!!why}
                  style={[
                    styles.staffOption,
                    { borderColor: colors.border },
                    selectedStaffId === member.id && styles.staffOptionSelected,
                    !!why && { opacity: 0.45, backgroundColor: colors.border },
                  ]}
                  onPress={() => setSelectedStaffId(member.id)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!why }}
                  accessibilityLabel={why ? `${member.name}, ${why}` : member.name}
                >
                  <View style={styles.staffOptionRow}>
                    <ProfileAvatar 
                      uri={member.photo_url} 
                      name={member.name} 
                      size={36}
                      type="customer"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.staffOptionText, { color: colors.text }, selectedStaffId === member.id && styles.staffOptionTextSelected]}>{member.name}</Text>
                      {member.role || member.gender ? <Text style={[styles.staffOptionMeta, { color: colors.textSecondary }]}>{[member.role, member.gender ? String(member.gender).charAt(0).toUpperCase() + String(member.gender).slice(1) : null].filter(Boolean).join(' · ')}</Text> : null}
                      {why ? <Text style={[styles.staffOptionMeta, { color: Colors.error }]}>{why}</Text> : null}
                    </View>
                  </View>
                </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {homeOffered && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: Spacing.lg }]}>Where?</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm }}>
              {[{ k: false, t: 'Go to provider' }, { k: true, t: 'Come to me' }].map((o) => (
                <TouchableOpacity
                  key={o.t}
                  onPress={() => setAtHome(o.k)}
                  accessibilityRole="button"
                  style={[styles.slotChip, { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border }, atHome === o.k && styles.slotChipActive]}
                >
                  <Text style={[styles.slotChipText, { color: colors.text }, atHome === o.k && styles.serviceChipTextActive]}>{o.t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {atHome && rates.length > 0 && (
              <View style={{ marginBottom: Spacing.sm }}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>Where should the provider travel to?</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
                  {nearbyOffered && (
                    <TouchableOpacity onPress={() => setRateId(null)} accessibilityRole="button"
                      style={[styles.slotChip, { backgroundColor: colors.surface, borderColor: colors.border }, rateId == null && styles.slotChipActive]}>
                      <Text style={[styles.slotChipText, { color: colors.text }, rateId == null && styles.serviceChipTextActive]}>Nearby (fee by distance)</Text>
                    </TouchableOpacity>
                  )}
                  {rates.map((r) => (
                    <TouchableOpacity key={r.id} onPress={() => setRateId(r.id)} accessibilityRole="button"
                      style={[styles.slotChip, { backgroundColor: colors.surface, borderColor: colors.border }, rateId === r.id && styles.slotChipActive]}>
                      <Text style={[styles.slotChipText, { color: colors.text }, rateId === r.id && styles.serviceChipTextActive]}>{r.destination} · {formatCurrency(r.fee)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            {atHome && chosenRate && (
              <View style={[styles.summaryCard, { backgroundColor: colors.surface, marginTop: 0 }]}>
                <TextInput
                  style={[styles.notesInput, { backgroundColor: colors.background, color: colors.text, minHeight: 56 }]}
                  placeholder={`Address in ${chosenRate.destination} (house no., street, area)`}
                  placeholderTextColor={colors.textSecondary}
                  value={homeAddress}
                  onChangeText={setHomeAddress}
                  multiline
                />
                <Text style={{ marginTop: Spacing.sm, color: Colors.success }}>
                  Flat travel fee to {chosenRate.destination}: {formatCurrency(chosenRate.fee)}
                </Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary, marginTop: Spacing.sm }]}>
                  Your address is only shown to the provider after they confirm the booking.
                </Text>
              </View>
            )}
            {atHome && !chosenRate && (
              <View style={[styles.summaryCard, { backgroundColor: colors.surface, marginTop: 0 }]}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>
                  Choose where the provider should come: your current or saved location, or type any other address (home, office, another area).
                </Text>
                <View style={{ flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap', marginBottom: Spacing.sm }}>
                  <TouchableOpacity onPress={sharePin} disabled={pinLoading} accessibilityRole="button"
                    style={[styles.slotChip, { backgroundColor: colors.background, borderColor: colors.border }, pinSource === 'gps' && styles.slotChipActive]}>
                    <Text style={[styles.slotChipText, { color: colors.text }, pinSource === 'gps' && styles.serviceChipTextActive]}>
                      {pinLoading ? 'Checking...' : 'Use my current location'}
                    </Text>
                  </TouchableOpacity>
                  {hasSaved && (
                    <TouchableOpacity onPress={useSavedLocation} accessibilityRole="button"
                      style={[styles.slotChip, { backgroundColor: colors.background, borderColor: colors.border }, pinSource === 'saved' && styles.slotChipActive]}>
                      <Text style={[styles.slotChipText, { color: colors.text }, pinSource === 'saved' && styles.serviceChipTextActive]}>Use my saved address</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <TextInput
                  style={[styles.notesInput, { backgroundColor: colors.background, color: colors.text, minHeight: 56 }]}
                  placeholder="Or type the address for this visit (house no., street, area, city)"
                  placeholderTextColor={colors.textSecondary}
                  value={homeAddress}
                  onChangeText={onAddressChange}
                  multiline
                />
                <TouchableOpacity onPress={checkTypedAddress} disabled={geoBusy} accessibilityRole="button" style={{ marginTop: Spacing.sm }}>
                  <Text style={{ color: Colors.primary, fontWeight: '600' }}>{geoBusy ? 'Finding your address...' : 'Check this address'}</Text>
                </TouchableOpacity>
                {!!geoMsg && <Text style={{ marginTop: Spacing.sm, color: Colors.error }}>{geoMsg}</Text>}
                {!pin && !geoBusy && !geoMsg && (
                  <Text style={{ marginTop: Spacing.sm, color: Colors.warning }}>
                    Type your full address (we check it automatically), or use a location button so we can check the distance.
                  </Text>
                )}
                {!!pin && (
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary, marginTop: Spacing.sm }]}>
                    Distance is based on: {pinSource === 'gps' ? 'your current location' : pinSource === 'saved' ? 'your saved location' : 'the address you typed'}.
                  </Text>
                )}
                {quote && (
                  <Text style={{ marginTop: Spacing.sm, color: quote.available ? Colors.success : Colors.error }}>
                    {quote.available
                      ? `${quote.distance_km} km away. Travel fee: ${formatCurrency(quote.travel_fee || 0)}`
                      : quote.reason || 'This provider cannot reach your location.'}
                  </Text>
                )}
                <Text style={[styles.summaryLabel, { color: colors.textSecondary, marginTop: Spacing.sm }]}>
                  Your address is only shown to the provider after they confirm the booking.
                </Text>
              </View>
            )}
          </>
        )}

        {/* Notes */}
        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: Spacing.lg }]}>Notes (optional)</Text>
        <TextInput
          style={[styles.notesInput, { backgroundColor: colors.surface, color: colors.text }]}
          placeholder="Any special requests..."
          placeholderTextColor={colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        {/* Summary */}
        {selectedService && (
          <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>Booking Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Service</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{selectedService.name}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Provider</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{provider.business_name}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Date</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{selectedDate.toDateString()}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{isProject ? 'Delivery' : 'Time'}</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{isProject ? `About ${turnaround} days` : (selectedSlot || '-')}</Text>
            </View>
            {travelFee > 0 && (
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Travel fee</Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(travelFee)}</Text>
              </View>
            )}
            <View style={[styles.summaryRow, { marginTop: Spacing.sm }]}>
              <Text style={[styles.summaryTotalLabel, { color: colors.text }]}>Price</Text>
              <Text style={[styles.summaryTotalValue, { color: Colors.primary }]}>{formatCurrency(payableTotal)}</Text>
            </View>

            <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />

            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Wallet Balance</Text>
              <Text style={[styles.summaryValue, { color: colors.text }, !hasSufficientBalance && { color: Colors.error }]}>
                {walletChecked ? formatCurrency(walletBalance) : '...'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Escrow Amount</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(payableTotal)}</Text>
            </View>

            <View style={[styles.protectionNote, { backgroundColor: `${Colors.success}15` }]}>
              <Ionicons name="shield-checkmark" size={16} color={Colors.success} />
              <Text style={[styles.protectionNoteText, { color: colors.textSecondary }]}>
                Your payment is securely held in escrow until the service has been completed.
              </Text>
            </View>
          </View>
        )}

        <View style={{ height: Spacing.xl }} />

        {autoCompleting && (
          <View style={[styles.autoCompletingBanner, { backgroundColor: `${Colors.primary}15` }]}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={[styles.autoCompletingText, { color: colors.text }]}>Wallet topped up - completing your booking...</Text>
          </View>
        )}

        {partyMember ? (
          <Button
            title={`Add to ${partyMember.name}'s group list`}
            onPress={addToParty}
            disabled={!timeReady || homeBlocked}
            fullWidth
            size="large"
          />
        ) : isOwnProvider ? null : hasSufficientBalance ? (
          <Button
            title="Confirm Booking"
            onPress={handlePrimaryPress}
            loading={submitting || autoCompleting}
            disabled={!timeReady || homeBlocked}
            fullWidth
            size="large"
          />
        ) : (
          <View style={[styles.insufficientPanel, { backgroundColor: `${Colors.warning}12`, borderColor: `${Colors.warning}40` }]}>
            <View style={styles.insufficientHeader}>
              <Ionicons name="alert-circle" size={20} color={Colors.warning} />
              <Text style={[styles.insufficientTitle, { color: colors.text }]}>Your wallet balance is insufficient.</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Current Wallet Balance</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(walletBalance)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Required Amount</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(payableTotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Shortfall</Text>
              <Text style={[styles.summaryValue, { color: colors.text }, { color: Colors.error }]}>
                {formatCurrency(Math.max(0, payableTotal - walletBalance))}
              </Text>
            </View>
            <Button
              title="Top Up Wallet"
              onPress={handlePrimaryPress}
              disabled={!timeReady}
              fullWidth
              size="large"
              style={styles.topUpFromSummaryButton}
            />
          </View>
        )}
        <Text style={[styles.paymentNote, { color: colors.textSecondary }]}>
          Booking payment is made from your iStylist wallet only - Top Up Wallet uses Flutterwave.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  emptyText: { fontSize: FontSizes.sm, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  providerName: { fontSize: FontSizes.md, marginBottom: Spacing.lg },
  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm, borderRadius: BorderRadius.md, marginBottom: Spacing.lg },
  infoBannerText: { flex: 1, fontSize: FontSizes.sm, lineHeight: 19 },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '700', marginBottom: Spacing.sm },
  serviceChip: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginRight: Spacing.sm,
    minWidth: 130,
    borderWidth: 1,
  },
  serviceChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  serviceChipText: { fontSize: FontSizes.sm, fontWeight: '600' },
  serviceChipPrice: { fontSize: FontSizes.xs, marginTop: 4 },
  serviceChipTextActive: { color: Colors.text },
  dateChip: {
    width: 56,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginRight: Spacing.sm,
  },
  dateChipActive: { backgroundColor: Colors.primary },
  dateChipDay: { fontSize: FontSizes.xs },
  dateChipDate: { fontSize: FontSizes.md, fontWeight: '700', marginTop: 2 },
  emptyInline: { fontSize: FontSizes.sm, marginBottom: Spacing.lg },
  slotsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  slotChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  slotChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  slotChipText: { fontSize: FontSizes.sm, fontWeight: '600' },
  staffPicker: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  staffOption: {
    borderBottomWidth: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  staffOptionSelected: {
    backgroundColor: `${Colors.primary}12`,
  },
  staffOptionText: { fontSize: FontSizes.sm, fontWeight: '600' },
  staffOptionTextSelected: { color: Colors.primary },
  staffOptionMeta: { fontSize: FontSizes.xs, marginTop: 2 },
  staffOptionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  notesInput: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: FontSizes.sm,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: Spacing.lg,
  },
  summaryCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  summaryTitle: { fontSize: FontSizes.md, fontWeight: '700', marginBottom: Spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  summaryLabel: { fontSize: FontSizes.sm },
  summaryValue: { fontSize: FontSizes.sm, fontWeight: '600' },
  summaryTotalLabel: { fontSize: FontSizes.md, fontWeight: '700' },
  summaryTotalValue: { fontSize: FontSizes.md, fontWeight: '700' },
  summaryDivider: { height: 1, marginVertical: Spacing.sm },
  protectionNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
  },
  protectionNoteText: { flex: 1, fontSize: FontSizes.xs, lineHeight: 16 },
  autoCompletingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  autoCompletingText: { fontSize: FontSizes.sm, fontWeight: '600' },
  insufficientPanel: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
  },
  insufficientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  insufficientTitle: { flex: 1, fontSize: FontSizes.sm, fontWeight: '700' },
  topUpFromSummaryButton: { marginTop: Spacing.md },
  paymentNote: {
    fontSize: FontSizes.xs,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  successIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  successTitle: { fontSize: FontSizes.xl, fontWeight: 'bold', marginBottom: Spacing.sm },
  successSubtitle: {
    fontSize: FontSizes.sm,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  linkText: { fontSize: FontSizes.sm, fontWeight: '600' },
});
