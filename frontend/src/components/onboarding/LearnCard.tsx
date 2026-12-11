import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { requestTour } from './tourBus';

// Always-visible shortcut to the guided tour and the "How to use iStylist" guide.
export function LearnCard({ role }: { role: 'customer' | 'provider' }) {
  const { colors } = useTheme();
  const router = useRouter();
  // The tour always plays on the home screen, where every highlighted button is on screen.
  const startTour = () => {
    requestTour(role);
    router.replace((role === 'provider' ? '/(provider)/dashboard' : '/(tabs)') as any);
  };
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: Colors.primary }]}>
      <Text style={[styles.title, { color: colors.text }]}>New to iStylist?</Text>
      <Text style={{ color: colors.textSecondary, marginBottom: Spacing.sm }}>
        {role === 'provider' ? 'Learn how to set up, get bookings and get paid.' : 'Learn how to find, book and pay with confidence.'}
      </Text>
      <View style={styles.row}>
        <TouchableOpacity style={[styles.btn, { backgroundColor: Colors.primary }]} onPress={startTour} accessibilityRole="button" accessibilityLabel="Start the app tour">
          <Ionicons name="play-circle" size={20} color="#fff" />
          <Text style={styles.btnText}>App tour</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.primary }]} onPress={() => router.push('/settings/how-it-works' as any)} accessibilityRole="button" accessibilityLabel="How to use iStylist">
          <Ionicons name="book-outline" size={20} color={Colors.primary} />
          <Text style={[styles.btnText, { color: Colors.primary }]}>How to use iStylist</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: BorderRadius.lg, padding: Spacing.md, marginHorizontal: Spacing.md, marginVertical: Spacing.sm },
  title: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: 2 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: BorderRadius.md },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
