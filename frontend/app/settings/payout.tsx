import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Modal, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button } from '../../src/components/common';
import { useTheme } from '../../src/contexts/ThemeContext';
import { payoutService, PayoutBank } from '../../src/services/payout.service';

export default function PayoutAccountScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [banks, setBanks] = useState<PayoutBank[]>([]);
  const [bank, setBank] = useState<PayoutBank | null>(null);
  const [number, setNumber] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<{ account_name: string; name_match: boolean | null } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [list, current] = await Promise.all([payoutService.getBanks(), payoutService.getAccount()]);
        setBanks(list);
        if (current) {
          setHasSaved(true);
          setBank({ code: current.bank_code, name: current.bank_name });
          setNumber(current.account_number);
        }
      } catch {
        setError("Couldn't load the bank list. Please try again.");
      }
    })();
  }, []);

  useEffect(() => {
    setFound(null);
    setError('');
    if (!bank || number.length !== 10) return;
    let cancelled = false;
    setChecking(true);
    payoutService.resolve(bank.code, number)
      .then((r) => { if (!cancelled) setFound(r); })
      .catch((e: any) => { if (!cancelled) setError(e?.friendlyMessage || e?.message || "Couldn't verify the account"); })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [bank, number]);

  const save = async () => {
    if (!bank || !found) return;
    setSaving(true);
    try {
      await payoutService.saveAccount(bank.code, number);
      Alert.alert('Saved', 'Your payout account has been saved.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert('Could not save', e?.friendlyMessage || e?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = banks.filter((b) => b.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>{hasSaved ? 'Change payout account' : 'Add payout account'}</Text>
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>
            Your withdrawals are paid to this account. We confirm the account name with your bank.
          </Text>
          <Text style={[styles.label, { color: colors.text }]}>Bank</Text>
          <TouchableOpacity style={[styles.select, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setPickerOpen(true)}>
            <Text style={{ color: bank ? colors.text : colors.textMuted }}>{bank?.name || 'Select your bank'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <Text style={[styles.label, { color: colors.text }]}>Account number</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
            placeholder="10-digit account number"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            maxLength={10}
            value={number}
            onChangeText={(v) => setNumber(v.replace(/[^0-9]/g, ''))}
          />

          {checking && <View style={styles.row}><ActivityIndicator size="small" /><Text style={{ color: colors.textSecondary }}> Checking with your bank...</Text></View>}
          {!!error && <Text style={{ color: Colors.error ?? '#DC2626', marginBottom: Spacing.sm }}>{error}</Text>}
          {found && (
            <View style={[styles.found, { borderColor: '#86EFAC' }]}>
              <Text style={{ color: '#166534', fontWeight: '700' }}>{found.account_name}</Text>
              {found.name_match === false && (
                <Text style={{ color: '#92400E', marginTop: 6 }}>
                  This name doesn't match the name on your ID verification. Payouts may be delayed for checks. Use an account in your own name.
                </Text>
              )}
            </View>
          )}
          <Button title="Save account" onPress={save} loading={saving} disabled={!found} fullWidth size="large" />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.title, { color: colors.text }]}>Select bank</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)}><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              placeholder="Search banks..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView style={{ maxHeight: 380 }}>
              {filtered.map((b) => (
                <TouchableOpacity key={b.code} style={[styles.bankRow, { borderBottomColor: colors.border }]} onPress={() => { setBank(b); setPickerOpen(false); setSearch(''); }}>
                  <Text style={{ color: colors.text }}>{b.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  label: { fontSize: FontSizes.sm, marginBottom: Spacing.xs, marginTop: Spacing.sm },
  input: { borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, fontSize: FontSizes.sm, marginBottom: Spacing.sm, borderWidth: 1 },
  select: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderWidth: 1, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  found: { borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, backgroundColor: '#F0FDF4', marginBottom: Spacing.md },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.lg },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  bankRow: { paddingVertical: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
