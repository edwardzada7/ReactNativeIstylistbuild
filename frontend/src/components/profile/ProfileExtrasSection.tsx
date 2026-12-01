import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Linking, Image as RNImage } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { Spacing, FontSizes, BorderRadius } from '../../constants/theme';
import { profileExtrasService, ProfileExtras } from '../../services/profileExtras.service';

const to12h = (hhmm?: string | null) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${suffix}`;
};

/** Public provider profile extras: work-photo portfolio, opening times, and a directions card. */
export function ProfileExtrasSection({ providerAuthId }: { providerAuthId?: string | null }) {
  const { colors } = useTheme();
  const [data, setData] = useState<ProfileExtras | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  useEffect(() => {
    if (!providerAuthId) return;
    profileExtrasService.forProvider(providerAuthId).then(setData).catch(() => setData(null));
  }, [providerAuthId]);

  if (!data) return null;
  const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayIdx = new Date().getDay();
  const dayIdx = (h: any) => (typeof h.day === 'number' ? h.day : Number(h.day));
  const anyHours = data.hours.some((h) => h.open);
  const loc = data.location;
  const directions = () => {
    const q = loc?.address ? encodeURIComponent(loc.address) : `${loc?.latitude},${loc?.longitude}`;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${q}`).catch(() => undefined);
  };

  return (
    <View>
      {data.work_photos.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.title, { color: colors.text }]}>Portfolio</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {data.work_photos.map((p) => (
              <TouchableOpacity key={p.id} onPress={() => setZoom(p.url)} accessibilityRole="imagebutton" accessibilityLabel={p.caption || 'Work photo'}>
                <Image source={{ uri: p.url }} style={styles.photo} contentFit="cover" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {anyHours && (
        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={[styles.title, { color: colors.text, flex: 1 }]}>Opening times</Text>
            {data.open_now !== null && (
              <Text style={{ color: data.open_now ? '#16a34a' : colors.textSecondary, fontWeight: '700', fontSize: FontSizes.sm }}>{data.open_now ? 'Open now' : 'Closed now'}</Text>
            )}
          </View>
          {data.hours.map((h) => {
            const today = dayIdx(h) === todayIdx;
            return (
              <View key={String(h.day)} style={styles.row}>
                <View style={[styles.dot, { backgroundColor: h.open ? '#16a34a' : colors.border }]} />
                <Text style={{ flex: 1, color: colors.text, fontWeight: today ? '700' : '400' }}>{SHORT[dayIdx(h)] ?? String(h.name || h.day).slice(0, 3)}</Text>
                <Text style={{ color: h.open ? colors.text : colors.textSecondary, fontWeight: today ? '700' : '400' }}>{h.open ? `${to12h(h.start)} - ${to12h(h.end)}` : 'Closed'}</Text>
              </View>
            );
          })}
        </View>
      )}

      {loc && (
        <View style={styles.section}>
          <Text style={[styles.title, { color: colors.text }]}>Location</Text>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Ionicons name="location-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginLeft: Spacing.sm }}>
              {loc.name ? <Text style={{ color: colors.text, fontWeight: '600' }}>{loc.name}</Text> : null}
              <Text style={{ color: colors.textSecondary }}>{loc.address || `${Number(loc.latitude).toFixed(4)}, ${Number(loc.longitude).toFixed(4)}`}</Text>
            </View>
            <TouchableOpacity onPress={directions} style={[styles.btn, { backgroundColor: colors.primary }]} accessibilityRole="button" accessibilityLabel="Get directions">
              <Text style={styles.btnText}>Get directions</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <TouchableOpacity activeOpacity={1} style={styles.modal} onPress={() => setZoom(null)}>
          {zoom ? <RNImage source={{ uri: zoom }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.lg },
  title: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  photo: { width: 140, height: 140, borderRadius: BorderRadius.md, marginRight: Spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: BorderRadius.md },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.md, marginLeft: Spacing.sm },
  btnText: { color: '#fff', fontWeight: '700', fontSize: FontSizes.sm },
  modal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
});
