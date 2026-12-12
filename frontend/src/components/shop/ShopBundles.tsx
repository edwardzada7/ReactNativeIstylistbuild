import React, { useEffect, useState } from 'react';
import { BundleDetailModal } from './BundleDetailModal';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiService from '../../services/api';
import { useCartStore } from '../../store/cartStore';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency } from '../../utils/currency';

// Buyers: bundles (several products from one seller at one price).
export default function ShopBundles() {
  const { colors } = useTheme();
  const addItem = useCartStore((s) => s.addItem);
  const [list, setList] = useState<any[]>([]);
  const [open, setOpen] = useState<any | null>(null);

  useEffect(() => {
    apiService.get<any>('/shop/bundles').then((r) => setList(Array.isArray(r) ? r : [])).catch(() => setList([]));
  }, []);
  if (list.length === 0) return null;

  const add = (b: any) => {
    addItem({
      productId: -Number(b.id), // unique per bundle; the server uses bundleId
      bundleId: Number(b.id),
      name: b.name,
      price: Number(b.price),
      image: b.products?.[0]?.image || null,
      stylistAuthId: String(b.seller_auth_id),
      bundleItems: (b.products || []).map((p: any) => p.name).join(' + '),
      bundleSaving: Number(b.saving) || 0,
    });
    Alert.alert('Added', 'Bundle added to your cart.');
  };

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.title, { color: colors.text }]}>Bundles</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {list.map((b) => (
          <View key={b.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity onPress={() => setOpen(b)} accessibilityRole="button" accessibilityLabel={`View details of bundle ${b.name}`}>
            <View style={{ flexDirection: 'row', gap: 4, marginBottom: 8 }}>
              {(b.products || []).slice(0, 3).map((p: any) => (
                p.image ? <Image key={p.id} source={{ uri: p.image }} style={styles.thumb} /> : <View key={p.id} style={[styles.thumb, { backgroundColor: colors.background }]} />
              ))}
            </View>
            <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{b.name}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={2}>{(b.products || []).map((p: any) => p.name).join(' + ')}</Text>
            <Text style={{ color: colors.primary, fontWeight: '700', marginTop: 4 }}>
              {formatCurrency(b.price)}{b.saving > 0 ? <Text style={{ color: colors.textMuted, fontWeight: '400', textDecorationLine: 'line-through' }}>  {formatCurrency(b.full_price)}</Text> : null}
            </Text>
            {b.saving > 0 ? <Text style={{ color: '#15803d', fontSize: 12 }}>You save {formatCurrency(b.saving)}</Text> : null}
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700', marginTop: 4 }}>Tap to see everything inside</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={() => add(b)} accessibilityRole="button" accessibilityLabel={`Add bundle ${b.name} to cart`}>
              <Ionicons name="cart-outline" size={16} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '700' }}>Add bundle</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
      <BundleDetailModal bundle={open} onClose={() => setOpen(null)} onAdd={add} />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 52, height: 52, borderRadius: 8 },
  title: { fontSize: 16, fontWeight: '700', paddingHorizontal: 16, marginBottom: 8 },
  card: { width: 230, borderWidth: 1, borderRadius: 14, padding: 12 },
  btn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 10, marginTop: 8 },
});
