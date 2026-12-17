import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { mediaService } from '../../services/media.service';
import type { CRMedia } from '../../services/customRequests.service';

const MAX_PHOTOS = 8;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

// Pick photos (up to 8) and one short video (up to 30 MB). Files go to storage right away; `value` holds the public links.
export function MoodBoardPicker({ value, onChange, authId, title = 'Mood board (optional)' }: { value: CRMedia[]; onChange: (v: CRMedia[]) => void; authId?: string; title?: string }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const photos = value.filter((m) => m.kind === 'image').length;
  const hasVideo = value.some((m) => m.kind === 'video');

  const add = async (kind: 'image' | 'video') => {
    if (!authId) return Alert.alert('Sign in', 'Please sign in to add files.');
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return Alert.alert('Permission needed', 'Allow photo access to attach files.');
      const res = await ImagePicker.launchImageLibraryAsync(kind === 'video'
        ? { mediaTypes: ['videos'], videoMaxDuration: 60 }
        : { mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos, quality: 0.8 });
      if (res.canceled || !res.assets?.length) return;
      setBusy(true);
      const added: CRMedia[] = [];
      for (const a of res.assets.slice(0, kind === 'video' ? 1 : MAX_PHOTOS - photos)) {
        if (kind === 'video' && a.fileSize && a.fileSize > MAX_VIDEO_BYTES) { Alert.alert('Video too large', 'Choose a video under 30 MB.'); continue; }
        const url = await mediaService.upload(a.uri, authId, 'requests', kind);
        added.push({ url, kind });
      }
      if (added.length) onChange([...value, ...added]);
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const btn = (label: string, icon: any, onPress: () => void, disabled: boolean) => (
    <TouchableOpacity onPress={onPress} disabled={disabled || busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 8, opacity: disabled ? 0.4 : 1 }} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={18} color={colors.primary} /><Text style={{ color: colors.text }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '700', color: colors.text }}>{title}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Add photos or a short video of the look, style or place you have in mind. Up to {MAX_PHOTOS} photos and 1 video.</Text>
      {value.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {value.map((m) => (
            <View key={m.url} style={{ width: 84, height: 84, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface }}>
              {m.kind === 'image' ? <Image source={{ uri: m.url }} style={{ width: 84, height: 84 }} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="videocam" size={28} color={colors.primary} /></View>}
              <TouchableOpacity onPress={() => onChange(value.filter((x) => x.url !== m.url))} style={{ position: 'absolute', top: 2, right: 2, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10 }} accessibilityRole="button" accessibilityLabel="Remove"><Ionicons name="close" size={18} color="#fff" /></TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {btn('Add photos', 'image-outline', () => add('image'), photos >= MAX_PHOTOS)}
        {btn('Add video', 'videocam-outline', () => add('video'), hasVideo)}
        {busy ? <ActivityIndicator /> : null}
      </View>
    </View>
  );
}

// Read-only gallery. Photos are shown big; a video opens in the phone's player.
export function MoodBoardView({ media }: { media: CRMedia[] }) {
  const { colors } = useTheme();
  if (!media?.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {media.map((m) => m.kind === 'image'
        ? <Image key={m.url} source={{ uri: m.url }} style={{ width: 160, height: 160, borderRadius: 12, backgroundColor: colors.surface }} />
        : (
          <TouchableOpacity key={m.url} onPress={() => Linking.openURL(m.url)} style={{ width: 160, height: 160, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Play video">
            <Ionicons name="play-circle" size={44} color={colors.primary} /><Text style={{ color: colors.textSecondary, fontSize: 12 }}>Play video</Text>
          </TouchableOpacity>
        ))}
    </ScrollView>
  );
}
