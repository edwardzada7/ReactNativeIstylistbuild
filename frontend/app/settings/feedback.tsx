import React, { useState } from 'react';
import { ScreenshotPicker } from '../../src/components/feedback/ScreenshotPicker';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import apiService from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { StarRow } from '../../src/components/feedback/StarRow';

const CATEGORIES: Array<[string, string]> = [['idea', 'Idea'], ['bug', 'Something is broken'], ['payment', 'Payment or wallet'], ['other', 'Other']];

export default function SendFeedback() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [category, setCategory] = useState('idea');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!message.trim() && !rating) { setError('Please write a message or tap a star.'); return; }
    setBusy(true);
    setError('');
    try {
      await apiService.post('/feedback', {
        kind: 'general', category, rating: rating || null, message: message.trim() || null,
        role: user?.role === 'provider' ? 'provider' : 'customer',
        attachment_urls: shots,
      });
      setSent(true);
    } catch (err: any) {
      setError(err?.friendlyMessage || err?.response?.data?.detail || 'Could not send feedback. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Send feedback</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {sent ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.thanks, { color: colors.text }]}>Thank you! We read every message.</Text>
            <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={() => router.back()} accessibilityRole="button">
              <Text style={styles.buttonText}>Done</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Tell us what is working, what is not, and what you would like us to add.</Text>
            <View style={styles.chips}>
              {CATEGORIES.map(([k, label]) => (
                <TouchableOpacity key={k} onPress={() => setCategory(k)} accessibilityRole="button"
                  style={[styles.chip, { borderColor: category === k ? colors.primary : colors.border, backgroundColor: category === k ? colors.primary : 'transparent' }]}>
                  <Text style={{ color: category === k ? '#fff' : colors.text, fontSize: 13 }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ color: colors.text, fontWeight: '600' }}>How is iStylist for you so far? (optional)</Text>
            <StarRow value={rating} onChange={setRating} />
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              placeholder="Your message"
              placeholderTextColor={colors.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={2000}
            />
            <ScreenshotPicker urls={shots} setUrls={setShots} />
            {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
            <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={submit} disabled={busy} accessibilityRole="button">
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send feedback</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  title: { fontSize: 18, fontWeight: '700' },
  content: { padding: 16 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 120, textAlignVertical: 'top' },
  button: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  thanks: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
