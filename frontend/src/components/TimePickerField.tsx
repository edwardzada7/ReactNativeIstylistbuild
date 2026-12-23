import React, { useState } from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

const TIMES: string[] = [];
for (let h = 6; h <= 22; h++) for (const m of [0, 30]) { if (h === 22 && m === 30) continue; TIMES.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`); }
const pretty = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// Tap-to-pick time list (30-minute steps). value / onChange use 24-hour HH:MM; '' means no time.
export function TimePickerField({ value, onChange, placeholder = 'Pick a time' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Choose time" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 12 }}>
        <Text style={{ color: value ? colors.text : colors.textSecondary }}>{value ? pretty(value) : placeholder}</Text>
        <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 16, maxHeight: '75%' }}>
            <Text style={{ fontWeight: '800', color: colors.text, marginBottom: 8 }}>Choose a time</Text>
            <ScrollView>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TIMES.map((t) => (
                  <TouchableOpacity key={t} onPress={() => { onChange(t); setOpen(false); }} style={{ width: '31%', alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: value === t ? colors.primary : colors.border, backgroundColor: value === t ? colors.primary : 'transparent' }}>
                    <Text style={{ color: value === t ? '#fff' : colors.text, fontWeight: '600' }}>{pretty(t)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              {value ? <TouchableOpacity onPress={() => { onChange(''); setOpen(false); }}><Text style={{ color: colors.textSecondary, fontWeight: '700' }}>Clear</Text></TouchableOpacity> : <View />}
              <TouchableOpacity onPress={() => setOpen(false)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Cancel</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
