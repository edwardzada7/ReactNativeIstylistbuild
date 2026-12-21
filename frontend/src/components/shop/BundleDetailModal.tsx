import React, { useState } from 'react';
import { Image, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { BundleItems } from './BundleItems';

// Full details of a shop bundle: photos, description, every product with its price, and what the buyer saves.
export function BundleDetailModal({ bundle, onClose, onAdd }: { bundle: any | null; onClose: () => void; onAdd: (b: any) => void }) {
  const { colors } = useTheme();
  const [photo, setPhoto] = useState<string | null>(null);
  if (!bundle) return null;
  const photos: string[] = Array.from(new Set((bundle.products || []).flatMap((p: any) => (p.images && p.images.length ? p.images : p.image ? [p.image] : [])))) as string[];
  const main = photo && photos.includes(photo) ? photo : photos[0];
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{bundle.name}</Text>
          <View style={{ width: 26 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {main ? <Image source={{ uri: main }} style={styles.hero} resizeMode="cover" /> : null}
          {photos.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }} contentContainerStyle={{ gap: 8 }}>
              {photos.map((u) => (
                <TouchableOpacity key={u} onPress={() => setPhoto(u)} accessibilityRole="button" accessibilityLabel="Show photo">
                  <Image source={{ uri: u }} style={[styles.thumb, { borderColor: u === main ? colors.primary : 'transparent' }]} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
          <Text style={[styles.name, { color: colors.text }]}>{bundle.name}</Text>
          {bundle.description ? <Text style={{ color: colors.textSecondary, marginTop: 4 }}>{bundle.description}</Text> : null}
          <Text style={{ color: colors.textSecondary, marginTop: 8 }}>{(bundle.products || []).length} products in this bundle</Text>
          <BundleItems products={bundle.products} price={Number(bundle.price)} fullPrice={Number(bundle.full_price)} saving={Number(bundle.saving)} />
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.primary, fontSize: 20, fontWeight: '800' }}>{formatCurrency(Number(bundle.price))}</Text>
            {Number(bundle.saving) > 0 ? <Text style={{ color: '#15803d', fontSize: 12, fontWeight: '700' }}>You save {formatCurrency(Number(bundle.saving))}</Text> : null}
          </View>
          <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={() => { onAdd(bundle); onClose(); }} accessibilityRole="button" accessibilityLabel="Add bundle to cart">
            <Ionicons name="cart-outline" size={18} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700' }}>Add bundle</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, gap: 12 },
  title: { flex: 1, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  hero: { width: '100%', height: 260, borderRadius: 14 },
  thumb: { width: 60, height: 60, borderRadius: 8, borderWidth: 2 },
  name: { fontSize: 20, fontWeight: '800', marginTop: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: StyleSheet.hairlineWidth },
  btn: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
});
