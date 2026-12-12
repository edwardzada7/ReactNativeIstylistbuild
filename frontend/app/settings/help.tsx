import React, { useRef, useState } from 'react';
import { ScreenshotPicker } from '../../src/components/feedback/ScreenshotPicker';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button, Input } from '../../src/components/common';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { supportService } from '../../src/services/support.service';
import { SupportAssistant } from '../../src/components/common/SupportAssistant';

// Real production category enum (verified via direct API probe against
// POST /support/tickets - previously used ['general','payment','booking',
// 'technical','account'] which does NOT match the backend's actual enum
// and always failed with a 400 validation error).
const CATEGORIES = ['account', 'booking', 'payment', 'technical_issue', 'provider', 'abuse_report', 'other'];

const CATEGORY_LABELS: Record<string, string> = {
  account: 'Account',
  booking: 'Booking',
  payment: 'Payment',
  technical_issue: 'Technical',
  provider: 'Provider',
  abuse_report: 'Report Abuse',
  other: 'Other',
};

/**
 * Help & Support (Phase 2). Real contract (verified via direct API probe):
 * POST /api/support/tickets requires { name, email, category, subject,
 * message } and returns 200/201 - a genuine contact-form endpoint on the
 * production API, not invented here.
 */
export default function Help() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ category?: string; subject?: string }>();
  const [category, setCategory] = useState(CATEGORIES.includes(String(params.category)) ? String(params.category) : CATEGORIES[0]);
  const [subject, setSubject] = useState(typeof params.subject === 'string' ? params.subject : '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) {
      Alert.alert('Missing info', 'Please fill in the subject and message.');
      return;
    }
    setSending(true);
    try {
      await supportService.createTicket({
        name: user?.full_name || 'App User',
        email: user?.email || '',
        category,
        subject: subject.trim(),
        message: message.trim(),
        attachment_urls: shots,
      });
      Alert.alert('Sent', "We've received your message and will get back to you soon.", [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.friendlyMessage || 'Could not send your message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Help & Support</Text>
        <View style={{ width: 24 }} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <SupportAssistant onTicket={() => scrollRef.current?.scrollToEnd({ animated: true })} />
          <Text style={[styles.hint, { color: colors.textSecondary }]}>Tell us what&apos;s going on and our team will follow up by email.</Text>

          <Text style={[styles.label, { color: colors.text }]}>Category</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.categoryChip, { borderColor: colors.border }, category === c && styles.categoryChipActive]}
                onPress={() => setCategory(c)}
                accessibilityRole="button"
                accessibilityLabel={c}
              >
                <Text style={[styles.categoryChipText, { color: colors.text }, category === c && styles.categoryChipTextActive]}>
                  {CATEGORY_LABELS[c]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Input label="Subject" value={subject} onChangeText={setSubject} placeholder="Brief summary of your issue" />
          <Input
            label="Message"
            value={message}
            onChangeText={setMessage}
            placeholder="Describe your issue in detail..."
            multiline
            numberOfLines={5}
            style={{ minHeight: 120, textAlignVertical: 'top' }}
          />
          <ScreenshotPicker urls={shots} setUrls={setShots} />
          <View style={{ height: 12 }} />
          <Button title="Send Message" onPress={handleSubmit} loading={sending} fullWidth size="large" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  hint: { fontSize: FontSizes.sm, marginBottom: Spacing.lg },
  label: { fontSize: FontSizes.sm, fontWeight: '600', marginBottom: Spacing.sm },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
  categoryChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  categoryChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  categoryChipText: { fontSize: FontSizes.sm },
  categoryChipTextActive: { fontWeight: '700', color: Colors.text },
});
