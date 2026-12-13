import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button } from '../../src/components/common';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';
import { formatCurrency } from '../../src/utils/currency';

type Rate = { id: number; destination: string; fee: number; active: boolean };

// Provider: flat travel fees per destination (e.g. Lagos 800, Abuja 1500). Customers pick one when booking a home/travel visit.
export default function ProviderTravelRates() {
  const router = useRouter();
  const { colors } = useTheme();
  const [list, setList] = useState<Rate[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [destination, setDestination] = useState('');
  const [fee, setFee] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await apiService.get<any>('/travel-rates/mine');
      setList(Array.isArray(r) ? r : []);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    const f = Number(fee);
    if (destination.trim().length < 2) return Alert.alert('Destination needed', 'Type the city or state, e.g. Lagos or Abuja.');
    if (!Number.isFinite(f) || f < 0 || fee.trim() === '') return Alert.alert('Fee needed', 'Enter the travel fee in naira (0 for free).');
    setBusy(true);
    try {
      await apiService.post('/travel-rates', { destination: destination.trim(), fee: f });
      setDestination('');
      setFee('');
      load();
    } catch (e: any) {
      Alert.alert('Could not save', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = (r: Rate) => {
    Alert.alert('Remove destination', `Remove ${r.destination}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => { try { await apiService.delete(`/travel-rates/${r.id}`); load(); } catch { Alert.alert('Could not remove'); } } },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Travel destinations</Text>
        <View style={{ width: 24 }} />
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: Spacing.md }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>
            Add the places you travel to and a flat fee for each (for example Lagos ₦800, Abuja ₦1,500). Customers choose one when they book a home visit. This is in addition to your service price.
          </Text>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text }]} placeholder="Destination (e.g. Abuja)" placeholderTextColor={colors.textSecondary} value={destination} onChangeText={setDestination} maxLength={60} />
            <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text }]} placeholder="Flat travel fee in ₦" placeholderTextColor={colors.textSecondary} value={fee} onChangeText={(t) => setFee(t.replace(/[^0-9.]/g, ''))} keyboardType="numeric" />
            <Button title={busy ? 'Saving...' : 'Add destination'} onPress={add} disabled={busy} />
          </View>
          <Text style={[styles.section, { color: colors.text }]}>Your destinations</Text>
          {list.length === 0 ? (
            <Text style={{ color: colors.textSecondary }}>None yet. Customers will only see your nearby (per-km) option if you have set one.</Text>
          ) : list.map((r) => (
            <View key={r.id} style={[styles.row, { backgroundColor: colors.surface }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>{r.destination}</Text>
                <Text style={{ color: colors.textSecondary }}>{formatCurrency(r.fee)}</Text>
              </View>
              <TouchableOpacity onPress={() => remove(r)} accessibilityRole="button" accessibilityLabel={`Remove ${r.destination}`}>
                <Ionicons name="trash-outline" size={22} color={Colors.error} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: BorderRadius.md, padding: Spacing.md, gap: Spacing.sm },
  input: { borderRadius: BorderRadius.md, padding: Spacing.md, fontSize: FontSizes.md },
  section: { fontSize: FontSizes.md, fontWeight: '700', marginTop: Spacing.lg, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: BorderRadius.md, marginBottom: Spacing.sm },
});
