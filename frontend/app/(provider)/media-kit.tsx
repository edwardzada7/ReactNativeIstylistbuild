import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import apiService from '../../src/services/api';
import { useTheme } from '../../src/contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../src/constants/theme';

const EMPTY = { niche: '', instagram: '', tiktok: '', youtube: '', website: '', fi: '', ft: '', fy: '', portfolio: '', equipment: '', turnaround: '7', maxActive: '5' };

/** A creator edits their media kit. It shows on their public profile. */
export default function MediaKitScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [f, setF] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiService.get<any>('/creator/profile').then((r) => {
      const p = r?.profile;
      if (!p) return;
      setF({
        niche: p.niche || '', instagram: p.instagram || '', tiktok: p.tiktok || '', youtube: p.youtube || '', website: p.website || '',
        fi: p.followers_instagram != null ? String(p.followers_instagram) : '', ft: p.followers_tiktok != null ? String(p.followers_tiktok) : '', fy: p.followers_youtube != null ? String(p.followers_youtube) : '',
        portfolio: (p.portfolio_links || []).join('\n'), equipment: p.equipment || '',
        turnaround: String(p.turnaround_days ?? 7), maxActive: String(p.max_active_projects ?? 5),
      });
    }).catch(() => undefined);
  }, []);

  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, parseInt(v, 10) || 0));
  const save = async () => {
    setSaving(true);
    try {
      await apiService.put('/creator/profile', {
        niche: f.niche || null, instagram: f.instagram || null, tiktok: f.tiktok || null, youtube: f.youtube || null, website: f.website || null,
        followers_instagram: num(f.fi), followers_tiktok: num(f.ft), followers_youtube: num(f.fy),
        portfolio_links: f.portfolio.split(/\s+/).map((x) => x.trim()).filter(Boolean), equipment: f.equipment || null,
        turnaround_days: Math.min(90, Math.max(1, parseInt(f.turnaround, 10) || 7)),
        max_active_projects: Math.min(50, Math.max(1, parseInt(f.maxActive, 10) || 5)),
      });
      Alert.alert('Saved', 'Your media kit is updated.');
    } catch (e: any) {
      const d = e?.response?.data?.detail;
      Alert.alert('Could not save', typeof d === 'string' ? d : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, key: keyof typeof EMPTY, placeholder: string, opts: { numeric?: boolean; multiline?: boolean } = {}) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.text, fontWeight: '600', marginBottom: 4 }}>{label}</Text>
      <TextInput value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} placeholder={placeholder} placeholderTextColor={colors.textMuted}
        keyboardType={opts.numeric ? 'number-pad' : 'default'} autoCapitalize="none" multiline={opts.multiline}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface, minHeight: opts.multiline ? 90 : undefined, textAlignVertical: opts.multiline ? 'top' : 'center' }]} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={{ color: colors.text, fontSize: FontSizes.xl, fontWeight: '700' }}>My media kit</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: Spacing.lg }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>This shows on your public profile so clients can judge your work before booking.</Text>
        {field('Niche', 'niche', 'e.g. Beauty and lifestyle videos')}
        {field('Instagram link', 'instagram', 'https://instagram.com/yourname')}
        {field('Instagram followers', 'fi', '0', { numeric: true })}
        {field('TikTok link', 'tiktok', 'https://tiktok.com/@yourname')}
        {field('TikTok followers', 'ft', '0', { numeric: true })}
        {field('YouTube link', 'youtube', 'https://youtube.com/@yourname')}
        {field('YouTube subscribers', 'fy', '0', { numeric: true })}
        {field('Website', 'website', 'https://')}
        {field('Portfolio links (one per line)', 'portfolio', 'Links to your best work', { multiline: true })}
        {field('Equipment', 'equipment', 'e.g. Sony A7 IV, DJI gimbal')}
        <Text style={{ color: colors.text, fontWeight: '700', marginTop: 8 }}>Your workload</Text>
        {field('Turnaround time for packages (days)', 'turnaround', '7', { numeric: true })}
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>Videos, photos and editing do not block your calendar. Clients must choose a date at least this many days away.</Text>
        {field('Most projects open at once', 'maxActive', '5', { numeric: true })}
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 12 }}>When you reach this number, new package bookings pause until you finish one. Event coverage is not affected.</Text>
        <TouchableOpacity onPress={() => void save()} disabled={saving} style={[styles.btn, { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }]}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save media kit</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center', marginBottom: 40 },
});
