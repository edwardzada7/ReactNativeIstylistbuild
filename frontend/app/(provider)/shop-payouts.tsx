import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { shopPayoutsService, ShopPayoutsResponse } from '../../src/services/shopPayouts.service';
import { formatCurrency } from '../../src/utils/currency';

const STATUS: Record<string, { label: string; color: string }> = {
  held: { label: 'Held', color: Colors.warning },
  released: { label: 'Paid to wallet', color: Colors.success },
  void: { label: 'Cancelled', color: Colors.textMuted },
};

export default function ShopPayoutsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [data, setData] = useState<ShopPayoutsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      setData(await shopPayoutsService.mine());
    } catch (e: any) {
      setError(e?.friendlyMessage || e?.message || 'Could not load payouts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const live = (data?.payouts || []).filter((p) => p.status !== 'void');
  const sum = (k: 'gross' | 'commission') => live.reduce((t, p) => t + Number(p[k] || 0), 0);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Shop payouts</Text>
        <View style={{ width: 24 }} />
      </View>
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {!!error && <Text style={{ color: Colors.error, marginBottom: 12 }}>{error}</Text>}
          {data && (
            <>
              <View style={styles.grid}>
                <View style={[styles.card, { backgroundColor: colors.surface }]}><Text style={[styles.small, { color: colors.textSecondary }]}>Waiting for release</Text><Text style={[styles.big, { color: Colors.warning }]}>{formatCurrency(data.summary.held)}</Text></View>
                <View style={[styles.card, { backgroundColor: colors.surface }]}><Text style={[styles.small, { color: colors.textSecondary }]}>Paid to your wallet</Text><Text style={[styles.big, { color: Colors.success }]}>{formatCurrency(data.summary.released)}</Text></View>
                <View style={[styles.card, { backgroundColor: colors.surface }]}><Text style={[styles.small, { color: colors.textSecondary }]}>Total sales</Text><Text style={[styles.med, { color: colors.text }]}>{formatCurrency(sum('gross'))}</Text></View>
                <View style={[styles.card, { backgroundColor: colors.surface }]}><Text style={[styles.small, { color: colors.textSecondary }]}>Shop commission</Text><Text style={[styles.med, { color: colors.text }]}>{formatCurrency(sum('commission'))}</Text></View>
              </View>
              <View style={[styles.note, { backgroundColor: colors.surface }]}>
                <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm }}>
                  After a customer receives an order, your money is held for {data.hold_hours} hours so returns can be handled. Then it is released to your wallet, minus the shop commission. Withdraw from your wallet to your saved bank account.
                </Text>
                <TouchableOpacity onPress={() => router.push('/(provider)/wallet' as any)} style={{ marginTop: 8 }}><Text style={{ color: Colors.primary, fontWeight: '700' }}>Open wallet</Text></TouchableOpacity>
              </View>
              {data.payouts.length === 0 ? (
                <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 24 }}>No payouts yet. They appear once a customer receives an order.</Text>
              ) : data.payouts.map((p) => {
                const st = STATUS[p.status] || STATUS.held;
                return (
                  <View key={p.id} style={[styles.row, { backgroundColor: colors.surface }]}>
                    <View style={styles.rowTop}>
                      <Text style={{ color: colors.text, fontWeight: '700' }}>Order #{p.order_id}</Text>
                      <Text style={{ color: st.color, fontWeight: '700', fontSize: FontSizes.sm }}>{st.label}</Text>
                    </View>
                    <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm, marginTop: 4 }}>
                      Sale {formatCurrency(p.gross)} · Fee {formatCurrency(p.commission)} ({Number(p.commission_pct || 0)}%)
                    </Text>
                    <Text style={{ color: colors.text, fontWeight: '600', marginTop: 2 }}>You get {formatCurrency(p.net)}</Text>
                    {(p.status === 'held' && p.due_at) || (p.status === 'released' && p.released_at) ? (
                      <Text style={{ color: colors.textMuted, fontSize: FontSizes.xs, marginTop: 2 }}>
                        {p.status === 'released' ? 'Paid ' : 'Releases '}{new Date((p.status === 'released' ? p.released_at : p.due_at) as string).toLocaleString()}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  content: { padding: Spacing.md, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', padding: Spacing.md, borderRadius: BorderRadius.lg },
  small: { fontSize: FontSizes.xs },
  big: { fontSize: FontSizes.lg, fontWeight: '800', marginTop: 4 },
  med: { fontSize: FontSizes.md, fontWeight: '700', marginTop: 4 },
  note: { padding: Spacing.md, borderRadius: BorderRadius.lg, marginVertical: 12 },
  row: { padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: 10 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
});
