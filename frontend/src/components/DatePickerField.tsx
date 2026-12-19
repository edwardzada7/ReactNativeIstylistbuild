import React, { useState } from 'react';
import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Tap-to-pick calendar (no native module needed). value / onChange use YYYY-MM-DD; '' means no date.
export function DatePickerField({ value, onChange, placeholder = 'Choose a date', minToday = true, clearable = true }: { value: string; onChange: (v: string) => void; placeholder?: string; minToday?: boolean; clearable?: boolean }) {
  const { colors } = useTheme();
  const now = new Date();
  const start = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00') : now;
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(start.getFullYear());
  const [m, setM] = useState(start.getMonth());
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const shift = (n: number) => { const d = new Date(y, m + n, 1); setY(d.getFullYear()); setM(d.getMonth()); };
  const label = value ? new Date(value + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Choose date" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 12 }}>
        <Text style={{ color: label ? colors.text : colors.textSecondary }}>{label || placeholder}</Text>
        <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <TouchableOpacity onPress={() => shift(-1)} accessibilityLabel="Previous month" style={{ padding: 6 }}><Ionicons name="chevron-back" size={22} color={colors.text} /></TouchableOpacity>
              <Text style={{ fontWeight: '800', color: colors.text }}>{MONTHS[m]} {y}</Text>
              <TouchableOpacity onPress={() => shift(1)} accessibilityLabel="Next month" style={{ padding: 6 }}><Ionicons name="chevron-forward" size={22} color={colors.text} /></TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Text key={i} style={{ width: '14.28%', textAlign: 'center', color: colors.textSecondary, fontSize: 12 }}>{d}</Text>)}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {cells.map((d, i) => {
                if (d === null) return <View key={i} style={{ width: '14.28%', height: 40 }} />;
                const v = iso(y, m, d);
                const disabled = minToday && v < today;
                const sel = v === value;
                return (
                  <TouchableOpacity key={i} disabled={disabled} onPress={() => { onChange(v); setOpen(false); }} style={{ width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel={v}>
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? colors.primary : 'transparent', borderWidth: v === today && !sel ? 1 : 0, borderColor: colors.primary }}>
                      <Text style={{ color: sel ? '#fff' : disabled ? colors.textSecondary : colors.text, opacity: disabled ? 0.4 : 1 }}>{d}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              {clearable && value ? <TouchableOpacity onPress={() => { onChange(''); setOpen(false); }}><Text style={{ color: colors.textSecondary, fontWeight: '700' }}>Clear</Text></TouchableOpacity> : <View />}
              <TouchableOpacity onPress={() => setOpen(false)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Cancel</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
