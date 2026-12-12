import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { mediaService } from '../../services/media.service';

const MAX = 4;

// Attach up to 4 screenshots to a support message or feedback. `urls` holds the uploaded public links.
export function ScreenshotPicker({ urls, setUrls }: { urls: string[]; setUrls: (u: string[]) => void }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const authId = (user as any)?.auth_id || (user as any)?.id;

  const add = async () => {
    if (!authId) { Alert.alert('Sign in', 'Please sign in again to attach screenshots.'); return; }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') { Alert.alert('Permission needed', 'Allow photo access to attach a screenshot.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX - urls.length, quality: 0.7,
    });
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    try {
      const uploaded = await mediaService.uploadMany(res.assets.map((a) => a.uri), String(authId), 'screenshots');
      setUrls([...urls, ...uploaded].slice(0, MAX));
    } catch (err: any) {
      Alert.alert('Upload failed', err?.message || 'Could not upload the screenshot. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text style={{ color: colors.text, fontWeight: '600', marginBottom: 6 }}>Screenshots (optional)</Text>
      <View style={styles.row}>
        {urls.map((u) => (
          <View key={u} style={styles.thumbWrap}>
            <Image source={{ uri: u }} style={styles.thumb} />
            <TouchableOpacity style={styles.remove} onPress={() => setUrls(urls.filter((x) => x !== u))} accessibilityRole="button" accessibilityLabel="Remove screenshot">
              <Ionicons name="close" size={14} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {urls.length < MAX ? (
          <TouchableOpacity style={[styles.add, { borderColor: colors.border }]} onPress={add} disabled={busy} accessibilityRole="button" accessibilityLabel="Add screenshot">
            {busy ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="image-outline" size={22} color={colors.textMuted} />}
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>{busy ? 'Uploading' : 'Add'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbWrap: { width: 72, height: 72 },
  thumb: { width: 72, height: 72, borderRadius: 10 },
  remove: { position: 'absolute', top: 3, right: 3, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, padding: 2 },
  add: { width: 72, height: 72, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
