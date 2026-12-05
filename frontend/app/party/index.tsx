import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button } from '../../src/components/common';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';
import { formatCurrency } from '../../src/utils/currency';
import { partyDraft } from '../../src/utils/partyDraft';
import ChangeTimeModal from '../../src/components/party/ChangeTimeModal';
import { bookingStatusLabel } from '../../src/utils/groupStatus';

export default function PartiesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [parties, setParties] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [moving, setMoving] = useState<any | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [p, i, s] = await Promise.all([
        apiService.get('/groups').catch(() => []),
        apiService.get('/groups/invites').catch(() => []),
        apiService.get('/groups/my-sessions').catch(() => []),
      ]);
      setParties(p || []); setInvites(i || []); setSessions(s || []);
    } finally { setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { partyDraft.patch({ addingFor: null }); load(); }, [load]));

  const respond = async (groupId: number, action: 'accept' | 'decline') => {
    try {
      await apiService.post(`/groups/${groupId}/respond`, { action });
      load();
    } catch (err: any) {
      Alert.alert('Could not update', err?.friendlyMessage || err?.message || 'Please try again.');
    }
  };

  const payShare = async (groupId: number) => {
    try {
      await apiService.post(`/groups/${groupId}/pay-my-share`);
      Alert.alert('Paid', 'Your share is paid from your wallet.');
      load();
    } catch (err: any) {
      const d = err?.response?.data?.detail;
      Alert.alert(
        'Could not pay',
        d?.error ? `${d.error}. You need ${formatCurrency(Number(d.needed))} and have ${formatCurrency(Number(d.available))}. Top up your wallet and try again.` : err?.friendlyMessage || err?.message || 'Please try again.',
      );
    }
  };

  const optOut = (s: any) => {
    Alert.alert('Opt out?', 'This session will be cancelled. Nothing has been charged.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Opt out', style: 'destructive', onPress: async () => {
        try { await apiService.post(`/groups/${s.group_id}/lines/${s.booking_id}/cancel`); load(); }
        catch (err: any) { Alert.alert('Could not opt out', err?.response?.data?.detail || err?.message || 'Please try again.'); }
      } },
    ]);
  };

  const moveTo = async (date: string, time: string) => {
    try {
      await apiService.post(`/groups/${moving.group_id}/lines/${moving.booking_id}/reschedule`, { booking_date: date, booking_time: time });
      load();
    } catch (err: any) {
      const d = err?.response?.data?.detail;
      Alert.alert('Could not change time', typeof d === 'string' ? d : err?.message || 'Please try again.');
      throw err;
    }
  };

  const card = [styles.card, { backgroundColor: colors.surface }];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Group bookings</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}>
        <Button title="Book for a group" onPress={() => { partyDraft.reset(); router.push('/party/new' as any); }} fullWidth size="large" />

        {invites.length > 0 && <Text style={[styles.section, { color: colors.text }]}>Invitations</Text>}
        {invites.map((i) => (
          <View key={i.group_id} style={card}>
            <Text style={[styles.name, { color: colors.text }]}>{i.title}</Text>
            <Text style={{ color: colors.textSecondary }}>{i.organiser_name || 'Someone'} added you · {i.sessions} session{i.sessions === 1 ? '' : 's'}</Text>
            <View style={styles.row}>
              <Button title="Accept" onPress={() => respond(i.group_id, 'accept')} style={{ flex: 1 }} />
              <Button title="Decline" variant="outline" onPress={() => respond(i.group_id, 'decline')} style={{ flex: 1 }} />
            </View>
          </View>
        ))}

        {sessions.length > 0 && <Text style={[styles.section, { color: colors.text }]}>Sessions booked for you</Text>}
        {sessions.filter((s) => s.status !== 'canceled').map((s) => (
          <TouchableOpacity key={s.booking_id} style={card} onPress={() => router.push(`/bookings/${s.booking_id}` as any)}>
            <Text style={[styles.name, { color: colors.text }]}>{s.provider_name}</Text>
            <Text style={{ color: colors.textSecondary }}>{s.booking_date} · {String(s.booking_time).slice(0, 5)} · {s.party} · {bookingStatusLabel(s.status)}</Text>
            <Text style={{ color: colors.textSecondary }}>Booked by {s.booked_by}</Text>
            {s.amount_due != null && (
              <Button title={`Pay my share ${formatCurrency(Number(s.amount_due))}`} onPress={() => payShare(s.group_id)} fullWidth />
            )}
            {s.amount_due != null && (
              <View style={styles.row}>
                <Button title="Pick another time" variant="outline" onPress={() => setMoving(s)} style={{ flex: 1 }} />
                <Button title="Opt out" variant="outline" onPress={() => optOut(s)} style={{ flex: 1 }} />
              </View>
            )}
          </TouchableOpacity>
        ))}

        <Text style={[styles.section, { color: colors.text }]}>Your groups</Text>
        {parties.length === 0 ? <Text style={{ color: colors.textSecondary }}>No groups yet.</Text> : null}
        {parties.map((p) => (
          <TouchableOpacity key={p.id} style={card} onPress={() => router.push(`/party/${p.id}` as any)}>
            <Text style={[styles.name, { color: colors.text }]}>{p.title}</Text>
            <Text style={{ color: colors.textSecondary }}>{p.progress?.label || (p.status === 'paid' ? 'Paid' : p.status === 'canceled' ? 'Cancelled' : 'Waiting for payment')} · {formatCurrency(Number(p.total_amount || 0))}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <ChangeTimeModal
        visible={!!moving}
        providerUserId={moving?.provider_user_id ?? null}
        duration={moving?.duration || 60}
        onClose={() => setMoving(null)}
        onConfirm={moveTo}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  body: { padding: Spacing.lg, gap: 10, paddingBottom: 40 },
  section: { fontSize: FontSizes.lg, fontWeight: '700', marginTop: 12 },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, gap: 4 },
  name: { fontSize: FontSizes.md, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
