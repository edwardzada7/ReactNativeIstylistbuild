import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import apiService from '../../services/api';
import { setMyUsername } from '../../hooks/useMyUsername';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

/** Claim or change your @username (3-20 letters, numbers, dots, underscores; one change every 30 days). */
export function UsernameCard() {
  const { colors } = useTheme();
  const [current, setCurrent] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<{ available: boolean; reason?: string | null } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiService.get<any>('/username/me').then((r: any) => {
      setCurrent(r?.username || null);
      setAfter(r?.can_change_after || null);
      setValue(r?.username || '');
    }).catch(() => {});
  }, []);

  const name = value.trim().replace(/^@/, '').toLowerCase();
  useEffect(() => {
    if (!name || name === current) { setStatus(null); return undefined; }
    const t = setTimeout(() => {
      apiService.get<any>(`/username/check?name=${encodeURIComponent(name)}`).then((r: any) => setStatus(r)).catch(() => setStatus(null));
    }, 400);
    return () => clearTimeout(t);
  }, [name, current]);

  const save = async () => {
    setSaving(true);
    try {
      const r: any = await apiService.post('/username/claim', { username: name });
      const saved = r?.username || name;
      setCurrent(saved);
      setValue(saved);
      setStatus(null);
      setMyUsername(saved);              // prompt, dashboard showcase etc. update at once
      // Re-read so the 30-day lock shows straight away and is exact.
      apiService.get<any>('/username/me').then((m: any) => setAfter(m?.can_change_after || null)).catch(() => setAfter(null));
      Alert.alert('Done', `You are now @${r?.username || name}`);
    } catch (e: any) {
      Alert.alert('Could not save', e?.response?.data?.detail || e?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const locked = !!after;
  const disabled = saving || locked || !name || name === current || (!!status && !status.available);
  return (
    <View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: 12 }}>
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: FontSizes.md }}>Your @username</Text>
      <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs, marginBottom: 8 }}>People can find you by it. You can change it once every 30 days.</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={value}
          onChangeText={setValue}
          editable={!locked}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={21}
          placeholder="@yourname"
          placeholderTextColor={colors.textSecondary}
          style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text }}
        />
        <TouchableOpacity onPress={save} disabled={disabled} style={{ backgroundColor: colors.primary, opacity: disabled ? 0.5 : 1, paddingHorizontal: 16, paddingVertical: 11, borderRadius: BorderRadius.md }}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>{current ? 'Change' : 'Claim'}</Text>}
        </TouchableOpacity>
      </View>
      {status ? <Text style={{ marginTop: 4, fontSize: FontSizes.xs, color: status.available ? '#16A34A' : '#DC2626' }}>{status.available ? 'Available' : status.reason}</Text> : null}
      {locked ? <Text style={{ marginTop: 4, fontSize: FontSizes.xs, color: colors.textSecondary }}>You can change it again after {String(after).slice(0, 10)}.</Text> : null}
    </View>
  );
}
