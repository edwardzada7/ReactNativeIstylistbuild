import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import apiService from '../../services/api';

export const EVENT_TYPES = ['Wedding', 'Birthday', 'Corporate event', 'Baby shower', 'Burial / memorial', 'Graduation', 'Anniversary', 'Launch / pop-up', 'Other'];

// Customer: ask an event planner for a quote. The planner replies with a price you can accept. Nothing is charged yet.
export function RequestQuoteButton({ providerUserId, providerName }: { providerUserId: number; providerName?: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [eventType, setEventType] = useState('Wedding');
  const [date, setDate] = useState('');
  const [venue, setVenue] = useState('');
  const [guests, setGuests] = useState('');
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');

  const submit = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return Alert.alert('Event date', 'Enter the date as YYYY-MM-DD, for example 2027-03-20.');
    setBusy(true);
    try {
      await apiService.post('/event-quotes', {
        provider_user_id: providerUserId,
        event_type: eventType,
        event_date: date.trim(),
        venue: venue.trim() || null,
        guests: guests ? Number(guests) : null,
        budget: budget ? Number(budget) : null,
        notes: notes.trim() || null,
      });
      setOpen(false);
      Alert.alert('Request sent', 'The planner will reply with a quote. You will be notified.', [
        { text: 'View my requests', onPress: () => router.push('/events/requests' as any) },
        { text: 'OK' },
      ]);
    } catch (e: any) {
      Alert.alert('Could not send', e?.friendlyMessage || e?.response?.data?.detail || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const input = [styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }];
  return (
    <>
      <TouchableOpacity style={[styles.cta, { backgroundColor: colors.primary }]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Request an event quote">
        <Ionicons name="balloon-outline" size={18} color="#fff" />
        <Text style={styles.ctaText}>Request an event quote</Text>
      </TouchableOpacity>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 48 }}>
          <View style={styles.head}>
            <Text style={{ flex: 1, fontSize: 18, fontWeight: '700', color: colors.text }}>Request a quote{providerName ? ` from ${providerName}` : ''}</Text>
            <TouchableOpacity onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={26} color={colors.text} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: Spacing.md, gap: 10 }} keyboardShouldPersistTaps="handled">
            <Text style={{ color: colors.textSecondary }}>Tell the planner about your event. They reply with a price you can accept or decline. Nothing is charged yet.</Text>
            <Text style={[styles.label, { color: colors.text }]}>Type of event</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {EVENT_TYPES.map((t) => (
                <TouchableOpacity key={t} onPress={() => setEventType(t)} style={[styles.chip, { borderColor: colors.border, backgroundColor: eventType === t ? colors.primary : colors.surface }]}>
                  <Text style={{ color: eventType === t ? '#fff' : colors.text }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.label, { color: colors.text }]}>Event date (YYYY-MM-DD)</Text>
            <TextInput style={input} value={date} onChangeText={setDate} placeholder="2027-03-20" placeholderTextColor={colors.textSecondary} keyboardType="numbers-and-punctuation" maxLength={10} />
            <Text style={[styles.label, { color: colors.text }]}>Venue or area</Text>
            <TextInput style={input} value={venue} onChangeText={setVenue} placeholder="e.g. Lekki, Lagos" placeholderTextColor={colors.textSecondary} maxLength={200} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.text }]}>Guests</Text>
                <TextInput style={input} value={guests} onChangeText={(t) => setGuests(t.replace(/[^0-9]/g, ''))} placeholder="150" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.text }]}>Budget (₦)</Text>
                <TextInput style={input} value={budget} onChangeText={(t) => setBudget(t.replace(/[^0-9]/g, ''))} placeholder="optional" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" />
              </View>
            </View>
            <Text style={[styles.label, { color: colors.text }]}>Details</Text>
            <TextInput style={[...input, { minHeight: 90, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline maxLength={1500} placeholder="Theme, services you need, anything the planner should know" placeholderTextColor={colors.textSecondary} />
            <TouchableOpacity style={[styles.cta, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]} onPress={submit} disabled={busy} accessibilityRole="button">
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>Send request</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  cta: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: BorderRadius.md, marginVertical: 10 },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingBottom: 8 },
  label: { fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, padding: 12, fontSize: 15 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
});
