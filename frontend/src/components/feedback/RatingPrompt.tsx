import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { StarRow } from './StarRow';

// "How was it?" card, shown once per finished booking or delivered shop order. Hides itself after an answer.
export function RatingPrompt({ refType, refId, kind, role = 'customer', title = 'How was your experience with iStylist?' }: {
  refType: 'booking' | 'shop_order'; refId: string | number; kind: 'booking' | 'order'; role?: 'customer' | 'provider'; title?: string;
}) {
  const { colors } = useTheme();
  const [state, setState] = useState<'loading' | 'ask' | 'done' | 'hidden'>('loading');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    apiService.get<any>(`/feedback/given?ref_type=${refType}&ref_id=${encodeURIComponent(String(refId))}`)
      .then((r) => { if (alive) setState(r?.given ? 'hidden' : 'ask'); })
      .catch(() => { if (alive) setState('hidden'); });
    return () => { alive = false; };
  }, [refType, refId]);

  if (state === 'loading' || state === 'hidden') return null;
  if (state === 'done') {
    return <Text style={[styles.thanks, { color: colors.success || '#15803D' }]}>Thank you for your feedback.</Text>;
  }

  const submit = async () => {
    if (!rating) { setError('Tap a star first.'); return; }
    setBusy(true);
    setError('');
    try {
      await apiService.post('/feedback', { kind, rating, message: message.trim() || null, ref_type: refType, ref_id: String(refId), role });
      setState('done');
    } catch (err: any) {
      setError(err?.friendlyMessage || err?.response?.data?.detail || 'Could not send feedback. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <StarRow value={rating} onChange={setRating} />
      {rating > 0 ? (
        <>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
            placeholder={rating <= 3 ? 'What could we do better?' : 'Anything you would like to tell us? (optional)'}
            placeholderTextColor={colors.textMuted}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={submit} disabled={busy} accessibilityRole="button">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send</Text>}
          </TouchableOpacity>
        </>
      ) : null}
      {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 14, marginVertical: 10, gap: 10 },
  title: { fontSize: 15, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 60, textAlignVertical: 'top' },
  button: { borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  error: { fontSize: 12 },
  thanks: { fontSize: 14, fontWeight: '600', marginVertical: 10 },
});
