import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../contexts/ThemeContext';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  chips?: string[];
  busy?: boolean;
  /** Field label / placeholder / minimum length (defaults suit a written reason). */
  label?: string;
  placeholder?: string;
  minLength?: number;
  /** Let the person attach up to 3 photos as evidence. */
  allowPhotos?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string, photoUris: string[]) => void;
}

/** Asks for a short written reason (min 5 chars) before a refund request or decline. */
export function ReasonModal({ visible, title, message, confirmLabel, chips = [], busy, label = 'Reason', placeholder = 'Write a short reason', minLength = 5, allowPhotos = false, onCancel, onConfirm }: Props) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  useEffect(() => { if (visible) { setText(''); setPhotos([]); } }, [visible]);
  const ok = text.trim().length >= minLength;
  const addPhoto = async () => {
    if (photos.length >= 3) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo access to attach evidence.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6 });
    if (!res.canceled && res.assets?.[0]?.uri) setPhotos((p) => [...p, res.assets[0].uri].slice(0, 3));
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.msg, { color: colors.textSecondary }]}>{message}</Text>
          {chips.length ? (
            <View style={styles.chips}>
              {chips.map((c) => (
                <TouchableOpacity key={c} onPress={() => setText(c)} style={[styles.chip, { borderColor: text === c ? Colors.primary : colors.border }]}>
                  <Text style={{ color: text === c ? Colors.primary : colors.text, fontSize: FontSizes.sm }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            multiline
            maxLength={300}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
          />
          {allowPhotos ? (
            <View style={{ marginTop: Spacing.sm }}>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {photos.map((u) => (
                  <TouchableOpacity key={u} onPress={() => setPhotos((p) => p.filter((x) => x !== u))} accessibilityLabel="Remove photo">
                    <Image source={{ uri: u }} style={{ width: 56, height: 56, borderRadius: 8 }} />
                  </TouchableOpacity>
                ))}
                {photos.length < 3 ? (
                  <TouchableOpacity onPress={addPhoto} style={{ width: 56, height: 56, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 22 }}>+</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm, marginTop: 4 }}>Optional: add up to 3 photos (tap one to remove it).</Text>
            </View>
          ) : null}
          <View style={styles.row}>
            <TouchableOpacity onPress={onCancel} style={[styles.btn, { borderColor: colors.border, borderWidth: 1 }]} disabled={busy}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => ok && onConfirm(text.trim(), photos)} disabled={!ok || busy} style={[styles.btn, { backgroundColor: ok ? Colors.primary : colors.border }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>{confirmLabel}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: Spacing.lg },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  msg: { fontSize: FontSizes.sm, marginTop: 6, marginBottom: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.sm },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  label: { fontSize: FontSizes.sm, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, padding: 10, minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10, marginTop: Spacing.md },
  btn: { flex: 1, paddingVertical: 12, borderRadius: BorderRadius.md, alignItems: 'center' },
});
