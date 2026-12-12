import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safetyService } from '../../src/services/safety.service';
import { useTheme } from '../../src/contexts/ThemeContext';

export default function SafetySettings() {
  const router = useRouter();
  const { colors } = useTheme();
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [em, setEm] = useState('112');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    safetyService.getContact().then((r) => {
      setEm(r?.emergency_number || '112');
      if (r?.contact) setForm({ name: r.contact.name || '', phone: r.contact.phone || '', email: r.contact.email || '' });
    }).catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await safetyService.saveContact(form);
      Alert.alert('Saved', 'Emergency contact saved.');
    } catch (e: any) {
      Alert.alert('Could not save', e?.message || 'Enter a name and phone number.');
    } finally { setSaving(false); }
  };

  const input = [styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.h1, { color: colors.text }]}>Safety</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>How safety works</Text>
          <Text style={{ color: colors.textSecondary }}>On any active booking you'll see a Safety box with an SOS button. It sends your location and booking details to the iStylist safety team and to your emergency contact by email. The other person is not told.</Text>
          <Text style={{ color: colors.textSecondary }}>For home-service visits, providers check in with "I'm safe". If there is no check-in, our safety team calls them. In immediate danger, call {em}.</Text>
        </View>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>Emergency contact</Text>
          <TextInput style={input} placeholder="Name" placeholderTextColor={colors.textSecondary} value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <TextInput style={input} placeholder="Phone number" keyboardType="phone-pad" placeholderTextColor={colors.textSecondary} value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
          <TextInput style={input} placeholder="Email (needed so they are alerted automatically)" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={colors.textSecondary} value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} />
          <TouchableOpacity style={styles.save} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save contact</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  h1: { fontSize: 20, fontWeight: '700' },
  card: { borderRadius: 14, padding: 14, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12 },
  save: { backgroundColor: '#7C3AED', borderRadius: 10, padding: 13, alignItems: 'center' },
});
