import React, { useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useBlockedUsers } from '../../hooks/useBlockedUsers';
import { ReportModal, ReportTargetType } from './ReportModal';

// "⋯" button for provider profiles and shop products: Report, and Block the person behind it.
export function ReportBlockButton({ targetType, targetId, blockAuthId, label, reportLabel, floating = false }: {
  targetType: ReportTargetType; targetId: string | number; blockAuthId?: string | null; label: string; reportLabel?: string; floating?: boolean;
}) {
  const { colors } = useTheme();
  const { user, isAuthenticated } = useAuth();
  const { block } = useBlockedUsers();
  const [reporting, setReporting] = useState(false);

  const isOwn = !!blockAuthId && blockAuthId === user?.auth_id;
  if (isOwn) return null;

  const needSignIn = () => Alert.alert('Sign in needed', 'Please sign in to report or block.');

  const confirmBlock = () => {
    if (!blockAuthId) return;
    Alert.alert(`Block this ${label}?`, `You will no longer see their profile, posts or products, and they cannot message you. You can unblock them any time in Profile > Blocked Users.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block', style: 'destructive',
        onPress: async () => {
          try {
            await block(blockAuthId);
            Alert.alert('Blocked', `This ${label} is blocked.`);
          } catch (err: any) {
            Alert.alert('Could not block', err?.friendlyMessage || err?.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  const open = () => {
    if (!isAuthenticated) { needSignIn(); return; }
    const buttons: any[] = [{ text: `Report ${reportLabel || label}`, onPress: () => setReporting(true) }];
    if (blockAuthId) buttons.push({ text: `Block ${label}`, style: 'destructive', onPress: confirmBlock });
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('More', undefined, buttons);
  };

  return (
    <View style={floating ? styles.floating : undefined}>
      <TouchableOpacity
        onPress={open}
        style={floating ? [styles.floatBtn, { backgroundColor: colors.surface }] : undefined}
        accessibilityRole="button"
        accessibilityLabel={`Report or block this ${label}`}
      >
        <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
      </TouchableOpacity>
      <ReportModal
        visible={reporting}
        targetId={targetId}
        targetType={targetType}
        onClose={() => setReporting(false)}
        onSubmitted={() => Alert.alert('Report submitted', 'Thank you. We will review it.')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', top: 12, right: 12 },
  floatBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
