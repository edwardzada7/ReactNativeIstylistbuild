import React, { useCallback, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { BorderRadius, Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { customRequestsService } from '../../services/customRequests.service';

// Easy way in. customer: "Request (Custom)" tile for home/profile. provider: "Custom requests" tile with the number of open requests for their services.
export function CustomRequestBanner({ variant }: { variant: 'customer' | 'provider' }) {
  const { colors } = useTheme();
  const router = useRouter();
  const [count, setCount] = useState(0);
  useFocusEffect(useCallback(() => {
    if (variant !== 'provider') return;
    customRequestsService.inbox().then((r) => setCount((r?.requests || []).filter((q) => !q.my_application).length)).catch(() => {});
  }, [variant]));
  const customer = variant === 'customer';
  return (
    <TouchableOpacity
      onPress={() => router.push((customer ? '/custom-request/new' : '/custom-requests') as any)}
      style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: 14, borderRadius: BorderRadius.lg, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 12 }}
      accessibilityRole="button" accessibilityLabel={customer ? 'Request custom service' : 'Open custom requests'}
    >
      <Ionicons name={customer ? 'sparkles' : 'briefcase'} size={26} color="#fff" />
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{customer ? 'Request (Custom)' : `Custom requests${count ? ` · ${count} new` : ''}`}</Text>
        <Text style={{ color: '#fff', opacity: 0.9, fontSize: 12 }}>{customer ? 'Describe what you need, add photos, and providers send you offers.' : 'Customers post jobs for your services. Apply with your price.'}</Text>
      </View>
      {customer ? (
        <TouchableOpacity onPress={() => router.push('/custom-requests' as any)} accessibilityRole="button" accessibilityLabel="My requests" hitSlop={8} style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>My requests</Text>
        </TouchableOpacity>
      ) : <Ionicons name="chevron-forward" size={20} color="#fff" />}
    </TouchableOpacity>
  );
}
