import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BorderRadius, Spacing } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { CRApplication, CRMedia, CustomRequest, customRequestsService, errText } from '../../src/services/customRequests.service';
import { MoodBoardPicker, MoodBoardView } from '../../src/components/customRequests/MoodBoard';
import { PayoutAccountModal } from '../../src/components/PayoutAccountModal';
import { ApplicationChat } from '../../src/components/customRequests/ApplicationChat';
import { ReportBlockButton } from '../../src/components/common/ReportBlockButton';
import { YouReceiveHint } from '../../src/components/fees/YouReceiveHint';

const money = (n: any) => `₦${Number(n || 0).toLocaleString()}`;
const APP_LABEL: Record<string, string> = { applied: 'Offer received', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn' };

const expiryText = (r: CustomRequest) => {
  if (r.status !== 'open') return 'Closed';
  if (r.expired) return 'Expired';
  if (!r.expires_at) return 'Open';
  const days = Math.ceil((new Date(r.expires_at).getTime() - Date.now()) / 86400000);
  return days <= 1 ? 'Expires today' : `Expires in ${days} days`;
};

type Detail = { role: 'customer' | 'provider'; request: CustomRequest; applications: CRApplication[]; can_apply?: boolean; has_payout_account?: boolean };

export default function CustomRequestDetail() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { id: idParam, chat: chatParam } = useLocalSearchParams<{ id?: string; chat?: string }>();
  const id = Number(idParam);
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState('');
  const [message, setMessage] = useState('');
  const [media, setMedia] = useState<CRMedia[]>([]);

  const load = useCallback(async () => {
    try { const r = await customRequestsService.detail(id); setD(r as Detail); setErr(''); }
    catch (e: any) { setErr(errText(e, 'Could not load this request.')); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const run = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) Alert.alert(ok); await load(); }
    catch (e: any) { Alert.alert('Could not complete', errText(e)); }
    finally { setBusy(false); }
  };
  const input = { borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, backgroundColor: colors.background } as const;
  const btn = (text: string, onPress: () => void, solid = true, danger = false) => (
    <TouchableOpacity onPress={onPress} disabled={busy} style={{ flex: 1, paddingVertical: 10, borderRadius: BorderRadius.md, alignItems: 'center', backgroundColor: solid ? (danger ? '#DC2626' : colors.primary) : 'transparent', borderWidth: solid ? 0 : 1, borderColor: colors.border, opacity: busy ? 0.6 : 1 }} accessibilityRole="button" accessibilityLabel={text}>
      <Text style={{ color: solid ? '#fff' : colors.text, fontWeight: '700' }}>{text}</Text>
    </TouchableOpacity>
  );

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md }}>
      <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
      <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Custom request</Text>
      <View style={{ width: 24 }} />
    </View>
  );
  if (!d) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>{header}{err ? <Text style={{ color: colors.textSecondary, textAlign: 'center', margin: 30 }}>{err}</Text> : <ActivityIndicator style={{ marginTop: 40 }} />}</SafeAreaView>;

  const r = d.request;
  const mine = d.applications[0];
  const customer = d.role === 'customer';
  const authId = user?.auth_id;

  const payAndBook = (a: CRApplication) => {
    Alert.alert('Book this offer', `${a.provider_name || 'The provider'} will do this for ${money(a.price)}${r?.needed_by ? ` on ${r.needed_by}${(r as any).needed_time ? ' at ' + String((r as any).needed_time).slice(0, 5) : ''}` : ''}.\n\nThis becomes a normal booking: you pay to confirm it, and you can reschedule or cancel from My bookings under the provider's booking rules.`, [
      { text: 'Not now', style: 'cancel' },
      { text: 'Continue', onPress: async () => {
        setBusy(true);
        try { const res = await customRequestsService.book(a.id); router.push({ pathname: '/bookings/[id]', params: { id: String(res.booking_id) } } as any); }
        catch (e: any) { Alert.alert('Could not book', errText(e)); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const apply = () => {
    const p = Number(price);
    if (!p || p <= 0) return Alert.alert('Your price', 'Enter the price you will charge for this job.');
    run(() => customRequestsService.apply(id, { price: p, message: message.trim() || undefined, media }), mine ? 'Offer updated' : 'Offer sent');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView contentContainerStyle={{ padding: Spacing.md, paddingBottom: 80, gap: 10 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 14, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: colors.text }}>{r.title}</Text>
            <Text style={{ fontSize: 12, color: r.status === 'open' && !r.expired ? '#047857' : colors.textSecondary }}>{expiryText(r)}</Text>
          </View>
          <Text style={{ color: colors.textSecondary }}>{r.service_name || r.service_id}{r.area ? ` · ${r.area}` : ''}{r.budget ? ` · Budget ${money(r.budget)}` : ''}{r.needed_by ? ` · ${r.needed_by}${(r as any).needed_time ? ' at ' + String((r as any).needed_time).slice(0, 5) : ''}` : ''}</Text>
          {!customer && r.customer_name ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: colors.textSecondary }}>Posted by {r.customer_name}</Text>{r.customer_auth_id ? <ReportBlockButton targetType="USER" targetId={r.customer_auth_id} blockAuthId={r.customer_auth_id} label="customer" /> : null}</View> : null}
          {r.address ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Address: {r.address}</Text> : null}
          {r.details ? <Text style={{ color: colors.text }}>{r.details}</Text> : null}
          {r.media?.length ? <View style={{ marginTop: 6 }}><Text style={{ fontWeight: '700', color: colors.text, marginBottom: 6 }}>Mood board</Text><MoodBoardView media={r.media} /></View> : null}
        </View>

        {customer ? (
          <>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Offers ({d.applications.length})</Text>
            {d.applications.length === 0 ? <Text style={{ color: colors.textSecondary }}>No offers yet. Providers who offer this service have been notified. You will get a notification for each offer.</Text> : null}
            {d.applications.map((a) => (
              <View key={a.id} style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 14, gap: 6, borderWidth: a.status === 'accepted' ? 2 : 0, borderColor: colors.primary }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <TouchableOpacity onPress={() => a.provider_user_id && router.push({ pathname: '/provider/[id]', params: { id: String(a.provider_user_id) } } as any)}><Text style={{ fontWeight: '700', color: colors.text }}>{a.provider_name || 'Provider'}</Text></TouchableOpacity>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ fontWeight: '800', color: colors.primary }}>{money(a.price)}</Text><ReportBlockButton targetType="USER" targetId={a.provider_auth_id} blockAuthId={a.provider_auth_id} label="provider" /></View>
                </View>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>{APP_LABEL[a.status] || a.status}</Text>
                {a.message ? <Text style={{ color: colors.text }}>{a.message}</Text> : null}
                <MoodBoardView media={a.media} />
                {r.status === 'open' && !r.expired && a.status !== 'accepted' ? <View style={{ flexDirection: 'row', gap: 8 }}>{btn('Accept', () => run(() => customRequestsService.accept(id, a.id), 'Accepted. Chat to agree the details, then book.'))}{a.status === 'applied' ? btn('Decline', () => run(() => customRequestsService.decline(id, a.id)), false) : null}</View> : null}
                {a.status === 'accepted' ? <View style={{ flexDirection: 'row', gap: 8 }}>{(a as any).booking_id ? btn('View booking', () => router.push({ pathname: '/bookings/[id]', params: { id: String((a as any).booking_id) } } as any)) : a.quote_id ? btn('View job & payment', () => router.push({ pathname: '/events/requests', params: { quote: String(a.quote_id) } } as any)) : btn(`Book · ${money(a.price)}`, () => payAndBook(a))}</View> : null}
                {a.status === 'accepted' && !a.quote_id && !(a as any).booking_id ? <Text style={{ fontSize: 11, color: colors.textSecondary }}>Booked for the date and time on your request, with the same protections as any booking: payment is held by iStylist until the service is done.</Text> : null}
                {a.status === 'accepted' && a.provider_user_id ? <View style={{ flexDirection: 'row', gap: 8 }}>{btn(`View ${a.provider_name || 'provider'} profile`, () => router.push({ pathname: '/provider/[id]', params: { id: String(a.provider_user_id) } } as any), false)}</View> : null}
                {a.status !== 'declined' ? <ApplicationChat applicationId={a.id} unread={a.unread} startOpen={chatParam === '1' && a.unread ? true : false} onRead={load} /> : null}
              </View>
            ))}
            {r.status !== 'open' || r.expired ? btn('Extend 7 days', () => run(() => customRequestsService.extend(id), 'Your request is open for another 7 days.')) : null}
            {r.status === 'open' && !r.expired ? btn('Close request', () => Alert.alert('Close request', 'Providers will no longer be able to apply. Your accepted providers and chats stay.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Close', onPress: () => run(() => customRequestsService.close(id)) }]), false) : null}
          </>
        ) : (
          <>
            {d.has_payout_account === false ? (
              <View style={{ backgroundColor: '#FFFBEB', borderColor: '#FCD34D', borderWidth: 1, borderRadius: BorderRadius.md, padding: 12 }}>
                <Text style={{ color: '#78350F' }}>Add your payout account details before you apply.</Text>
                <TouchableOpacity onPress={() => setPayoutOpen(true)} style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: 14, paddingVertical: 8 }} accessibilityRole="button" accessibilityLabel="Add payout account"><Text style={{ color: '#fff', fontWeight: '700' }}>Add payout account</Text></TouchableOpacity>
              </View>
            ) : null}
            {mine && mine.status !== 'withdrawn' ? (
              <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 14, gap: 6 }}>
                <Text style={{ fontWeight: '800', color: colors.text }}>Your offer · {money(mine.price)}</Text>
                <Text style={{ fontSize: 12, color: mine.status === 'accepted' ? '#047857' : colors.textSecondary }}>{mine.status === 'accepted' ? 'The customer accepted you. Chat to agree the details; they will book you through iStylist.' : mine.status === 'declined' ? 'The customer chose another provider.' : 'Waiting for the customer.'}</Text>
                {mine.message ? <Text style={{ color: colors.text }}>{mine.message}</Text> : null}
                <MoodBoardView media={mine.media} />
                {mine.quote_id ? <View style={{ flexDirection: 'row', gap: 8 }}>{btn('Open job', () => router.push({ pathname: '/events/requests', params: { quote: String(mine.quote_id), as: 'provider' } } as any))}</View> : null}
                {mine.status !== 'declined' ? <ApplicationChat applicationId={mine.id} unread={mine.unread} startOpen={chatParam === '1'} onRead={load} /> : null}
                {mine.status === 'applied' ? <View style={{ flexDirection: 'row', gap: 8 }}>{btn('Withdraw offer', () => Alert.alert('Withdraw offer', 'The customer will no longer see your offer.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Withdraw', style: 'destructive', onPress: () => run(() => customRequestsService.withdraw(id)) }]), false)}</View> : null}
              </View>
            ) : null}
            {d.can_apply ? (
              <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 14, gap: 8 }}>
                <Text style={{ fontWeight: '800', color: colors.text }}>{mine && mine.status === 'applied' ? 'Update your offer' : 'Apply with your price'}</Text>
                <YouReceiveHint amount={Number(price) || 0} />
                <TextInput style={input} value={price} onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ''))} placeholder={mine ? String(mine.price) : 'Your price in ₦'} placeholderTextColor={colors.textSecondary} keyboardType="number-pad" />
                <TextInput style={[input, { minHeight: 80, textAlignVertical: 'top' }]} value={message} onChangeText={setMessage} multiline placeholder="Say why you are a good fit, what is included and when you can do it." placeholderTextColor={colors.textSecondary} maxLength={1500} />
                <MoodBoardPicker value={media} onChange={setMedia} authId={authId} title="Photos of your work (optional)" />
                <Text style={{ color: colors.textSecondary, fontSize: 11 }}>Phone numbers, emails and links can’t be shared. Keep everything in iStylist.</Text>
                {btn(mine && mine.status === 'applied' ? 'Update offer' : 'Send offer', apply)}
              </View>
            ) : (r.status !== 'open' || r.expired) && !mine ? <Text style={{ color: colors.textSecondary }}>{r.expired ? 'This request has expired, so it no longer takes offers.' : 'This request is closed.'}</Text> : null}
          </>
        )}
      </ScrollView>
      <PayoutAccountModal visible={payoutOpen} onClose={() => setPayoutOpen(false)} onSaved={load} />
    </SafeAreaView>
  );
}
