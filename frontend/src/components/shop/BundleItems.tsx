import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency } from '../../utils/currency';

type Row = { key: string; image?: string | null; name: string; info?: string; price: number; photo: boolean };

// Everything inside a package (services) or bundle (products): photo, name, details and normal price, then the
// items total, the bundle price and how much the buyer saves. Pass `services` for a package or `products` for a bundle.
export function BundleItems({ services, products, price, fullPrice, saving }: {
  services?: any[]; products?: any[]; price: number; fullPrice?: number; saving?: number;
}) {
  const { colors } = useTheme();
  const rows: Row[] = products
    ? products.map((p) => ({ key: `p${p.id}`, image: p.image, name: p.name, info: p.description || '', price: Number(p.price) || 0, photo: true }))
    : (services || []).map((s) => {
        const where = [s.in_store && 'In store', s.home_service && 'Home service', s.travel_service && 'Travel'].filter(Boolean).join(' · ');
        const meta = [s.duration_minutes ? `${s.duration_minutes} min` : '', where].filter(Boolean).join(' · ');
        return { key: `s${s.id}`, name: s.name, info: [s.description, meta].filter(Boolean).join(' — '), price: Number(s.price) || 0, photo: false };
      });
  if (rows.length === 0) return null;
  const save = Number(saving) || 0;
  return (
    <View style={[styles.box, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      {rows.map((r, i) => (
        <View key={r.key} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
          {r.photo ? (
            r.image ? (
              <Image source={{ uri: r.image }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: colors.background }]}>
                <Ionicons name="image-outline" size={18} color={colors.textMuted} />
              </View>
            )
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{r.name}</Text>
            {r.info ? <Text style={{ color: colors.textSecondary, fontSize: 11 }} numberOfLines={2}>{r.info}</Text> : null}
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{formatCurrency(r.price)}</Text>
        </View>
      ))}
      <View style={[styles.totals, { borderTopColor: colors.border }]}>
        {Number(fullPrice) > 0 ? (
          <View style={styles.line}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Items separately</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, textDecorationLine: save > 0 ? 'line-through' : 'none' }}>{formatCurrency(Number(fullPrice))}</Text>
          </View>
        ) : null}
        <View style={styles.line}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Price</Text>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{formatCurrency(price)}</Text>
        </View>
        {save > 0 ? (
          <View style={styles.line}>
            <Text style={{ color: '#15803d', fontWeight: '700', fontSize: 13 }}>You save</Text>
            <Text style={{ color: '#15803d', fontWeight: '700', fontSize: 13 }}>{formatCurrency(save)}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 10, marginTop: 8 },
  row: { flexDirection: 'row', gap: 8, padding: 8, alignItems: 'center' },
  thumb: { width: 44, height: 44, borderRadius: 8 },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  totals: { borderTopWidth: StyleSheet.hairlineWidth, padding: 8, gap: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
