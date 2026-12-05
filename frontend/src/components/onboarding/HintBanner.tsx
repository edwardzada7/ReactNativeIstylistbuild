import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { markTipSeen, tipSeen } from '../../utils/tips';

/** A one-line tip shown the first time someone opens a screen. */
export function HintBanner({ id, text }: { id: string; text: string }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (user?.auth_id) tipSeen(user.auth_id, id).then((seen) => setShow(!seen));
  }, [user?.auth_id, id]);
  if (!show) return null;
  return (
    <View style={[styles.box, { backgroundColor: `${Colors.primary}12`, borderColor: `${Colors.primary}40` }]}>
      <Ionicons name="bulb-outline" size={20} color={Colors.primary} />
      <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
      <TouchableOpacity onPress={() => { setShow(false); markTipSeen(user?.auth_id, id); }} accessibilityRole="button" accessibilityLabel="Dismiss tip">
        <Text style={{ color: Colors.primary, fontWeight: '700' }}>Got it</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: BorderRadius.md, padding: 12, marginHorizontal: Spacing.lg, marginBottom: Spacing.md },
  text: { flex: 1, fontSize: FontSizes.sm },
});
