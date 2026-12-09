import React, { useState } from 'react';
import { Modal, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';
import { DEFAULT_ORDER, HOME_SECTIONS } from '../../hooks/useDashboardPrefs';

type Props = { hidden: Set<string>; order: string[]; onSave: (p: { hidden: string[]; order: string[] }) => void };

/** "Customise home": turn sections on or off and move them up or down. Saved to the account. */
export function CustomiseHome({ hidden, order, onSave }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const label = (k: string) => HOME_SECTIONS.find((s) => s.key === k)?.label || k;

  const toggle = (k: string) => {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k); else next.add(k);
    onSave({ hidden: Array.from(next), order });
  };
  const move = (k: string, dir: -1 | 1) => {
    const i = order.indexOf(k);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    onSave({ hidden: Array.from(hidden), order: next });
  };

  const rows = ['today', ...order];
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Customise home"
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginHorizontal: Spacing.lg, marginBottom: Spacing.sm }}
      >
        <Ionicons name="options-outline" size={16} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '700', fontSize: FontSizes.sm }}>Customise home</Text>
      </TouchableOpacity>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: BorderRadius.lg, borderTopRightRadius: BorderRadius.lg, padding: Spacing.lg, maxHeight: '85%' }}>
            <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: '800' }}>Customise home</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>Show or hide sections and move them up or down.</Text>
            <ScrollView>
              {rows.map((k, idx) => {
                const movable = k !== 'today';
                return (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                    <Switch value={!hidden.has(k)} onValueChange={() => toggle(k)} trackColor={{ true: colors.primary }} accessibilityLabel={`Show ${label(k)}`} />
                    <Text style={{ flex: 1, marginLeft: 10, color: hidden.has(k) ? colors.textMuted : colors.text, fontWeight: '600' }}>{label(k)}</Text>
                    {movable ? (
                      <>
                        <TouchableOpacity onPress={() => move(k, -1)} disabled={idx <= 1} accessibilityLabel={`Move ${label(k)} up`} style={{ padding: 8, opacity: idx <= 1 ? 0.3 : 1 }}>
                          <Ionicons name="arrow-up" size={18} color={colors.text} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => move(k, 1)} disabled={idx === rows.length - 1} accessibilityLabel={`Move ${label(k)} down`} style={{ padding: 8, opacity: idx === rows.length - 1 ? 0.3 : 1 }}>
                          <Ionicons name="arrow-down" size={18} color={colors.text} />
                        </TouchableOpacity>
                      </>
                    ) : (
                      <Text style={{ color: colors.textMuted, fontSize: FontSizes.xs }}>always on top</Text>
                    )}
                  </View>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.md }}>
              <TouchableOpacity onPress={() => onSave({ hidden: [], order: DEFAULT_ORDER })} accessibilityRole="button" style={{ padding: 12 }}>
                <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOpen(false)} accessibilityRole="button" style={{ backgroundColor: colors.primary, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 24 }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
