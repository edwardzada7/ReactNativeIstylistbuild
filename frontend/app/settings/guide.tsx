import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';

type Step = { icon: keyof typeof Ionicons.glyphMap; title: string; body: string };

const CLIENT: Step[] = [
  { icon: 'search-outline', title: 'Find a provider', body: 'Use Search or the home screen. Filter by service, area and rating. Open a profile to see photos, reviews, prices and opening days.' },
  { icon: 'calendar-outline', title: 'Book a time', body: 'Pick a service, a date and a time, then choose home service or visiting the provider. Times are Nigeria time.' },
  { icon: 'wallet-outline', title: 'Pay safely', body: 'Pay from your wallet or by card or bank transfer. Your money is held safely and only released to the provider when your session is done.' },
  { icon: 'checkmark-done-outline', title: 'Check in and complete', body: 'When it is time, tap Check in on your booking. The provider then starts the session and marks it complete. Rate your experience afterwards.' },
  { icon: 'swap-horizontal-outline', title: 'Change of plans', body: 'Open the booking to reschedule or cancel. Refunds follow the refund policy. If something went wrong, use Help & Support from the booking.' },
  { icon: 'shield-checkmark-outline', title: 'Stay safe', body: 'Share check-in updates with someone you trust. Use the SOS button if you ever feel unsafe. Report or block anyone who behaves badly.' },
  { icon: 'bag-handle-outline', title: 'Shop and events', body: 'Buy beauty products in Shop and get tickets for events. Your tickets and orders are saved in the app.' },
];

const PROVIDER: Step[] = [
  { icon: 'person-circle-outline', title: 'Set up your profile', body: 'Choose Independent Professional or Business, add a photo, your bio and your area. Follow the "Finish setting up" checklist on your dashboard.' },
  { icon: 'cut-outline', title: 'Add your services', body: 'Pick your categories and add each service with a price and how long it takes. Clients can only book what you list.' },
  { icon: 'time-outline', title: 'Set your opening days', body: 'Choose the days and hours you work, and your travel range if you do home service.' },
  { icon: 'images-outline', title: 'Show your work', body: 'Upload portfolio photos. Profiles with real work photos get more bookings.' },
  { icon: 'list-outline', title: 'Run your day', body: 'Your dashboard shows today\'s queue. Check in opens at the start time. Start the session when the client arrives, then complete it.' },
  { icon: 'cash-outline', title: 'Get paid', body: 'Earnings reach your wallet after a completed session. iStylist takes a 7% commission per booking. Withdrawals to your bank cost ₦100.' },
  { icon: 'megaphone-outline', title: 'Grow', body: 'Promote your profile, a service, a product or a post to reach more clients. Post to the feed and sell products or host events.' },
];

export default function Guide() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const isProvider = (user as any)?.role === 'provider' || (user as any)?.role === 'stylist';
  const [tab, setTab] = useState<'client' | 'provider'>(isProvider ? 'provider' : 'client');
  const steps = tab === 'client' ? CLIENT : PROVIDER;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>How iStylist works</Text>
        <View style={{ width: 24 }} />
      </View>
      <View style={styles.tabs}>
        {(['client', 'provider'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tab, { borderColor: colors.border }, tab === t && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            accessibilityRole="button"
          >
            <Text style={{ color: tab === t ? '#fff' : colors.text, fontWeight: '600' }}>{t === 'client' ? 'For clients' : 'For providers'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {steps.map((s, i) => (
          <View key={s.title} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: colors.primary + '22' }]}>
              <Ionicons name={s.icon} size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{i + 1}. {s.title}</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>{s.body}</Text>
            </View>
          </View>
        ))}
        <TouchableOpacity style={styles.help} onPress={() => router.push('/settings/help')} accessibilityRole="button">
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Still stuck? Contact support</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.md, marginBottom: Spacing.sm },
  tab: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm, borderWidth: 1, borderRadius: BorderRadius.md },
  content: { padding: Spacing.md, paddingBottom: Spacing.xl },
  card: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.md, borderWidth: 1, borderRadius: BorderRadius.md, marginBottom: Spacing.md },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: FontSizes.md, fontWeight: '700', marginBottom: 4 },
  body: { fontSize: FontSizes.sm, lineHeight: 20 },
  help: { alignItems: 'center', padding: Spacing.md },
});
