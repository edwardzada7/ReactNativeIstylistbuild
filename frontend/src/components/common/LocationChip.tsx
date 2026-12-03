import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { fetchAreas, cleanAddress, ServiceArea } from '../../services/location.service';

let areaCache: ServiceArea[] | null = null;

/** Shows the user's current area; tapping opens their profile with the area picker ready. */
export function LocationChip({ target, wide }: { target: '/(tabs)/profile' | '/(provider)/profile'; wide?: boolean }) {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [areas, setAreas] = useState<ServiceArea[]>(areaCache || []);
  const areaId = (user as any)?.area_id ?? null;

  useEffect(() => {
    if (areaCache) return;
    fetchAreas()
      .then((list) => {
        areaCache = list;
        setAreas(list);
      })
      .catch(() => {});
  }, []);

  const area = areaId ? areas.find((a) => String(a.id) === String(areaId)) : null;
  // Show the picked area; if they only saved a GPS address, show that; otherwise ask them to set one.
  const address = cleanAddress((user as any)?.location_address);
  const shortAddress = address ? address.split(',').slice(0, 2).join(',').trim() : '';
  // The latest choice wins: picking an area and using the location picker both save the address, so show it first.
  const label = shortAddress || (area ? `${area.name}, ${area.city}` : areaId ? 'Your location' : 'Set your location');
  const unset = !areaId && !shortAddress;

  return (
    <TouchableOpacity
      onPress={() => router.push({ pathname: target, params: { pickArea: '1' } })}
      accessibilityRole="button"
      accessibilityLabel="Change your location"
      style={[styles.chip, unset ? styles.unset : styles.set, !unset && { borderColor: `${colors.primary}40`, backgroundColor: `${colors.primary}10` }, wide && styles.wide]}
    >
      <Ionicons name="location" size={14} color={unset ? Colors.warning : colors.primary} />
      <Text numberOfLines={1} style={[styles.text, { color: unset ? Colors.warning : colors.primary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: 999, borderWidth: 1, marginTop: 4, maxWidth: 240 },
  wide: { alignSelf: 'stretch', maxWidth: undefined, paddingVertical: 8, marginTop: 0 },
  set: { borderColor: `${Colors.primary}40`, backgroundColor: `${Colors.primary}10` },
  unset: { borderColor: `${Colors.warning}60`, backgroundColor: `${Colors.warning}15` },
  text: { fontSize: FontSizes.xs ?? 12, fontWeight: '600', flexShrink: 1 },
});
