import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { safetyService, SafetyState } from '../../services/safety.service';
import { useTheme } from '../../contexts/ThemeContext';

/** Show from 60 min before the start until 6h after it, for confirmed bookings. */
export const inSafetyWindow = (b: any): boolean => {
  const date = b?.booking_date || b?.date;
  const time = String(b?.booking_time || b?.time || '').slice(0, 5);
  if (!b || b.status !== 'confirmed' || !date || !time) return false;
  const start = new Date(`${date}T${time}:00+01:00`).getTime();
  const now = Date.now();
  return now >= start - 3600000 && now <= start + 6 * 3600000;
};

const getPosition = async (): Promise<{ latitude: number; longitude: number } | null> => {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return null;
  }
};

export function SafetyPanel({ booking, isProvider }: { booking: any; isProvider: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [state, setState] = useState<SafetyState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    safetyService.getBooking(booking.id).then(setState).catch(() => setState(null));
  }, [booking.id]);
  useEffect(() => { load(); }, [load]);
  // The last emergency contact saved on this account: SOS always goes to them unless the user changes it.
  const [contact, setContact] = useState<{ name?: string; phone?: string; email?: string } | null>(null);
  useEffect(() => { safetyService.getContact().then((r) => setContact(r?.contact || null)).catch(() => setContact(null)); }, []);

  const myRole = isProvider ? 'provider' : 'customer';
  const has = (kind: string) => !!state?.checkins?.some((c) => c.kind === kind && c.role === myRole);
  const em = state?.emergency_number || '112';

  const checkin = async (kind: 'arrived' | 'safe') => {
    setBusy(true);
    try {
      const pos = await getPosition();
      await safetyService.checkin({ booking_id: booking.id, kind, ...(pos || {}) });
      Alert.alert(kind === 'arrived' ? 'Checked in' : 'Thanks', kind === 'arrived' ? 'The customer has been told you arrived.' : 'Marked as safe.');
      load();
    } catch (e: any) {
      Alert.alert('Could not check in', e?.message || 'Please try again.');
    } finally { setBusy(false); }
  };

  const sendSos = async () => {
    setBusy(true);
    try {
      const pos = await getPosition();
      const r = await safetyService.sos({ booking_id: booking.id, ...(pos || {}) });
      const buttons: any[] = [{ text: `Call ${r?.emergency_number || em}`, onPress: () => Linking.openURL(`tel:${r?.emergency_number || em}`) }];
      if (r?.contact_phone) {
        const where = pos?.latitude != null && pos?.longitude != null ? ` My location: https://maps.google.com/?q=${pos.latitude},${pos.longitude}` : '';
        const text = encodeURIComponent(`SOS from iStylist: I need help.${where}`);
        buttons.push({ text: 'Text my emergency contact', onPress: () => Linking.openURL(`sms:${r.contact_phone}?body=${text}`) });
        buttons.push({ text: 'Call my emergency contact', onPress: () => Linking.openURL(`tel:${r.contact_phone}`) });
      }
      buttons.push({ text: 'Close', style: 'cancel' });
      Alert.alert('Alert sent', `Our safety team has your location and details.${r?.contact_notified ? ' Your emergency contact was emailed.' : r?.contact_phone ? ' Your contact has no email saved, so tap "Text my emergency contact" to alert them too.' : ''} Stay safe, and call for help if you can.`, buttons);
    } catch {
      Alert.alert('Could not send the alert', 'Please call emergency services right now.', [
        { text: `Call ${em}`, onPress: () => Linking.openURL(`tel:${em}`) },
        { text: 'Close', style: 'cancel' },
      ]);
    } finally { setBusy(false); }
  };

  const confirmSos = () =>
    Alert.alert(
      'Send an SOS alert?',
      `This sends your location and booking details to the iStylist safety team${state?.has_contact ? ` and your emergency contact${contact?.name ? ` (${contact.name})` : ''}` : ''}. The other person in this booking is not told. If you are in immediate danger, call ${em} too.`,
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Send SOS', style: 'destructive', onPress: sendSos }]
    );

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: '#FCA5A5' }]}>
      <View style={styles.row}>
        <Ionicons name="shield-checkmark" size={20} color="#B91C1C" />
        <Text style={styles.title}>Safety</Text>
        {busy && <ActivityIndicator size="small" />}
      </View>
      <View style={styles.actions}>
        {isProvider && state?.home_service && !has('arrived') && (
          <TouchableOpacity style={[styles.btn, { borderColor: colors.border }]} disabled={busy} onPress={() => checkin('arrived')}>
            <Text style={{ color: colors.text }}>I've arrived</Text>
          </TouchableOpacity>
        )}
        {isProvider && !has('safe') && (
          <TouchableOpacity style={[styles.btn, { borderColor: colors.border }]} disabled={busy} onPress={() => checkin('safe')}>
            <Text style={{ color: colors.text }}>I'm safe</Text>
          </TouchableOpacity>
        )}
        {isProvider && has('safe') && <Text style={{ color: '#15803D' }}>Checked in as safe</Text>}
        <TouchableOpacity style={styles.sos} disabled={busy} onPress={confirmSos}>
          <Text style={styles.sosText}>SOS</Text>
        </TouchableOpacity>
      </View>
      {isProvider && state?.home_service && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>Home-service session: tap "I'm safe" after you arrive. If we don't hear from you, our safety team will call you.</Text>
      )}
      {state?.has_contact && contact?.name ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <Text style={[styles.hint, { color: colors.textSecondary, flex: 1 }]}>SOS alerts {contact.name}{contact.phone ? ` (${contact.phone})` : ''}.</Text>
          <TouchableOpacity onPress={() => router.push('/settings/safety' as any)}>
            <Text style={styles.link}>Change</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {state && !state.has_contact && (
        <TouchableOpacity onPress={() => router.push('/settings/safety' as any)}>
          <Text style={styles.link}>Add an emergency contact so they are alerted if you press SOS</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontWeight: '700', color: '#B91C1C', fontSize: 16, flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  sos: { marginLeft: 'auto', backgroundColor: '#DC2626', borderRadius: 10, paddingHorizontal: 22, paddingVertical: 10 },
  sosText: { color: '#fff', fontWeight: '800' },
  hint: { fontSize: 12 },
  link: { color: '#7C3AED', fontSize: 12, textDecorationLine: 'underline' },
});
