import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button } from '../../src/components/common';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { shopService } from '../../src/services/shop.service';
import apiService from '../../src/services/api';
import { formatCurrency } from '../../src/utils/currency';


type Draft = { id?: number; name: string; description: string; product_ids: string[]; price: string; active: boolean };

// Seller: bundle several of your own products at one lower price.
export default function ProviderShopBundles() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [services, setServices] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [s, b] = await Promise.all([
        shopService.getProviderProducts(String(user.auth_id)),
        apiService.get<any>('/me/shop-bundles').catch(() => []),
      ]);
      setServices((s || []).filter((x: any) => x.approved));
      setList(Array.isArray(b) ? b : []);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);
  useEffect(() => { load(); }, [load]);

  const chosen = draft ? services.filter((s) => draft.product_ids.includes(String(s.id))) : [];
  const full = chosen.reduce((n, s) => n + Number(s.price || 0), 0);
  const price = Number(draft?.price || 0);

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return Alert.alert('Name needed', 'Give the bundle a name.');
    if (chosen.length < 2) return Alert.alert('Pick products', 'Pick at least two products.');
    if (!(price > 0)) return Alert.alert('Price needed', 'Enter the bundle price.');
    if (price > full) return Alert.alert('Price too high', `The price cannot be more than the products added up (${formatCurrency(full)}).`);
    setBusy(true);
    try {
      const body = { name: draft.name.trim(), description: draft.description.trim() || null, product_ids: draft.product_ids.map(Number), price, active: draft.active };
      if (draft.id) await apiService.put(`/me/shop-bundles/${draft.id}`, body); else await apiService.post('/me/shop-bundles', body);
      setDraft(null);
      load();
    } catch (e: any) {
      Alert.alert('Could not save', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = (id: number) =>
    Alert.alert('Delete bundle?', 'Customers will no longer see it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { try { await apiService.delete(`/me/shop-bundles/${id}`); load(); } catch { Alert.alert('Could not delete'); } } },
    ]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>My Bundles</Text>
        <View style={{ width: 24 }} />
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>
            Sell several of your products together at one lower price, like "Hair care set". Buyers add it to the cart as one item.
          </Text>
          {list.map((b) => (
            <View key={b.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{b.name}{b.active === false ? ' (hidden)' : ''}</Text>
              <Text style={{ color: colors.textSecondary }}>{(b.products || []).map((x: any) => x.name).join(' + ')}</Text>
              <Text style={{ color: colors.text, marginTop: 4 }}>{formatCurrency(b.price)}  <Text style={{ color: Colors.success || '#15803d' }}>saves {formatCurrency(b.saving)}</Text></Text>
              <View style={styles.row}>
                <Button title="Edit" variant="outline" size="small" onPress={() => setDraft({ id: b.id, name: b.name, description: b.description || '', product_ids: (b.product_ids || []).map(String), price: String(b.price), active: b.active !== false })} />
                <Button title="Delete" variant="outline" size="small" onPress={() => remove(b.id)} />
              </View>
            </View>
          ))}
          {!draft && (services.length >= 2
            ? <Button title="New bundle" onPress={() => setDraft({ name: '', description: '', product_ids: [], price: '', active: true })} />
            : <Text style={{ color: colors.textSecondary }}>You need at least two live products of your own first.</Text>)}
          {draft && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput placeholder="Bundle name" placeholderTextColor={colors.textSecondary} value={draft.name} maxLength={80}
                onChangeText={(t) => setDraft({ ...draft, name: t })} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput placeholder="Short description (optional)" placeholderTextColor={colors.textSecondary} value={draft.description} maxLength={300}
                onChangeText={(t) => setDraft({ ...draft, description: t })} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              {services.map((s) => {
                const on = draft.product_ids.includes(String(s.id));
                return (
                  <TouchableOpacity key={s.id} style={styles.pick} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                    onPress={() => setDraft({ ...draft, product_ids: on ? draft.product_ids.filter((x) => x !== String(s.id)) : [...draft.product_ids, String(s.id)] })}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={Colors.primary} />
                    <Text style={{ flex: 1, color: colors.text, marginLeft: 8 }}>{s.name}</Text>
                    <Text style={{ color: colors.textSecondary }}>{formatCurrency(s.price)}</Text>
                  </TouchableOpacity>
                );
              })}
              <Text style={{ color: colors.textSecondary, marginVertical: 6 }}>Products add up to {formatCurrency(full)}</Text>
              <TextInput placeholder="Bundle price (₦)" placeholderTextColor={colors.textSecondary} keyboardType="numeric" value={draft.price}
                onChangeText={(t) => setDraft({ ...draft, price: t.replace(/[^0-9.]/g, '') })} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              {full > 0 && price > 0 && price <= full && <Text style={{ color: '#15803d', marginBottom: 6 }}>Customers save {formatCurrency(full - price)}</Text>}
              <TouchableOpacity style={styles.pick} onPress={() => setDraft({ ...draft, active: !draft.active })} accessibilityRole="checkbox" accessibilityState={{ checked: draft.active }}>
                <Ionicons name={draft.active ? 'checkbox' : 'square-outline'} size={22} color={Colors.primary} />
                <Text style={{ color: colors.text, marginLeft: 8 }}>Visible to customers</Text>
              </TouchableOpacity>
              <View style={styles.row}>
                <Button title={busy ? 'Saving...' : 'Save bundle'} onPress={save} disabled={busy} />
                <Button title="Cancel" variant="outline" onPress={() => setDraft(null)} />
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: Spacing.lg, paddingBottom: 80 },
  card: { borderWidth: 1, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  cardTitle: { fontSize: FontSizes.md, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, padding: 10, marginBottom: 8 },
  pick: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
