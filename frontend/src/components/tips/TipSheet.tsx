import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BorderRadius, Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { TipInfo, tipsService, tipErrText } from '../../services/tips.service';

type Props = { visible: boolean; onClose: () => void; onSent?: () => void; bookingId?: number; quoteId?: number; baseAmount?: number | null };

/** "Say thanks" sheet: amount chips, a note, and (for businesses with staff) who the tip is for. Paid from the wallet, 100% to the provider. */
export function TipSheet({ visible, onClose, onSent, bookingId, quoteId, baseAmount }: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const [info, setInfo] = useState<TipInfo | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lowWallet, setLowWallet] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setInfo(null); setAmount(''); setNote(''); setError(null); setLowWallet(false); setDone(false);
    tipsService.info({ booking_id: bookingId, quote_id: quoteId })
      .then((i) => { setInfo(i); setStaffId(i.assigned_staff_id ?? null); })
      .catch((e) => setError(tipErrText(e)));
  }, [visible, bookingId, quoteId]);

  const n = Number(amount) || 0;
  const pct = (p: number) => Math.round(((baseAmount || 0) * p) / 100 / 50) * 50;
  const chips: number[] = [
    ...(baseAmount && baseAmount > 0 ? [pct(5), pct(10), pct(15)].filter((v) => v >= (info?.min ?? 100)) : []),
    ...[500, 1000, 2000],
  ].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6);

  const send = async () => {
    if (n < (info?.min ?? 100)) return setError(`The smallest tip is ${formatCurrency(info?.min ?? 100)}`);
    setBusy(true); setError(null); setLowWallet(false);
    try {
      await tipsService.send({ booking_id: bookingId, quote_id: quoteId, amount: n, note: note.trim() || undefined, staff_id: staffId });
      setDone(true);
      onSent?.();
    } catch (e: any) {
      if (e?.response?.status === 402) setLowWallet(true);
      setError(tipErrText(e));
    } finally { setBusy(false); }
  };

  const chip = (on: boolean) => ({ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface } as const);
  const input = { borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, backgroundColor: colors.surface } as const;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.md, maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Say thanks with a tip</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
          </View>
          {!info && !error ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 30 }} /> : null}
          {!info && error ? <Text style={{ color: colors.textSecondary, marginVertical: 20 }}>{error}</Text> : null}
          {info && !info.eligible ? <Text style={{ color: colors.textSecondary, marginVertical: 20 }}>{info.reason || 'You cannot tip for this yet.'}</Text> : null}
          {done ? (
            <View style={{ alignItems: 'center', paddingVertical: 24 }}>
              <Ionicons name="heart" size={40} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginTop: 8 }}>Tip sent. Thank you!</Text>
              <Text style={{ color: colors.textSecondary, marginTop: 4, textAlign: 'center' }}>{formatCurrency(n)} went to {info?.provider_name || 'your provider'}.</Text>
              <TouchableOpacity onPress={onClose} style={{ marginTop: 16, backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: 28, paddingVertical: 12 }}><Text style={{ color: '#fff', fontWeight: '800' }}>Done</Text></TouchableOpacity>
            </View>
          ) : info && info.eligible ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 12 }}>
              <Text style={{ color: colors.textSecondary }}>A tip goes from your wallet to {info.provider_name || 'your provider'}. They get 100% of it. It is optional.</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {chips.map((v) => <TouchableOpacity key={v} onPress={() => setAmount(String(v))} style={chip(n === v)} accessibilityRole="button"><Text style={{ color: n === v ? '#fff' : colors.text }}>{formatCurrency(v)}</Text></TouchableOpacity>)}
              </View>
              <TextInput style={input} value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="Or type an amount (₦)" placeholderTextColor={colors.textSecondary} maxLength={7} />
              {(info.staff?.length || 0) > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Who is this for?</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <TouchableOpacity onPress={() => setStaffId(null)} style={chip(staffId === null)}><Text style={{ color: staffId === null ? '#fff' : colors.text }}>Whole team</Text></TouchableOpacity>
                    {info.staff!.map((s) => <TouchableOpacity key={s.id} onPress={() => setStaffId(s.id)} style={chip(staffId === s.id)}><Text style={{ color: staffId === s.id ? '#fff' : colors.text }}>{s.name}</Text></TouchableOpacity>)}
                  </View>
                </View>
              ) : null}
              <Text style={{ color: colors.text, fontWeight: '700' }}>Add a note (optional)</Text>
              <TextInput style={[input, { minHeight: 70, textAlignVertical: 'top' }]} value={note} onChangeText={setNote} multiline maxLength={200} placeholder={(info.staff?.length || 0) > 0 ? 'e.g. For Amaka, thank you for the lovely braids' : 'e.g. Thank you, I loved it'} placeholderTextColor={colors.textSecondary} />
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Do not put phone numbers or links in the note.</Text>
              {error ? <Text style={{ color: '#B91C1C' }}>{error}</Text> : null}
              {lowWallet ? <TouchableOpacity onPress={() => { onClose(); router.push('/(tabs)/wallet' as any); }} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '800' }}>Top up wallet</Text></TouchableOpacity> : null}
              <TouchableOpacity onPress={send} disabled={busy || n <= 0} style={{ backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center', opacity: busy || n <= 0 ? 0.55 : 1 }} accessibilityRole="button" accessibilityLabel="Send tip">
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>{n > 0 ? `Send ${formatCurrency(n)} tip` : 'Send tip'}</Text>}
              </TouchableOpacity>
            </ScrollView>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
