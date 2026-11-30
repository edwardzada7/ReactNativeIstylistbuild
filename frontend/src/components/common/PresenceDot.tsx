import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { presenceService, PresenceStatus } from '../../services/presence.service';

const COLORS: Record<PresenceStatus, string> = { online: '#22c55e', away: '#f59e0b', offline: '#9ca3af' };
const LABELS: Record<PresenceStatus, string> = { online: 'Online', away: 'Away', offline: 'Offline' };

export function usePresence(authId?: string | null): PresenceStatus | null {
  const { user } = useAuth();
  const [, force] = useState(0);
  useEffect(() => {
    if (!authId || !user?.auth_id) return undefined;
    const off = presenceService.subscribe(() => force((n) => n + 1));
    presenceService.request(authId);
    const iv = setInterval(() => presenceService.request(authId), 60000);
    return () => { off(); clearInterval(iv); };
  }, [authId, user?.auth_id]);
  if (!authId || authId === user?.auth_id) return null;
  return presenceService.peek(authId);
}

interface Props { authId?: string | null; size?: number; withLabel?: boolean; style?: ViewStyle }

/** Coloured status dot. With `withLabel` it sits inline with the words Online / Away / Offline. Otherwise place it over an avatar via `style`. */
export const PresenceDot: React.FC<Props> = ({ authId, size = 12, withLabel = false, style }) => {
  const status = usePresence(authId);
  if (!status) return null;
  const dot = (
    <View
      accessibilityLabel={LABELS[status]}
      style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: COLORS[status] }, !withLabel && styles.overlay, !withLabel && style]}
    />
  );
  if (!withLabel) return dot;
  return (
    <View style={styles.row}>
      {dot}
      <Text style={styles.label}>{LABELS[status]}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  dot: { borderWidth: 2, borderColor: '#fff' },
  overlay: { position: 'absolute', right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontSize: 12, color: '#6b7280' },
});

// ---- Your own dot: shows what other people see ("Online" when your status is on, "Status hidden" when it is off) ----
let selfShow: boolean | null = null;
const selfListeners = new Set<() => void>();
export const setSelfShowStatus = (v: boolean) => {
  selfShow = v;
  selfListeners.forEach((fn) => fn());
};

export const SelfPresenceDot: React.FC<{ size?: number; withLabel?: boolean; style?: ViewStyle }> = ({ size = 12, withLabel = false, style }) => {
  const { user } = useAuth();
  const [, force] = useState(0);
  useEffect(() => {
    if (!user?.auth_id) return undefined;
    const fn = () => force((n) => n + 1);
    selfListeners.add(fn);
    if (selfShow === null) presenceService.getSettings().then(setSelfShowStatus).catch(() => {});
    return () => { selfListeners.delete(fn); };
  }, [user?.auth_id]);
  if (!user?.auth_id || selfShow === null) return null;
  const label = selfShow ? 'Online' : 'Status hidden';
  const dot = (
    <View
      accessibilityLabel={label}
      style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: selfShow ? COLORS.online : COLORS.offline }, !withLabel && styles.overlay, !withLabel && style]}
    />
  );
  if (!withLabel) return dot;
  return (
    <View style={styles.row}>
      {dot}
      <Text style={styles.label}>{label}</Text>
    </View>
  );
};
