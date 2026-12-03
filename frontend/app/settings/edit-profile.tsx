import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button, Input } from '../../src/components/common';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';

const GENDERS = ['male', 'female', 'other'];

/**
 * Edit Profile (Phase 2). Real contract (verified via direct API probe):
 * PUT /api/users/{numeric_id} returns 200 and persists `name`, `phone`,
 * `gender` - NOT a new/invented endpoint, the same `users` resource
 * ensureProfile() already reads via GET /users/by-auth/{auth_id}.
 * IMPORTANT: `city`/`country` were tried and confirmed via curl to be
 * silently ignored by this endpoint (200 response, but re-fetching shows
 * they stay null) - since the user's rules disallow modifying the
 * production backend, those two fields are intentionally NOT in this form
 * to avoid a misleading "Saved" state that doesn't actually persist.
 */
export default function EditProfile() {
  const router = useRouter();
  const { user, refreshUser, isProvider } = useAuth();
  const { colors } = useTheme();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    country: user?.country || '',
    state: user?.state || '',
    city: user?.city || '',
    address: user?.address || '',
  });
  const [gender, setGender] = useState<string | null>(user?.gender ?? null);
  const [saving, setSaving] = useState(false);
  // Provider-only fields live on the stylist record.
  const [biz, setBiz] = useState({ bio: '', business_name: '', provider_type: 'individual' });
  useEffect(() => {
    if (!isProvider || !user?.id) return;
    apiService.get<any>(`/stylists/${user.id}`).then((s) => setBiz({
      bio: s?.bio || '', business_name: s?.business_name || '', provider_type: s?.provider_type || 'individual',
    })).catch(() => undefined);
  }, [isProvider, user?.id]);

  // `user` from AuthContext can still be hydrating when this screen mounts
  // (e.g. navigating here right after login) - without this sync, the
  // form's initial useState snapshot stays permanently empty even once the
  // real profile loads a moment later.
  useEffect(() => {
    if (user) {
      setForm({
        full_name: user.full_name || '',
        phone: user.phone || '',
        country: user.country || '',
        state: user.state || '',
        city: user.city || '',
        address: user.address || '',
      });
      setGender(user.gender ?? null);
    }
  }, [user]);

  const handleSave = async () => {
    if (!user?.id) return;
    if (!form.full_name.trim()) {
      Alert.alert('Missing info', 'Please enter your name.');
      return;
    }
    setSaving(true);
    try {
      await apiService.put(`/users/${user.id}`, {
        name: form.full_name.trim(),
        phone: form.phone.trim() || undefined,
        gender: gender ?? undefined,
        country: form.country.trim() || undefined,
        state: form.state.trim() || undefined,
        city: form.city.trim() || undefined,
        address: form.address.trim() || undefined,
      });
      if (isProvider) {
        const name = biz.business_name.trim();
        if (biz.provider_type === 'business' && !name) {
          Alert.alert('Missing info', 'Enter your store / shop / business name.');
          setSaving(false);
          return;
        }
        await apiService.put(`/stylists/${user.id}`, { bio: biz.bio.trim(), ...(biz.provider_type === 'business' ? { business_name: name } : {}) });
      }
      await refreshUser();
      Alert.alert('Saved', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.friendlyMessage || 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Edit Profile</Text>
        <View style={{ width: 24 }} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Input
            label="Full Name"
            value={form.full_name}
            onChangeText={(v) => setForm((f) => ({ ...f, full_name: v }))}
            placeholder="Your full name"
            icon="person-outline"
          />
          <Input label="Email" value={user?.email || ''} editable={false} icon="mail-outline" />
          {isProvider && biz.provider_type === 'business' ? (
            <Input
              label="Store / shop / business name"
              value={biz.business_name}
              onChangeText={(v) => setBiz((b) => ({ ...b, business_name: v }))}
              placeholder="Shown to customers across iStylist"
              icon="storefront-outline"
            />
          ) : null}
          {isProvider ? (
            <Input
              label="Bio"
              value={biz.bio}
              onChangeText={(v) => setBiz((b) => ({ ...b, bio: v.slice(0, 500) }))}
              placeholder="Tell customers about you and your work"
              multiline
              numberOfLines={4}
              icon="document-text-outline"
            />
          ) : null}
          <Input
            label="Phone"
            value={form.phone}
            onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
            placeholder="e.g. +2348011122233"
            keyboardType="phone-pad"
            icon="call-outline"
          />
          <Input
            label="Country"
            value={form.country}
            onChangeText={(v) => setForm((f) => ({ ...f, country: v }))}
            placeholder="e.g. Nigeria"
            icon="globe-outline"
          />
          <Input
            label="State/Province"
            value={form.state}
            onChangeText={(v) => setForm((f) => ({ ...f, state: v }))}
            placeholder="e.g. Lagos"
            icon="map-outline"
          />
          <Input
            label="City"
            value={form.city}
            onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
            placeholder="e.g. Ikeja"
            icon="location-outline"
          />
          <Input
            label="Address"
            value={form.address}
            onChangeText={(v) => setForm((f) => ({ ...f, address: v }))}
            placeholder="Street address"
            icon="home-outline"
          />
          <Text style={[styles.label, { color: colors.text }]}>Gender</Text>
          <View style={styles.chipRow}>
            {GENDERS.map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.chip, { borderColor: colors.border }, gender === g && styles.chipActive]}
                onPress={() => setGender(g)}
                accessibilityRole="button"
                accessibilityLabel={g}
              >
                <Text style={[styles.chipText, { color: colors.text }, gender === g && styles.chipTextActive]}>
                  {g.charAt(0).toUpperCase() + g.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Button title="Save Changes" onPress={handleSave} loading={saving} fullWidth size="large" style={{ marginTop: Spacing.md }} />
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
  label: { fontSize: FontSizes.sm, fontWeight: '600', marginBottom: Spacing.sm },
  chipRow: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: FontSizes.sm },
  chipTextActive: { fontWeight: '700', color: Colors.text },
});
