import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { HELP_TOPICS } from '../../src/content/helpTopics';
import { Button } from '../../src/components/common';

export default function HowItWorks() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const [open, setOpen] = useState<string | null>(typeof topic === 'string' ? topic : null);
  const role = user?.role === 'provider' || (user as any)?.role_raw === 'stylist' ? 'provider' : 'customer';
  const topics = HELP_TOPICS.filter((t) => t.audience === 'both' || t.audience === role);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>How it works</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {topics.map((t) => {
          const isOpen = open === t.id;
          return (
            <View key={t.id} style={[styles.card, { backgroundColor: colors.surface }]}>
              <TouchableOpacity style={styles.q} onPress={() => setOpen(isOpen ? null : t.id)} accessibilityRole="button">
                <Text style={[styles.qText, { color: colors.text }]}>{t.title}</Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
              </TouchableOpacity>
              {isOpen ? (
                <View style={{ gap: 8, marginTop: 8 }}>
                  {t.steps.map((s, i) => (
                    <View key={i} style={styles.step}>
                      <Text style={{ color: Colors.primary, fontWeight: '700', width: 22 }}>{i + 1}.</Text>
                      <Text style={{ color: colors.textSecondary, flex: 1, lineHeight: 21 }}>{s}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
        <Text style={{ color: colors.textSecondary, marginTop: 12 }}>Still stuck? Contact support and we will help.</Text>
        <Button title="Contact support" variant="outline" onPress={() => router.push('/settings/help' as any)} fullWidth />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  body: { padding: Spacing.lg, gap: 10, paddingBottom: 40 },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md },
  q: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  qText: { flex: 1, fontSize: FontSizes.md, fontWeight: '600' },
  step: { flexDirection: 'row' },
});
