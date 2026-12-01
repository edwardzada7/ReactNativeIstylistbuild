import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { Spacing, FontSizes, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { profileExtrasService, WorkPhoto } from '../../src/services/profileExtras.service';

/** Provider: manage portfolio work photos (separate from the feed) and whether the map is shown. */
export default function PublicProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const authId = user?.auth_id || '';
  const [photos, setPhotos] = useState<WorkPhoto[]>([]);
  const [max, setMax] = useState(8);
  const [showLoc, setShowLoc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!authId) return;
    try {
      const [ex, prefs] = await Promise.all([profileExtrasService.forProvider(authId), profileExtrasService.getPrefs()]);
      setPhotos(ex.work_photos);
      setMax(ex.max_photos || 8);
      // Unset means default: on for businesses. The public extras endpoint tells us if a location is currently shown.
      setShowLoc(prefs.show_location ?? !!ex.location);
    } catch {
      /* keep defaults */
    } finally {
      setLoading(false);
    }
  }, [authId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    const room = max - photos.length;
    if (room <= 0) return Alert.alert('Portfolio full', `You can show up to ${max} photos. Remove one to add another.`);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') return Alert.alert('Permission needed', 'Please allow photo library access.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: true, selectionLimit: room });
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    let failed = 0;
    for (const a of res.assets.slice(0, room)) {
      try {
        const url = await profileExtrasService.uploadPhoto(a.uri, authId);
        const row = await profileExtrasService.addPhoto(url);
        setPhotos((p) => [...p, row]);
      } catch { failed += 1; }
    }
    setBusy(false);
    if (failed) Alert.alert('Some photos did not upload', `${failed} could not be added. Please try again.`);
  };

  const remove = (p: WorkPhoto) => {
    Alert.alert('Remove photo', 'Remove this photo from your portfolio?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await profileExtrasService.deletePhoto(p.id); setPhotos((x) => x.filter((y) => y.id !== p.id)); } catch { Alert.alert('Could not remove photo'); }
      } },
    ]);
  };

  const toggleLoc = async (v: boolean) => {
    setShowLoc(v);
    try { await profileExtrasService.setPrefs({ show_location: v }); } catch { setShowLoc(!v); Alert.alert('Could not save'); }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="chevron-back" size={26} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Portfolio & location</Text>
      </View>
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : (
        <ScrollView contentContainerStyle={{ padding: Spacing.lg }}>
          <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>Show off your best work. These photos appear on your public profile, separate from your feed. {photos.length}/{max} used.</Text>
          <View style={styles.grid}>
            {photos.map((p) => (
              <View key={p.id} style={styles.tile}>
                <Image source={{ uri: p.url }} style={styles.img} contentFit="cover" />
                <TouchableOpacity onPress={() => remove(p)} style={styles.del} accessibilityLabel="Remove photo"><Ionicons name="close" size={16} color="#fff" /></TouchableOpacity>
              </View>
            ))}
            {photos.length < max && (
              <TouchableOpacity onPress={add} disabled={busy} style={[styles.tile, styles.add, { borderColor: colors.border }]} accessibilityLabel="Add photos">
                {busy ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="add" size={30} color={colors.primary} />}
              </TouchableOpacity>
            )}
          </View>

          <View style={[styles.row, { backgroundColor: colors.surface }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Show my location</Text>
              <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm }}>Let customers see your address and get directions. Turn off if you work from home.</Text>
            </View>
            <Switch value={showLoc} onValueChange={toggleLoc} />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const SIZE = 100;
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: { width: SIZE, height: SIZE, borderRadius: BorderRadius.md, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  del: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12, padding: 3 },
  add: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, marginTop: Spacing.xl },
});
