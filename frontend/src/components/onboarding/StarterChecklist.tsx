import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { walletService } from '../../services/wallet.service';
import { markTipSeen, tipSeen } from '../../utils/tips';

/** "Get started" card for new customers. Disappears once everything is done, or when dismissed. */
export function StarterChecklist({ bookingCount }: { bookingCount: number }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(true);
  const [funded, setFunded] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user?.auth_id) return;
    tipSeen(user.auth_id, 'starter_checklist').then((seen) => setDismissed(seen));
    walletService.getWallet(user.auth_id).then((w) => setFunded(Number(w?.balance || 0) > 0 || bookingCount > 0)).catch(() => setFunded(null));
  }, [user?.auth_id, bookingCount]);

  const hasPhoto = !!((user as any)?.profile_image_url || (user as any)?.avatar || (user as any)?.avatarUrl);
  const items = [
    { done: hasPhoto, label: 'Add a profile photo', go: '/settings/edit-profile' },
    { done: funded === true, label: 'Top up your wallet', go: '/(tabs)/wallet' },
    { done: bookingCount > 0, label: 'Make your first booking', go: '/(tabs)/search' },
  ];
  const allDone = items.every((x) => x.done);
  if (dismissed || allDone || funded === null) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.text }]}>Get started</Text>
        <TouchableOpacity onPress={() => { setDismissed(true); markTipSeen(user?.auth_id, 'starter_checklist'); }} accessibilityLabel="Hide checklist">
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      {items.map((it) => (
        <TouchableOpacity key={it.label} style={styles.row} disabled={it.done} onPress={() => router.push(it.go as any)}>
          <Ionicons name={it.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={it.done ? Colors.success : colors.textSecondary} />
          <Text style={[styles.label, { color: colors.text }, it.done && { textDecorationLine: 'line-through', opacity: 0.6 }]}>{it.label}</Text>
          {!it.done ? <Text style={{ color: Colors.primary, fontWeight: '600' }}>Do it</Text> : null}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, borderRadius: BorderRadius.lg, padding: Spacing.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  label: { flex: 1, fontSize: FontSizes.md },
});
