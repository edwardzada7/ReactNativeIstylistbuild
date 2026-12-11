import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiService from '../../services/api';
import { Colors } from '../../constants/theme';

// "Delivery in 2-5 days · Local" for products iStylist ships itself. Nothing for other products.
export function DeliveryEstimate({ productId }: { productId: number | string }) {
  const [info, setInfo] = useState<{ lead_days_min: number; lead_days_max: number; origin: string } | null>(null);
  useEffect(() => {
    let alive = true;
    apiService.get<Record<string, any>>(`/shop/dropship-info?ids=${productId}`).then((r) => { if (alive) setInfo(r?.[String(productId)] || null); }).catch(() => undefined);
    return () => { alive = false; };
  }, [productId]);
  if (!info) return null;
  return (
    <View style={styles.pill}>
      <Ionicons name="car-outline" size={16} color={Colors.primary} />
      <Text style={styles.text}>Delivery in {info.lead_days_min}-{info.lead_days_max} days · {info.origin === 'international' ? 'Ships from abroad' : 'Local'} · Fulfilled by iStylist</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(233,30,99,0.08)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginTop: 6 },
  text: { color: Colors.primary, fontSize: 13, fontWeight: '600', flexShrink: 1 },
});
