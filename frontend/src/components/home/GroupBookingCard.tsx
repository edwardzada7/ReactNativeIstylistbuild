import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

/** Big, visible entry to group booking (bridal party, family, friends) on the customer home. */
export function GroupBookingCard() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <LinearGradient colors={[colors.secondary, colors.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.top}>
        <View style={styles.iconWrap}><Ionicons name="people" size={28} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Group booking</Text>
          <Text style={styles.sub}>Bridal party, family or friends? Invite everyone and book beauty together.</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.surfaceLight }]}
          onPress={() => router.push('/party/new' as any)}
          accessibilityRole="button"
          accessibilityLabel="Start a group booking"
        >
          <Text style={[styles.primaryText, { color: colors.primary }]}>Start a group booking</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/party' as any)} accessibilityRole="button" accessibilityLabel="My group bookings">
          <Text style={styles.link}>My groups</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, padding: Spacing.lg, borderRadius: BorderRadius.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  iconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: FontSizes.xl, fontWeight: '800' },
  sub: { color: 'rgba(255,255,255,0.92)', fontSize: FontSizes.sm, marginTop: 2, lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.md },
  primaryBtn: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 24 },
  primaryText: { fontWeight: '800', fontSize: FontSizes.sm },
  link: { color: '#fff', fontWeight: '700', textDecorationLine: 'underline' },
});
