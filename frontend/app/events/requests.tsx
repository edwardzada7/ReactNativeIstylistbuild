import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';
import { PayoutAccountModal } from '../../src/components/PayoutAccountModal';
import { payoutService } from '../../src/services/payout.service';
import { TipButton } from '../../src/components/tips/TipButton';
import { WebView } from 'react-native-webview';
import { useAuth } from '../../src/contexts/AuthContext';
import { YouReceiveHint } from '../../src/components/fees/YouReceiveHint';

type Quote = {
  id: number; event_type: string; event_date?: string; venue?: string; guests?: number; budget?: number; notes?: string; status: string;
  quote_amount?: number; deposit_percent?: number; quote_note?: string; customer_name?: string; provider_name?: string;
  delivered_at?: string | null; delivery_note?: string | null; disputed_at?: string | null; auto_release_at?: string | null;
};
const fmtDate = (v?: string | null) => { try { return v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } catch { return ''; } };
const money = (n?: number) => `₦${Number(n || 0).toLocaleString()}`;
const CUSTOMER_LABEL: Record<string, string> = { requested: 'Waiting for quote', quoted: 'Quote received', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled' };
const PLANNER_LABEL: Record<string, string> = { requested: 'New request', quoted: 'Quote sent', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled' };

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  'https://updatedistylistbeauty-marketplace-production.up.railway.app/api';
type Pay = { id: number; label: string; amount: number; status: string; commission_percent?: number };
const PAY_LABEL: Record<string, string> = { due: 'To pay', paid: 'Paid, held safely', released: 'Released to planner', refunded: 'Refunded' };
const PAY_REDIRECT = `${API_BASE_URL.replace(/\/api\/?$/, '')}/events/requests`;

// Deposit and balance for an accepted quote. The client pays into iStylist, which holds it until the client releases it.
function Payments({ q, planner, onChange }: { q: Quote; planner: boolean; onChange: () => void }) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [rows, setRows] = useState<Pay[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [checkout, setCheckout] = useState<{ url: string; id: number } | null>(null);
  const handled = useRef(false);
  const load = useCallback(async () => {
    try { const r = await apiService.get<Pay[]>(`/event-quotes/${q.id}/payments`); setRows(Array.isArray(r) ? r : []); } catch { setRows([]); }
  }, [q.id]);
  useEffect(() => { load(); }, [load]);

  const verify = async (id: number) => {
    try {
      const r = await apiService.post<{ status: string; message?: string }>(`/event-quotes/payments/${id}/verify`, {});
      Alert.alert(r?.status === 'paid' ? 'Payment received' : 'Payment not confirmed', r?.message || '');
    } catch (e: any) { Alert.alert('Could not check the payment', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
    setCheckout(null); await load(); onChange();
  };
  const pay = async (p: Pay) => {
    if (!user?.email) return Alert.alert('Email needed', 'Your account has no email address.');
    setBusy(p.id);
    try {
      const r = await apiService.post<{ authorization_url: string }>(`/event-quotes/payments/${p.id}/pay`, { email: user.email, redirect_url: PAY_REDIRECT });
      handled.current = false;
      setCheckout({ url: r.authorization_url, id: p.id });
    } catch (e: any) { Alert.alert('Could not start the payment', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
    finally { setBusy(null); }
  };
  const release = (p: Pay) => Alert.alert('Release payment', `Release ₦${Number(p.amount).toLocaleString()} to the planner? Only do this when you are happy with what was delivered.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Release', style: 'destructive', onPress: async () => {
      setBusy(p.id);
      try { await apiService.post(`/event-quotes/payments/${p.id}/release`, {}); await load(); onChange(); }
      catch (e: any) { Alert.alert('Could not release', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
      finally { setBusy(null); }
    } },
  ]);

  const [problemOpen, setProblemOpen] = useState(false);
  const [problemText, setProblemText] = useState('');
  const markDelivered = () => Alert.alert('Mark as delivered', 'Tell the client the event is done? They will be asked to release payment. If they do nothing, held payments are released to you automatically after a few days.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Mark delivered', onPress: async () => {
      setBusy(-1);
      try { await apiService.post(`/event-quotes/${q.id}/delivered`, {}); Alert.alert('Done', 'The client has been notified.'); onChange(); }
      catch (e: any) { Alert.alert('Could not mark as delivered', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
      finally { setBusy(null); }
    } },
  ]);
  const sendProblem = async () => {
    if (problemText.trim().length < 3) return Alert.alert('Tell us what went wrong', 'Please write a few words.');
    setBusy(-2);
    try { await apiService.post(`/event-quotes/${q.id}/dispute`, { note: problemText.trim() }); setProblemOpen(false); setProblemText(''); Alert.alert('Reported', 'Payments are on hold while iStylist looks into it.'); onChange(); }
    catch (e: any) { Alert.alert('Could not send the report', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
    finally { setBusy(null); }
  };

  if (!rows || rows.length === 0) return null;
  const anyPaid = rows.some((r) => r.status === 'paid');
  return (
    <View style={{ marginTop: 10, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, padding: 10, gap: 8 }}>
      <Text style={{ fontWeight: '700', color: colors.text }}>Payments</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{planner ? `The client pays into iStylist. Money is released to your wallet when the client confirms, less the ${Number(rows[0]?.commission_percent ?? 7)}% iStylist fee.` : 'You pay into iStylist, which holds the money. Release it to the planner when you are happy. Support can help if there is a problem.'}</Text>
      {rows.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '600' }}>{p.label}: ₦{Number(p.amount).toLocaleString()}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{PAY_LABEL[p.status] || p.status}</Text>
          </View>
          {!planner && p.status === 'due' ? <TouchableOpacity disabled={busy === p.id} onPress={() => pay(p)} style={[styles.btn, { backgroundColor: colors.primary, flex: 0, paddingHorizontal: 16 }]}><Text style={styles.btnText}>Pay now</Text></TouchableOpacity> : null}
          {!planner && p.status === 'paid' ? <TouchableOpacity disabled={busy === p.id} onPress={() => release(p)} style={[styles.btn, { borderWidth: 1, borderColor: colors.border, flex: 0, paddingHorizontal: 16 }]}><Text style={{ color: colors.text, fontWeight: '700' }}>Release</Text></TouchableOpacity> : null}
        </View>
      ))}
      {q.disputed_at ? (
        <Text style={{ color: '#B91C1C', fontSize: 12, backgroundColor: '#FEF2F2', padding: 8, borderRadius: 8 }}>A problem was reported on {fmtDate(q.disputed_at)}. Held payments are paused while iStylist looks into it.</Text>
      ) : q.delivered_at ? (
        <Text style={{ color: '#166534', fontSize: 12, backgroundColor: '#F0FDF4', padding: 8, borderRadius: 8 }}>
          Marked as delivered on {fmtDate(q.delivered_at)}.{q.delivery_note ? ` “${q.delivery_note}”` : ''}{anyPaid && q.auto_release_at ? ` Held payments are released to the planner automatically on ${fmtDate(q.auto_release_at)} unless the client reports a problem.` : ''}
        </Text>
      ) : anyPaid && q.auto_release_at ? (
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>If the client does nothing, held payments are released to the planner on {fmtDate(q.auto_release_at)}.</Text>
      ) : null}
      {planner && !q.delivered_at && anyPaid ? (
        <TouchableOpacity disabled={busy === -1} onPress={markDelivered} accessibilityRole="button" testID="event-mark-delivered" style={[styles.btn, { backgroundColor: colors.primary, flex: 0 }]}><Text style={styles.btnText}>Mark event as delivered</Text></TouchableOpacity>
      ) : null}
      {!planner && anyPaid && !q.disputed_at ? (
        <TouchableOpacity onPress={() => setProblemOpen(true)} accessibilityRole="button" testID="event-report-problem" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}><Text style={{ color: '#B91C1C', fontWeight: '700' }}>Report a problem</Text></TouchableOpacity>
      ) : null}
      <Modal visible={problemOpen} transparent animationType="fade" onRequestClose={() => setProblemOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 16, gap: 10 }}>
            <Text style={{ fontWeight: '700', color: colors.text, fontSize: 16 }}>Report a problem</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Automatic release stops and iStylist will look into it.</Text>
            <TextInput value={problemText} onChangeText={setProblemText} multiline placeholder="What went wrong?" placeholderTextColor={colors.textSecondary} style={{ minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.text, textAlignVertical: 'top' }} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setProblemOpen(false)} style={[styles.btn, { borderWidth: 1, borderColor: colors.border }]}><Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy === -2} onPress={sendProblem} style={[styles.btn, { backgroundColor: '#B91C1C' }]}><Text style={styles.btnText}>Send report</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(checkout)} animationType="slide" onRequestClose={() => checkout && verify(checkout.id)}>
        <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md }}>
            <TouchableOpacity onPress={() => checkout && verify(checkout.id)} accessibilityRole="button" accessibilityLabel="Close and check payment"><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
            <Text style={{ fontWeight: '700', color: colors.text }}>Pay securely</Text>
            <View style={{ width: 24 }} />
          </View>
          {checkout ? (
            <WebView
              source={{ uri: checkout.url }}
              onShouldStartLoadWithRequest={(req) => {
                if (req.url.startsWith(PAY_REDIRECT) && !handled.current) { handled.current = true; verify(checkout.id); return false; }
                return true;
              }}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

type ChatMsg = { id: number; sender_auth_id: string; body: string; created_at: string };

// Chat about this one event request. Its own thread, separate from booking chat.
function QuoteChat({ q, planner, startOpen, unread, onRead }: { q: Quote; planner: boolean; startOpen: boolean; unread: number; onRead: (id: number) => void }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(startOpen);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [canSend, setCanSend] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const load = useCallback(async () => {
    try {
      const r = await apiService.get<{ messages: ChatMsg[]; me: string; open: boolean }>(`/event-quotes/${q.id}/messages`);
      setMsgs(r?.messages || []); setMeId(r?.me || null); setCanSend(r?.open !== false); onRead(q.id);
    } catch { /* keep what we have */ }
  }, [q.id, onRead]);
  useEffect(() => {
    if (!open) return undefined;
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [open, load]);
  useEffect(() => { if (open) setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50); }, [msgs.length, open]);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try { await apiService.post(`/event-quotes/${q.id}/messages`, { body }); setText(''); await load(); }
    catch (e: any) { const d = e?.response?.data?.detail; Alert.alert('Message not sent', typeof d === 'string' ? d : e?.friendlyMessage || 'Please try again.'); }
    finally { setSending(false); }
  };
  return (
    <View style={{ marginTop: 10 }} testID="event-chat">
      <TouchableOpacity onPress={() => setOpen((v) => !v)} accessibilityRole="button" style={[styles.btn, { flex: 0, borderWidth: 1, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{open ? 'Hide messages' : `Message ${planner ? 'client' : 'planner'}${unread > 0 ? ` (${unread} new)` : ''}`}</Text>
      </TouchableOpacity>
      {open ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ marginTop: 8, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, padding: 10 }}>
          <ScrollView ref={scroller} style={{ maxHeight: 260 }} nestedScrollEnabled>
            {msgs.length === 0 ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>No messages yet. Ask a question about the event here.</Text> : null}
            {msgs.map((m) => {
              const mine = m.sender_auth_id === meId;
              return (
                <View key={m.id} style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 6 }}>
                  <View style={{ maxWidth: '82%', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: mine ? colors.primary : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                    <Text style={{ color: mine ? '#fff' : colors.text }}>{m.body}</Text>
                    <Text style={{ fontSize: 10, marginTop: 2, color: mine ? 'rgba(255,255,255,0.75)' : colors.textSecondary }}>{new Date(m.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
          {canSend ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'flex-end' }}>
              <TextInput value={text} onChangeText={setText} maxLength={1000} multiline placeholder="Write a message" placeholderTextColor={colors.textSecondary} style={[styles.input, { flex: 1, maxHeight: 90, borderColor: colors.border, color: colors.text }]} testID="event-chat-input" />
              <TouchableOpacity disabled={sending || !text.trim()} onPress={send} accessibilityRole="button" style={[styles.btn, { flex: 0, paddingHorizontal: 16, backgroundColor: colors.primary, opacity: sending || !text.trim() ? 0.5 : 1 }]}><Text style={styles.btnText}>Send</Text></TouchableOpacity>
            </View>
          ) : <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 8 }}>This request is closed, so you can no longer send messages.</Text>}
          <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 6 }}>Phone numbers, emails and links can’t be shared. Keep everything in iStylist so you stay protected.</Text>
        </KeyboardAvoidingView>
      ) : null}
    </View>
  );
}

// Opens the phone's calendar with this event filled in (no extra app permission needed).
function addToCalendar(q: Quote) {
  if (!q.event_date) return;
  const start = String(q.event_date).replace(/-/g, '');
  const next = new Date(`${q.event_date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10).replace(/-/g, '');
  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${q.event_type} (iStylist)`)}&dates=${start}/${end}${q.venue ? `&location=${encodeURIComponent(q.venue)}` : ''}&details=${encodeURIComponent('Booked through iStylist')}`;
  Linking.openURL(url).catch(() => Alert.alert('Could not open the calendar', 'Please try again.'));
}

// Event requests: customers see the quotes they asked for; event planners see their inbox and reply with a price.
export default function EventRequests() {
  const { colors } = useTheme();
  const router = useRouter();
  const { quote: focusParam, chat: chatParam, as: asParam } = useLocalSearchParams<{ quote?: string; chat?: string; as?: string }>();
  const asProvider = asParam === 'provider';
  const focusId = Number(focusParam) || null;
  const openChat = chatParam === '1';
  const [unread, setUnread] = useState<Record<string, number>>({});
  const loadUnread = useCallback(async () => { try { const r = await apiService.get<Record<string, number>>('/event-quotes/messages/unread'); setUnread(r || {}); } catch { /* badge is optional */ } }, []);
  const markRead = useCallback((id: number) => setUnread((u) => (u[String(id)] ? { ...u, [String(id)]: 0 } : u)), []);
  const [planner, setPlanner] = useState<boolean | null>(null);
  const [kind, setKind] = useState<'all' | 'event' | 'custom'>('all');
  const [noAcct, setNoAcct] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  useEffect(() => { if (planner) payoutService.getAccount().then((a) => setNoAcct(!a)).catch(() => {}); }, [planner]);
  const [rows, setRows] = useState<Quote[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [amount, setAmount] = useState<Record<number, string>>({});
  const [deposit, setDeposit] = useState<Record<number, string>>({});
  const [note, setNote] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    let isPlanner = false;
    try {
      const t = await apiService.get<{ provider_type?: string }>('/me/account-type');
      isPlanner = t?.provider_type === 'event_planner';
    } catch { /* customers have no account type: treat as customer */ }
    isPlanner = isPlanner || asProvider;
    setPlanner(isPlanner);
    try {
      const r = await apiService.get<Quote[]>(isPlanner ? '/event-quotes/provider' : '/event-quotes/mine');
      setRows(Array.isArray(r) ? r : []);
    } catch { setRows([]); }
  }, [asProvider]);
  useFocusEffect(useCallback(() => { load(); loadUnread(); }, [load, loadUnread]));

  const act = async (q: Quote, path: string, query = '') => {
    setBusy(q.id);
    try { await apiService.post(`/event-quotes/${q.id}/${path}${query}`, {}); await load(); }
    catch (e: any) { Alert.alert('Could not update', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
    finally { setBusy(null); }
  };
  const sendQuote = async (q: Quote) => {
    const a = Number(amount[q.id] ?? q.quote_amount ?? 0);
    if (!(a > 0)) return Alert.alert('Price needed', 'Enter the total price in naira.');
    setBusy(q.id);
    try {
      const d = deposit[q.id] ?? String(q.deposit_percent ?? 30);
      await apiService.post(`/event-quotes/${q.id}/quote`, { amount: a, deposit_percent: d === '' ? null : Number(d), note: (note[q.id] ?? q.quote_note ?? '').trim() || null });
      Alert.alert('Quote sent');
      await load();
    } catch (e: any) { Alert.alert('Could not send', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.'); }
    finally { setBusy(null); }
  };

  const input = [styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{planner ? 'Event requests' : 'My event requests'}</Text>
        <View style={{ width: 24 }} />
      </View>
      {rows === null ? <ActivityIndicator style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: Spacing.md, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          {planner && noAcct ? (
            <View style={{ backgroundColor: '#FFFBEB', borderColor: '#FCD34D', borderWidth: 1, borderRadius: BorderRadius.md, padding: 12, marginBottom: 12 }}>
              <Text style={{ color: '#78350F' }}>Add your payout account details before you send quotes. Deposits and released payments are paid out to that account.</Text>
              <TouchableOpacity onPress={() => setPayoutOpen(true)} style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: 14, paddingVertical: 8 }} accessibilityRole="button" accessibilityLabel="Add account details"><Text style={{ color: '#fff', fontWeight: '700' }}>Add account details</Text></TouchableOpacity>
            </View>
          ) : null}
          <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>
            {planner ? 'Reply to each request with a price. When a client accepts, the deposit and balance are paid into iStylist and released to you when the client confirms.' : 'Quotes you asked event planners for. Accept one to confirm the planner.'}
          </Text>
          {!planner ? (
            <View style={{ marginBottom: 14 }}>
              <TouchableOpacity onPress={() => router.push({ pathname: '/(tabs)/search', params: { type: 'event_planner' } } as any)} style={{ backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }} accessibilityRole="button" accessibilityLabel="Request an event quote">
                <Ionicons name="balloon-outline" size={18} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '700' }}>Request an event quote</Text>
              </TouchableOpacity>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 6 }}>Choose a planner and send your details. Their quote will show up on this page.</Text>
            </View>
          ) : null}
          {(() => {
            const nCustom = rows.filter((x: any) => x.source === 'custom_request').length;
            if (!nCustom || nCustom === rows.length) return null;
            return (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {([['all', 'All'], ['event', 'Event requests'], ['custom', 'Custom requests']] as const).map(([k, label]) => (
                  <TouchableOpacity key={k} onPress={() => setKind(k)} accessibilityRole="button" style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: kind === k ? colors.primary : colors.border, backgroundColor: kind === k ? colors.primary : 'transparent' }}>
                    <Text style={{ color: kind === k ? '#fff' : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            );
          })()}
          {rows.length === 0 ? <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 30 }}>{planner ? 'No requests yet.' : 'You have not asked for a quote yet. Tap Request an event quote above to get started.'}</Text> : null}
          {rows.filter((x: any) => kind === 'all' || (kind === 'custom') === (x.source === 'custom_request')).map((q) => (
            <View key={q.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: q.id === focusId ? colors.primary : colors.border }, q.id === focusId ? { borderWidth: 2 } : null]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ alignSelf: 'flex-start', fontSize: 10, fontWeight: '800', marginBottom: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', color: (q as any).source === 'custom_request' ? '#6D28D9' : '#0F766E', backgroundColor: (q as any).source === 'custom_request' ? '#EDE9FE' : '#CCFBF1' }}>{(q as any).source === 'custom_request' ? 'CUSTOM REQUEST' : 'EVENT REQUEST'}</Text>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{q.event_type}{q.event_date ? ` · ${q.event_date}` : ''}</Text>
                  <Text style={{ color: colors.textSecondary }}>{planner ? q.customer_name || 'Client' : q.provider_name || 'Planner'}{q.venue ? ` · ${q.venue}` : ''}</Text>
                </View>
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>{(planner ? PLANNER_LABEL : CUSTOMER_LABEL)[q.status] || q.status}</Text>
              </View>
              <Text style={{ color: colors.textSecondary, marginTop: 6 }}>{q.guests ? `${q.guests} guests` : ''}{q.guests && q.budget ? ' · ' : ''}{q.budget ? `Budget ${money(q.budget)}` : ''}</Text>
              {q.notes ? <Text style={{ color: colors.text, marginTop: 4 }}>{q.notes}</Text> : null}
              {q.quote_amount != null ? (
                <View style={[styles.quote, { backgroundColor: `${colors.primary}14` }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Quote: {money(q.quote_amount)}{q.deposit_percent != null ? ` · deposit ${q.deposit_percent}% (${money(q.quote_amount * q.deposit_percent / 100)})` : ''}</Text>
                  {q.quote_note ? <Text style={{ color: colors.text, marginTop: 4 }}>{q.quote_note}</Text> : null}
                </View>
              ) : null}
              {!planner && q.status === 'quoted' ? (
                <View style={styles.row}>
                  <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} disabled={busy === q.id} onPress={() => act(q, 'accept')}><Text style={styles.btnText}>Accept quote</Text></TouchableOpacity>
                  <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: colors.border }]} disabled={busy === q.id} onPress={() => act(q, 'decline')}><Text style={{ color: colors.text, fontWeight: '700' }}>Decline</Text></TouchableOpacity>
                </View>
              ) : null}
              {!planner && q.status === 'requested' ? (
                <View style={styles.row}><TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: colors.border }]} disabled={busy === q.id} onPress={() => act(q, 'cancel')}><Text style={{ color: colors.text, fontWeight: '700' }}>Cancel request</Text></TouchableOpacity></View>
              ) : null}
              {planner && (q.status === 'requested' || q.status === 'quoted') ? (
                <View style={{ marginTop: 10, gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput style={[...input, { flex: 2 }]} placeholder="Total price (₦)" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" value={amount[q.id] ?? (q.quote_amount != null ? String(q.quote_amount) : '')} onChangeText={(t) => setAmount((m) => ({ ...m, [q.id]: t.replace(/[^0-9.]/g, '') }))} />
                    <TextInput style={[...input, { flex: 1 }]} placeholder="Deposit %" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" value={deposit[q.id] ?? String(q.deposit_percent ?? 30)} onChangeText={(t) => setDeposit((m) => ({ ...m, [q.id]: t.replace(/[^0-9]/g, '') }))} />
                  </View>
                  <YouReceiveHint amount={Number(amount[q.id] ?? q.quote_amount ?? 0)} />
                  <TextInput style={[...input, { minHeight: 60, textAlignVertical: 'top' }]} multiline maxLength={1500} placeholder="What is included, payment plan, validity" placeholderTextColor={colors.textSecondary} value={note[q.id] ?? q.quote_note ?? ''} onChangeText={(t) => setNote((m) => ({ ...m, [q.id]: t }))} />
                  <View style={styles.row}>
                    <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} disabled={busy === q.id} onPress={() => sendQuote(q)}><Text style={styles.btnText}>{q.status === 'quoted' ? 'Update quote' : 'Send quote'}</Text></TouchableOpacity>
                    <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: colors.border }]} disabled={busy === q.id} onPress={() => act(q, 'decline', '?who=provider')}><Text style={{ color: colors.text, fontWeight: '700' }}>Decline request</Text></TouchableOpacity>
                  </View>
                </View>
              ) : null}
              {['requested', 'quoted', 'accepted'].includes(q.status) ? <QuoteChat q={q} planner={Boolean(planner)} startOpen={openChat && q.id === focusId} unread={unread[String(q.id)] || 0} onRead={markRead} /> : null}
              {q.status === 'accepted' ? <Payments q={q} planner={Boolean(planner)} onChange={load} /> : null}
              {q.status === 'accepted' && !planner ? <TipButton quoteId={q.id} baseAmount={q.quote_amount ?? null} /> : null}
              {q.event_date && ['quoted', 'accepted'].includes(q.status) ? (
                <TouchableOpacity onPress={() => addToCalendar(q)} accessibilityRole="button" testID="event-add-calendar" style={{ alignSelf: 'flex-start', paddingVertical: 8 }}><Text style={{ color: colors.primary, fontWeight: '700' }}>Add to calendar</Text></TouchableOpacity>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
      <PayoutAccountModal visible={payoutOpen} onClose={() => setPayoutOpen(false)} onSaved={() => setNoAcct(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  card: { borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: 12 },
  quote: { borderRadius: BorderRadius.md, padding: 10, marginTop: 10 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: BorderRadius.md },
  btnText: { color: '#fff', fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, padding: 10, fontSize: 14 },
});
