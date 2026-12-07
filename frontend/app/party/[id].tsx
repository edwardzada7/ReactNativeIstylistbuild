import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Share, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../../src/components/common';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';
import { formatCurrency } from '../../src/utils/currency';
import ChangeTimeModal from '../../src/components/party/ChangeTimeModal';
import { bookingStatusLabel } from '../../src/utils/groupStatus';

export default function PartyDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [party, setParty] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState<any | null>(null);

  const load = useCallback(async () => {
    try { setParty(await apiService.get(`/groups/${id}`)); } catch { setParty(null); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const errText = (err: any) => {
    const d = err?.response?.data?.detail;
    if (d && typeof d === 'object') {
      return `You need ${formatCurrency(Number(d.needed || 0))} in your wallet but have ${formatCurrency(Number(d.available || 0))}. Top up ${formatCurrency(Number(d.shortfall || 0))} and try again.`;
    }
    return err?.friendlyMessage || d || err?.message || 'Please try again.';
  };

  const pay = async () => {
    setBusy(true);
    try {
      await apiService.post(`/groups/${id}/pay-with-wallet`);
      await load();
      Alert.alert('Group paid', 'Every provider has been sent their booking.');
    } catch (err: any) {
      Alert.alert('Could not pay', errText(err), [{ text: 'OK' }, { text: 'Top up wallet', onPress: () => router.push('/wallet/topup' as any) }]);
    } finally { setBusy(false); }
  };

  const cancel = () => {
    Alert.alert('Cancel this group?', 'All unpaid bookings in it will be cancelled.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Cancel group', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await apiService.post(`/groups/${id}/cancel`); await load(); }
        catch (err: any) { Alert.alert('Could not cancel', errText(err)); }
        finally { setBusy(false); }
      } },
    ]);
  };

  if (!party) {
    return <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}><ActivityIndicator style={{ marginTop: 60 }} color={Colors.primary} /></SafeAreaView>;
  }
  const removeLine = (l: any) => {
    Alert.alert('Remove this service?', 'It will be cancelled. Nothing has been charged.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { setParty(await apiService.post(`/groups/${id}/lines/${l.booking_id}/cancel`)); }
        catch (err: any) { Alert.alert('Could not remove', err?.response?.data?.detail || err?.message || 'Please try again.'); }
      } },
    ]);
  };
  const moveTo = async (date: string, time: string) => {
    try {
      setParty(await apiService.post(`/groups/${id}/lines/${moving.booking_id}/reschedule`, { booking_date: date, booking_time: time }));
    } catch (err: any) {
      const d = err?.response?.data?.detail;
      Alert.alert('Could not change time', typeof d === 'string' ? d : err?.message || 'Please try again.');
      throw err;
    }
  };
  const unpaid = party.members.some((m: any) => m.lines.some((l: any) => l.status === 'pending_payment'));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{party.title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm }}>Group booking · {party.progress?.label || party.status}</Text>
        </View>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {party.members.map((m: any) => (
          <View key={m.id} style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.name, { color: colors.text }]}>
              {m.name}{m.invite_status === 'invited' ? (m.member_auth_id ? '  (invited)' : '  (waiting for reply)') : m.invite_status === 'declined' ? '  (declined invite)' : m.invite_status === 'accepted' && !m.member_auth_id ? '  (guest accepted)' : ''}
            </Text>
            {!m.member_auth_id && m.invite_link && m.invite_status === 'invited' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                {[
                  ['Resend email', async () => {
                    try {
                      const r: any = await apiService.post(`/groups/${id}/members/${m.id}/resend-invite`);
                      Alert.alert(r?.email_sent ? 'Email sent' : 'Email not sent', r?.email_sent ? `Invitation emailed to ${m.email}.` : 'The email could not be sent. Use Share link or WhatsApp instead.');
                    } catch (err: any) { Alert.alert('Could not resend', errText(err) || 'Please try again.'); }
                  }],
                  ['Share link', () => { void Share.share({ message: `Hi ${m.name}, you have been invited to "${party.title || 'a group booking'}" on iStylist. Accept or decline here: ${m.invite_link}` }); }],
                  ['WhatsApp', () => {
                    const num = String(m.whatsapp || '').replace(/\D/g, '');
                    const msg = encodeURIComponent(`Hi ${m.name}, you have been invited to "${party.title || 'a group booking'}" on iStylist. Accept or decline here: ${m.invite_link}`);
                    void Linking.openURL(`https://wa.me/${num}?text=${msg}`).catch(() => Alert.alert('WhatsApp', 'Could not open WhatsApp. Use Share link instead.'));
                  }],
                ].map(([label, fn]: any) => (
                  <TouchableOpacity key={label} onPress={fn} accessibilityRole="button" style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.primary }}>
                    <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 12 }}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            {m.lines.filter((l: any) => l.status !== 'canceled').map((l: any) => (
              <View key={l.booking_id}>
              <TouchableOpacity onPress={() => router.push(`/bookings/${l.booking_id}` as any)} style={styles.line}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text }}>{l.provider_name}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm }}>{l.booking_date} · {String(l.booking_time).slice(0, 5)} · {bookingStatusLabel(l.status)}</Text>
                </View>
                <Text style={{ color: colors.text }}>{formatCurrency(l.amount)}</Text>
              </TouchableOpacity>
              {l.status === 'pending_payment' && party.status !== 'canceled' && (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                  <Button title="Pick another time" variant="outline" size="small" onPress={() => setMoving(l)} style={{ flex: 1 }} />
                  <Button title="Remove" variant="outline" size="small" onPress={() => removeLine(l)} style={{ flex: 1 }} />
                </View>
              )}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <ChangeTimeModal
        visible={!!moving}
        providerUserId={moving?.provider_user_id ?? null}
        duration={moving?.duration || 60}
        onClose={() => setMoving(null)}
        onConfirm={moveTo}
      />
      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.total, { color: colors.text }]}>Total {formatCurrency(Number(party.total_amount || 0))}</Text>
        {busy ? <ActivityIndicator color={Colors.primary} /> : unpaid && party.status !== 'canceled' ? (
          <>
            <Button title="Pay all from wallet" onPress={pay} fullWidth size="large" />
            <Button title="Cancel group" variant="outline" onPress={cancel} fullWidth />
          </>
        ) : (
          <Text style={{ color: colors.textSecondary }}>{party.status === 'canceled' ? 'This group was cancelled.' : 'Paid. To cancel a service, open it and cancel it there so the provider\'s refund rules apply.'}</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { fontSize: FontSizes.xl, fontWeight: '700', flex: 1, textAlign: 'center' },
  body: { padding: Spacing.lg, gap: 10, paddingBottom: 40 },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, gap: 8 },
  name: { fontSize: FontSizes.md, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center' },
  footer: { padding: Spacing.lg, borderTopWidth: 1, gap: 8 },
  total: { fontSize: FontSizes.lg, fontWeight: '700' },
});
