import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useMyUsername } from '../../hooks/useMyUsername';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

const KEY = '@istylist_username_prompt_dismissed';

/** Gentle nudge for accounts that have not claimed an @username yet. */
export function UsernamePrompt({ profilePath }: { profilePath: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(true);
  const { username, loaded } = useMyUsername();
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => setDismissed(v === '1')).catch(() => setDismissed(false));
  }, []);
  // Gone the moment a username exists, back if it is ever cleared.
  const show = loaded && !username && !dismissed;
  if (!show) return null;
  const dismiss = () => { setDismissed(true); void AsyncStorage.setItem(KEY, '1').catch(() => undefined); };
  return (
    <View style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.lg, backgroundColor: `${colors.primary}14`, borderWidth: 1, borderColor: `${colors.primary}40` }}>
      <Text style={{ color: colors.text, fontSize: FontSizes.sm, marginBottom: 8 }}>Pick your @username so people can find you.</Text>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <TouchableOpacity onPress={() => router.push(profilePath as any)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Choose</Text></TouchableOpacity>
        <TouchableOpacity onPress={dismiss}><Text style={{ color: colors.textSecondary }}>Not now</Text></TouchableOpacity>
      </View>
    </View>
  );
}
