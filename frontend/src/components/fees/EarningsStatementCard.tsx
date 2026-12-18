import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { feesService, Statement } from '../../services/fees.service';

const money = (n: number) => `₦${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const shift = (m: string, d: number) => { const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7)) - 1 + d; const dt = new Date(Date.UTC(y, mo, 1)); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`; };
const label = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function EarningsStatementCard() {
  const { colors } = useTheme();
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await feesService.statement(month)); } catch { setData(null); } finally { setLoading(false); }
  }, [month]);
  useEffect(() => { load(); }, [load]);

  const row = (k: string, v: string, bold?: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={{ color: colors.textSecondary }}>{k}</Text>
      <Text style={{ color: colors.text, fontWeight: bold ? '800' : '600' }}>{v}</Text>
    </View>
  );

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginTop: 16 }}>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>Earnings statement</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 }}>
        <TouchableOpacity onPress={() => setMonth((m) => shift(m, -1))} accessibilityRole="button" accessibilityLabel="Previous month"><Ionicons name="chevron-back" size={22} color={colors.text} /></TouchableOpacity>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{label(month)}</Text>
        <TouchableOpacity disabled={month >= thisMonth} onPress={() => setMonth((m) => shift(m, 1))} accessibilityRole="button" accessibilityLabel="Next month"><Ionicons name="chevron-forward" size={22} color={month >= thisMonth ? colors.border : colors.text} /></TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} /> : !data || data.lines.length === 0 ? (
        <Text style={{ color: colors.textSecondary }}>No completed jobs or bookings this month.</Text>
      ) : (
        <>
          {row('Sales', money(data.totals.gross))}
          {row("iStylist's fee", `-${money(data.totals.fee)}`)}
          {data.totals.vat > 0 ? row('VAT on the fee', money(data.totals.vat)) : null}
          {row('You received', money(data.totals.net), true)}
          <TouchableOpacity onPress={() => setOpen((o) => !o)} style={{ marginTop: 8 }} accessibilityRole="button">
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{open ? 'Hide details' : `Show ${data.lines.length} item${data.lines.length === 1 ? '' : 's'}`}</Text>
          </TouchableOpacity>
          {open ? data.lines.map((l, i) => (
            <View key={`${l.ref}-${i}`} style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{l.ref}{l.date ? ` · ${l.date}` : ''}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{money(l.gross)} · fee {money(l.fee)}{l.vat > 0 ? ` · VAT ${money(l.vat)}` : ''} · you received {money(l.net)}</Text>
            </View>
          )) : null}
        </>
      )}
    </View>
  );
}
