import { PasswordTextInput } from '../../src/components/common/PasswordTextInput';
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { Button } from '../../src/components/common';
import { HelpButton } from '../../src/components/onboarding/HelpButton';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { supabase } from '../../src/lib/supabase';
import { walletService } from '../../src/services/wallet.service';
import { formatCurrency, CURRENCY } from '../../src/utils/currency';
import { payoutService, PayoutAccount } from '../../src/services/payout.service';
import { Wallet } from '../../src/types';

export default function ProviderWithdraw() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();

  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [payout, setPayout] = useState<PayoutAccount | null>(null);
  const [payoutLoaded, setPayoutLoaded] = useState(false);

  const [form, setForm] = useState({ amount: '' });
  const [password, setPassword] = useState('');

  const loadWallet = useCallback(async () => {
    if (!user?.auth_id) return;
    try {
      const w = await walletService.getWallet(user.auth_id);
      setWallet(w);
    } catch (err) {
      console.error('[withdraw] failed to load wallet', err);
    } finally {
      setLoadingWallet(false);
    }
  }, [user?.auth_id]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  useFocusEffect(
    useCallback(() => {
      payoutService.getAccount().then(setPayout).catch(() => setPayout(null)).finally(() => setPayoutLoaded(true));
    }, [])
  );

  const handleSubmit = async () => {
    const amount = Number(form.amount);
    const bankName = payout?.bank_name ?? '';
    const accountNumber = payout?.account_number ?? '';
    const accountName = payout?.account_name ?? '';
    const userId = String(user?.auth_id ?? user?.id ?? '').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Missing info', 'Please enter a valid withdrawal amount.');
      return;
    }
    if (wallet && amount > wallet.balance) {
      Alert.alert('Insufficient balance', `You can withdraw up to ${formatCurrency(wallet.balance)}.`);
      return;
    }
    if (!bankName || !accountNumber || !accountName) {
      Alert.alert('Payout account needed', 'Please add your payout account first.');
      return;
    }
    if (!userId) {
      Alert.alert('Missing profile', 'Your user profile is missing. Please sign in again.');
      return;
    }
    if (!password) {
      Alert.alert('Password needed', 'Enter your account password to confirm this withdrawal.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: pwError } = await supabase.auth.signInWithPassword({ email: String(user?.email || ''), password });
      if (pwError) {
        Alert.alert('Wrong password', 'That password is not correct. Your withdrawal was not submitted.');
        setSubmitting(false);
        return;
      }
      const response = await walletService.requestWithdrawal({
        authId: userId,
        user_id: userId,
        currency: 'NGN',
        amount,
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
      });
      if (response.ok) {
        Alert.alert('Success', 'Your withdrawal request has been submitted successfully.');
        setForm({ amount: '' });
        setPassword('');
        loadWallet();
      } else {
        Alert.alert('Request Failed', response.message || 'Failed to submit withdrawal request.');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      // 404/405 means the server has no withdrawal endpoint at this address - say so
      // plainly rather than a vague "Request failed".
      const message =
        status === 404 || status === 405
          ? 'Withdrawals are not available on the server yet. Please contact support.'
          : err?.friendlyMessage || err?.message || 'Failed to submit withdrawal request.';
      Alert.alert('Request Failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Withdraw Funds</Text>
        <View style={{ flex: 1 }} />
        <HelpButton topic="payouts" />
      </View>

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={[styles.balanceBanner, { backgroundColor: colors.surface }]}>
            <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Available to withdraw</Text>
            {loadingWallet ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[styles.balanceValue, { color: colors.text }]}>{formatCurrency(wallet?.balance ?? 0)}</Text>
            )}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Amount ({CURRENCY.symbol})</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
            placeholder="e.g. 5000"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            value={form.amount}
            onChangeText={(v) => setForm((f) => ({ ...f, amount: v.replace(/[^0-9]/g, '') }))}
          />

          <Text style={[styles.label, { color: colors.text }]}>Account password</Text>
          <PasswordTextInput
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
            placeholder="Enter your password to confirm"
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
          />

          <Text style={[styles.label, { color: colors.text }]}>Paying to</Text>
          {payoutLoaded && payout ? (
            <View style={[styles.selectInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{payout.account_name}</Text>
                <Text style={{ color: colors.textSecondary }}>{payout.bank_name} · ****{payout.account_number.slice(-4)}</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/settings/payout' as any)}>
                <Text style={{ color: colors.primary, fontWeight: '600' }}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Button title="Add payout account" variant="outline" onPress={() => router.push('/settings/payout' as any)} fullWidth />
          )}

          <View style={{ height: Spacing.lg }} />

          <Button
            title="Submit Withdrawal"
            onPress={handleSubmit}
            loading={submitting}
            disabled={!payout}
            fullWidth
            size="large"
          />
        </ScrollView>
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  balanceBanner: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  balanceLabel: { fontSize: FontSizes.xs },
  balanceValue: { fontSize: FontSizes.xl, fontWeight: 'bold', marginTop: 4 },
  label: { fontSize: FontSizes.sm, marginBottom: Spacing.xs, marginTop: Spacing.sm },
  input: {
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: FontSizes.sm,
    marginBottom: Spacing.sm,
    borderWidth: 1,
  },
  selectInput: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
  },
  selectValue: { fontSize: FontSizes.sm },
  selectPlaceholder: { fontSize: FontSizes.sm },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalContent: {
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
  bankRow: { paddingVertical: Spacing.md, borderBottomWidth: 1 },
  bankRowText: { fontSize: FontSizes.sm },
});
