import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { BorderRadius, FontSizes, Spacing } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { providerService } from '../../src/services/provider.service';
import { mediaService } from '../../src/services/media.service';

const MAX = 12;
type Img = { url: string; caption?: string };

/** Business providers: photos of their shop, salon or office, shown on the public profile. */
export default function WorkspacePhotos() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [images, setImages] = useState<Img[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.id) { setLoading(false); return; }
    providerService.getWorkspaceImages(String(user.id)).then(setImages).finally(() => setLoading(false));
  }, [user?.id]);

  const add = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') { Alert.alert('Permission needed', 'Allow photo access to add shop photos.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsMultipleSelection: true, selectionLimit: MAX - images.length, quality: 0.8 });
    if (res.canceled || !user?.auth_id) return;
    setBusy(true);
    try {
      const urls = await mediaService.uploadMany(res.assets.map((a) => a.uri), user.auth_id, 'posts');
      setImages((cur) => [...cur, ...urls.map((url) => ({ url, caption: '' }))].slice(0, MAX));
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await providerService.saveWorkspaceImages(images);
      Alert.alert('Saved', 'Your shop photos are now on your profile.');
    } catch (e: any) {
      Alert.alert('Could not save', e?.response?.data?.detail || e?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Shop photos</Text>
        <View style={{ width: 24 }} />
      </View>
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}>
          <Text style={{ color: colors.textSecondary }}>Show customers your shop, salon or office. These appear on your profile under "Our space". Up to {MAX} photos.</Text>
          {images.map((im, i) => (
            <View key={i} style={[styles.card, { backgroundColor: colors.surface }]}>
              <Image source={{ uri: im.url }} style={styles.img} />
              <TouchableOpacity style={styles.remove} onPress={() => setImages((c) => c.filter((_, k) => k !== i))} accessibilityLabel="Remove photo">
                <Ionicons name="trash-outline" size={18} color="#dc2626" />
              </TouchableOpacity>
              <TextInput style={[styles.caption, { color: colors.text }]} placeholder="Caption (optional)" placeholderTextColor={colors.textMuted} maxLength={80} value={im.caption || ''}
                onChangeText={(t) => setImages((c) => c.map((x, k) => (k === i ? { ...x, caption: t } : x)))} />
            </View>
          ))}
          {images.length < MAX && (
            <TouchableOpacity onPress={add} disabled={busy} style={[styles.add, { borderColor: colors.border }]}>
              <Ionicons name="images-outline" size={22} color={colors.textSecondary} />
              <Text style={{ color: colors.textSecondary }}>{busy ? 'Working...' : 'Add photos'}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={save} disabled={busy} style={[styles.save, { backgroundColor: colors.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{busy ? 'Saving...' : 'Save photos'}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  card: { borderRadius: BorderRadius.md, overflow: 'hidden' },
  img: { width: '100%', height: 190 },
  remove: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 16, padding: 7 },
  caption: { padding: Spacing.sm, fontSize: FontSizes.sm },
  add: { height: 110, borderWidth: 2, borderStyle: 'dashed', borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center', gap: 4 },
  save: { paddingVertical: 14, borderRadius: BorderRadius.md, alignItems: 'center' },
});
