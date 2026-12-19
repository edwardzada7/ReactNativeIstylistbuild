import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { payoutService, PayoutBank } from '../services/payout.service';

// Pop-up form to add or change the payout bank account. The account name comes from the bank and is checked against KYC.
export function PayoutAccountModal({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved?: () => void }) {
  const { colors } = useTheme();
  const [banks, setBanks] = useState<PayoutBank[]>([]);
  const [bank, setBank] = useState<PayoutBank | null>(null);
  const [number, setNumber] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<{ account_name: string; name_match: boolean | null } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFound(null); setError(''); setListOpen(false); setSearch('');
    (async () => {
      try {
        const [list, current] = await Promise.all([payoutService.getBanks(), payoutService.getAccount().catch(() => null)]);
        setBanks(list);
        if (current) { setBank({ code: current.bank_code, name: current.bank_name }); setNumber(current.account_number); }
      } catch { setError("Couldn't load the bank list. Please try again."); }
    })();
  }, [visible]);

  useEffect(() => {
    setFound(null); setError('');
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
      onSaved?.();
      onClose();
      Alert.alert('Saved', 'Your payout account has been saved.');
    } catch (e: any) {
      Alert.alert('Could not save', e?.friendlyMessage || e?.message || 'Please try again.');
    } finally { setSaving(false); }
  };

  const filtered = banks.filter((b) => b.name.toLowerCase().includes(search.trim().toLowerCase()));
  const field = { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 10 } as const;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.lg, maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{listOpen ? 'Select bank' : 'Payout account'}</Text>
            <TouchableOpacity onPress={listOpen ? () => setListOpen(false) : onClose} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
          </View>
          {listOpen ? (
            <>
              <TextInput style={field} placeholder="Search banks..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} />
              <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
                {filtered.map((b) => (
                  <TouchableOpacity key={b.code} style={{ paddingVertical: 14, borderBottomWidth: 0.5, borderBottomColor: colors.border }} onPress={() => { setBank(b); setListOpen(false); setSearch(''); }}>
                    <Text style={{ color: colors.text }}>{b.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>Payments are paid out to this account. We confirm the account name with your bank. Use an account in your own name (the one on your ID verification).</Text>
              <Text style={{ color: colors.text, marginBottom: 4 }}>Bank</Text>
              <TouchableOpacity style={[field, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} onPress={() => setListOpen(true)} accessibilityRole="button">
                <Text style={{ color: bank ? colors.text : colors.textSecondary }}>{bank?.name || 'Select your bank'}</Text>
                <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
              <Text style={{ color: colors.text, marginBottom: 4 }}>Account number</Text>
              <TextInput style={field} placeholder="10-digit account number" placeholderTextColor={colors.textSecondary} keyboardType="numeric" maxLength={10} value={number} onChangeText={(v) => setNumber(v.replace(/[^0-9]/g, ''))} />
              {checking ? <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}><ActivityIndicator size="small" /><Text style={{ color: colors.textSecondary }}> Checking with your bank...</Text></View> : null}
              {error ? <Text style={{ color: '#DC2626', marginBottom: 8 }}>{error}</Text> : null}
              {found ? (
                <View style={{ borderWidth: 1, borderColor: '#86EFAC', backgroundColor: '#F0FDF4', borderRadius: BorderRadius.md, padding: 12, marginBottom: 12 }}>
                  <Text style={{ color: '#166534', fontWeight: '700' }}>{found.account_name}</Text>
                  {found.name_match === false ? <Text style={{ color: '#92400E', marginTop: 6 }}>This name does not match the name on your ID verification. Payouts may be delayed for checks.</Text> : null}
                </View>
              ) : null}
              <TouchableOpacity onPress={save} disabled={!found || saving} style={{ backgroundColor: colors.primary, opacity: !found || saving ? 0.5 : 1, borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center', marginTop: 4 }} accessibilityRole="button" accessibilityLabel="Save account">
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>Save account</Text>}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
