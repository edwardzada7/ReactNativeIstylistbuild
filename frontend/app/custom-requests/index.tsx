import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { BorderRadius, Spacing } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { PayoutAccountModal } from '../../src/components/PayoutAccountModal';
import { CRApplication, CustomRequest, customRequestsService } from '../../src/services/customRequests.service';

const money = (n: any) => `₦${Number(n || 0).toLocaleString()}`;
const APP_LABEL: Record<string, string> = { applied: 'Offer sent', accepted: 'Accepted', declined: 'Not chosen', withdrawn: 'Withdrawn' };

// Customers: their requests and the offers on each. Providers: requests for their services and the offers they sent.
export default function CustomRequestsHome() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isProvider } = useAuth();
  const [tab, setTab] = useState<'inbox' | 'offers' | 'mine'>(isProvider ? 'inbox' : 'mine');
  const [mine, setMine] = useState<CustomRequest[] | null>(null);
  const [inbox, setInbox] = useState<CustomRequest[] | null>(null);
  const [offers, setOffers] = useState<CRApplication[] | null>(null);
  const [payout, setPayout] = useState(true);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!isProvider) { try { setMine((await customRequestsService.mine()) || []); } catch { setMine([]); } }
    if (isProvider) {
      try { const r = await customRequestsService.inbox(); setInbox(r?.requests || []); setPayout(r?.has_payout_account !== false); } catch { setInbox([]); }
      try { setOffers((await customRequestsService.applied()) || []); } catch { setOffers([]); }
    }
  }, [isProvider]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const open = (id: number) => router.push({ pathname: '/custom-requests/[id]', params: { id: String(id) } } as any);
  const tabBtn = (k: 'inbox' | 'offers' | 'mine', text: string) => (
    <TouchableOpacity key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 8, borderRadius: 18, alignItems: 'center', backgroundColor: tab === k ? colors.primary : colors.surface }} accessibilityRole="button">
      <Text style={{ color: tab === k ? '#fff' : colors.text, fontWeight: '700', fontSize: 12 }}>{text}</Text>
    </TouchableOpacity>
  );
  const card = (r: CustomRequest, extra?: React.ReactNode, key?: string) => (
    <TouchableOpacity key={key || String(r.id)} onPress={() => open(r.id)} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: BorderRadius.md, padding: 14, marginBottom: 10 }} accessibilityRole="button" accessibilityLabel={r.title}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flex: 1, fontWeight: '700', color: colors.text }}>{r.title}</Text>
        <Text style={{ fontSize: 11, color: r.status === 'open' && !r.expired ? '#047857' : colors.textSecondary }}>{r.status !== 'open' ? 'Closed' : r.expired ? 'Expired' : (() => { if (!r.expires_at) return 'Open'; const dl = Math.ceil((new Date(r.expires_at).getTime() - Date.now()) / 86400000); return dl <= 1 ? 'Expires today' : `Expires in ${dl} days`; })()}</Text>
      </View>
      <Text style={{ color: colors.textSecondary, marginTop: 2 }}>{r.service_name || r.service_id}{r.area ? ` · ${r.area}` : ''}{r.budget ? ` · Budget ${money(r.budget)}` : ''}</Text>
      {extra}
    </TouchableOpacity>
  );

  const list = tab === 'mine' ? mine : tab === 'inbox' ? inbox : null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Custom requests</Text>
        {isProvider ? <View style={{ width: 28 }} /> : <TouchableOpacity onPress={() => router.push('/custom-request/new' as any)} accessibilityRole="button" accessibilityLabel="New request"><Ionicons name="add-circle" size={28} color={colors.primary} /></TouchableOpacity>}
      </View>
      <ScrollView contentContainerStyle={{ padding: Spacing.md, paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {isProvider ? (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>{tabBtn('inbox', 'Requests for you')}{tabBtn('offers', 'My offers')}</View>
        ) : null}
        {isProvider && !payout ? (
          <View style={{ backgroundColor: '#FFFBEB', borderColor: '#FCD34D', borderWidth: 1, borderRadius: BorderRadius.md, padding: 12, marginBottom: 12 }}>
            <Text style={{ color: '#78350F' }}>Add your payout account details before you apply. Payments are paid out to that account.</Text>
            <TouchableOpacity onPress={() => setPayoutOpen(true)} style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: 14, paddingVertical: 8 }} accessibilityRole="button" accessibilityLabel="Add payout account"><Text style={{ color: '#fff', fontWeight: '700' }}>Add payout account</Text></TouchableOpacity>
          </View>
        ) : null}
        {tab === 'mine' && !isProvider ? (
          <TouchableOpacity onPress={() => router.push('/custom-request/new' as any)} style={{ backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingVertical: 12, alignItems: 'center', marginBottom: 12 }} accessibilityRole="button" accessibilityLabel="New custom request">
            <Text style={{ color: '#fff', fontWeight: '800' }}>+ New custom request</Text>
          </TouchableOpacity>
        ) : null}
        {tab === 'offers' ? (
          offers === null ? <ActivityIndicator style={{ marginTop: 30 }} /> : offers.length === 0 ? <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 30 }}>You have not sent any offers yet. Open Requests for you and apply.</Text>
            : offers.map((a) => a.request ? card(a.request, <Text style={{ color: colors.primary, marginTop: 6, fontWeight: '700' }}>{APP_LABEL[a.status] || a.status} · {money(a.price)}{a.unread ? ` · ${a.unread} new message${a.unread === 1 ? '' : 's'}` : ''}</Text>, `a${a.id}`) : null)
        ) : list === null ? <ActivityIndicator style={{ marginTop: 30 }} /> : list.length === 0 ? (
          <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 30 }}>{tab === 'inbox' ? 'No open requests for your services right now. We will notify you when one arrives.' : 'You have not made a request yet. Tap New custom request to describe what you need.'}</Text>
        ) : list.map((r) => card(r, tab === 'mine'
          ? <Text style={{ color: colors.primary, marginTop: 6, fontWeight: '700' }}>{r.applicant_count || 0} offer{r.applicant_count === 1 ? '' : 's'}{r.accepted_count ? ` · ${r.accepted_count} accepted` : ''}{r.unread ? ` · ${r.unread} new message${r.unread === 1 ? '' : 's'}` : ''}</Text>
          : (r.my_application ? <Text style={{ color: colors.primary, marginTop: 6, fontWeight: '700' }}>{APP_LABEL[r.my_application.status] || r.my_application.status} · {money(r.my_application.price)}</Text> : <Text style={{ color: colors.primary, marginTop: 6, fontWeight: '700' }}>Tap to apply</Text>)))}
      </ScrollView>
      <PayoutAccountModal visible={payoutOpen} onClose={() => setPayoutOpen(false)} onSaved={load} />
    </SafeAreaView>
  );
}
