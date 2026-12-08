import React, { useEffect, useState } from 'react';
import { Text, TextStyle } from 'react-native';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';

/** "@username" under a person's name (renders nothing if they have not claimed one). */
export function UsernameTag({ authId, style }: { authId?: string | null; style?: TextStyle }) {
  const { colors } = useTheme();
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!authId) return undefined;
    let alive = true;
    apiService.get<any>(`/username/of/${authId}`).then((r: any) => { if (alive) setName(r?.username || null); }).catch(() => undefined);
    return () => { alive = false; };
  }, [authId]);
  if (!name) return null;
  return <Text style={[{ color: colors.textSecondary, fontSize: 13, marginBottom: 2 }, style]}>@{name}</Text>;
}
