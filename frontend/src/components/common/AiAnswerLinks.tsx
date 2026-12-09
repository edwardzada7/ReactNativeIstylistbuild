import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { aiLinkRoute } from '../../utils/aiLinks';

export type AiLink = { key: string; label: string };

/** Buttons under an AI answer that take the person to the right screen. */
export function AiAnswerLinks({ links, hide }: { links: AiLink[]; hide?: string[] }) {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isProvider = user?.role === 'provider' || (user as any)?.role_raw === 'stylist';
  const shown = links.filter((l) => !(hide || []).includes(l.key));
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      {shown.map((l) => (
        <TouchableOpacity
          key={l.key}
          onPress={() => router.push(aiLinkRoute(l.key, isProvider))}
          accessibilityRole="button"
          accessibilityLabel={l.label}
          style={{ backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{l.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
