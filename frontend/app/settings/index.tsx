import { PasswordTextInput } from '../../src/components/common/PasswordTextInput';
import { requestTour } from '../../src/components/onboarding/tourBus';
import React, { useEffect, useState } from 'react';
import { clearAccountStorage } from '../../src/utils/clearStorage';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, ActivityIndicator, Switch, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { BrandLogo } from '../../src/components/branding';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { supabase } from '../../src/lib/supabase';
import { apiService } from '../../src/services/api';
import { providerService } from '../../src/services/provider.service';
import { presenceService } from '../../src/services/presence.service';
import { setSelfShowStatus } from '../../src/components/common/PresenceDot';
import { Input } from '../../src/components/common';
import { formatCurrency } from '../../src/utils/currency';

/**
 * Settings hub (Phase 2). Every item here routes to a real, functioning
 * screen backed by an existing production endpoint or Supabase Auth call -
 * no placeholders, no mock data.
 */
export default function Settings() {
  const router = useRouter();
  const [isCreator, setIsCreator] = useState(false);
  const { logout, user } = useAuth();
  const { colors } = useTheme();
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteBlockers, setDeleteBlockers] = useState<any[]>([]);
  const openDeleteModal = () => {
    setDeleteBlockers([]);
    setDeleteModalVisible(true);
    apiService.get<any>('/me/delete-check').then((r) => setDeleteBlockers(r?.blockers || [])).catch(() => {});
  };
  const [deletingAccount, setDeletingAccount] = useState(false);
  const isProvider = user?.role === 'provider' || user?.role_raw === 'stylist';
  const [consultationLoading, setConsultationLoading] = useState(false);
  const [consultationSaving, setConsultationSaving] = useState(false);
  const [consultationEligible, setConsultationEligible] = useState(false);
  const [showStatus, setShowStatus] = useState(true);
  const [showStatusBusy, setShowStatusBusy] = useState(false);
  useEffect(() => { presenceService.getSettings().then((v) => { setShowStatus(v); setSelfShowStatus(v); }).catch(() => {}); }, []);
  const changeShowStatus = async (next: boolean) => {
    setShowStatusBusy(true);
    const prev = showStatus;
    setShowStatus(next);
    try { await presenceService.setSettings(next); setSelfShowStatus(next); } catch { setShowStatus(prev); Alert.alert('Online status', 'Could not save this setting. Please try again.'); } finally { setShowStatusBusy(false); }
  };
  const [consultationEnabled, setConsultationEnabled] = useState(false);
  const [consultationSpecialty, setConsultationSpecialty] = useState<string | null>(null);
  const [consultationFee, setConsultationFee] = useState('');
  const [consultationDescription, setConsultationDescription] = useState('');
  const [certificationStatus, setCertificationStatus] = useState('not_submitted');
  const [certName, setCertName] = useState<string | null>(null);
  const [certificationReason, setCertificationReason] = useState('');

  useEffect(() => {
    if (!isProvider) return;
    apiService.get<{ provider_type?: string }>('/me/account-type').then((r) => setIsCreator(r?.provider_type === 'creator')).catch(() => undefined);
  }, [isProvider]);

  useEffect(() => {
    if (!isProvider || !user?.auth_id) return;
    setConsultationLoading(true);
    Promise.all([
      providerService.getConsultationSettings(user.auth_id),
      providerService.getCertification(user.auth_id).catch(() => ({ status: 'not_submitted', certification: null })),
    ]).then(([settings, certification]) => {
      setConsultationEligible(settings.eligible);
      setConsultationEnabled(settings.eligible && settings.enabled);
      setConsultationSpecialty(settings.specialty || null);
      setCertName(settings.certification_name || certification.certification?.certification_name || null);
      setConsultationFee(settings.consultation_fee == null ? '' : String(settings.consultation_fee));
      setConsultationDescription(settings.description || '');
      setCertificationStatus(certification.status || 'not_submitted');
      setCertificationReason(certification.certification?.rejection_reason || '');
    }).catch((err: any) => Alert.alert('Could not load consultation settings', err?.friendlyMessage || 'Please try again.'))
      .finally(() => setConsultationLoading(false));
  }, [isProvider, user?.auth_id]);

  const saveConsultationSettings = async () => {
    if (!user?.auth_id) return;
    const fee = Number(consultationFee.replace(/[^0-9.]/g, ''));
    if (consultationEnabled && (!Number.isFinite(fee) || fee <= 0)) {
      Alert.alert('Invalid consultation fee', 'Enter a fee greater than ' + formatCurrency(0) + ' to enable consultations.');
      return;
    }
    setConsultationSaving(true);
    try {
      const saved = await providerService.updateConsultationSettings(user.auth_id, {
        enabled: consultationEnabled,
        consultation_fee: Number.isFinite(fee) && fee > 0 ? fee : undefined,
        description: consultationDescription.trim() || undefined,
        currency: 'NGN',
      });
      setConsultationEnabled(Boolean(saved.enabled));
      setConsultationFee(saved.consultation_fee == null ? consultationFee : String(saved.consultation_fee));
      Alert.alert('Saved', 'Professional consultation settings have been updated.');
    } catch (err: any) {
      Alert.alert('Save failed', err?.friendlyMessage || 'Could not update consultation settings.');
    } finally {
      setConsultationSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (err) {
            console.error('[settings] logout failed', err);
          } finally {
            router.replace('/(auth)/login');
          }
        },
      },
    ]);
  };

  const [deletePassword, setDeletePassword] = useState('');

  const handleDeleteAccount = async () => {
    if (!user?.auth_id) {
      Alert.alert('Unable to delete account', 'No active account is available.');
      return;
    }
    if (!deletePassword) {
      Alert.alert('Password needed', 'Enter your account password to confirm.');
      return;
    }

    setDeletingAccount(true);
    try {
      // Re-check the password so an accidental tap can't delete the account.
      const { error: pwError } = await supabase.auth.signInWithPassword({ email: String(user.email || ''), password: deletePassword });
      if (pwError) {
        Alert.alert('Wrong password', 'That password is not correct. Your account was not deleted.');
        setDeletingAccount(false);
        return;
      }
      await apiService.delete(`/users/by-auth/${user.auth_id}`);

      await supabase.auth.signOut();
      await clearAccountStorage();
      await SecureStore.deleteItemAsync('istylist_supabase_encryption_key');
      await logout();
      setDeleteModalVisible(false);
      setDeletePassword('');
      router.replace('/(auth)/login');
    } catch (err: any) {
      console.error('[settings] delete account failed', {
        status: err?.response?.status,
        data: err?.response?.data,
        message: err?.message,
        friendlyMessage: err?.friendlyMessage,
      });
      const blockers = err?.response?.data?.detail?.blockers;
      if (Array.isArray(blockers)) {
        setDeleteBlockers(blockers);
        Alert.alert('Finish these first', blockers.map((b: any) => `• ${b.label}${b.count > 1 ? ` (${b.count})` : ''}`).join('\n'));
        return;
      }
      Alert.alert('Delete failed', err?.friendlyMessage || 'We could not delete your account right now.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const sections = [
    {
      title: 'Account',
      items: [
        { icon: 'person-outline', label: 'Edit Profile', onPress: () => router.push('/settings/edit-profile') },
        { icon: 'compass-outline', label: 'App tour', onPress: () => { requestTour(isProvider ? 'provider' : 'customer'); router.replace((isProvider ? '/(provider)/dashboard' : '/(tabs)') as any); } },
        { icon: 'lock-closed-outline', label: 'Change Password', onPress: () => router.push('/settings/change-password') },
        { icon: 'notifications-outline', label: 'Notifications', onPress: () => router.push('/notifications') },
        { icon: 'heart-outline', label: 'Saved Providers', onPress: () => router.push('/favorites') },
        { icon: 'ban-outline', label: 'Blocked Users', onPress: () => router.push('/settings/blocked-users') },
        { icon: 'trash-outline', label: 'Delete Account', onPress: openDeleteModal, isDanger: true },
      ],
    },
    {
      title: 'Support',
      items: [
        { icon: 'book-outline', label: 'How iStylist works', onPress: () => router.push('/settings/guide') },
        { icon: 'book-outline', label: 'How it works', onPress: () => router.push('/settings/how-it-works' as any) },
        { icon: 'help-circle-outline', label: 'Help & Support', onPress: () => router.push('/settings/help') },
        { icon: 'chatbox-ellipses-outline', label: 'Send feedback', onPress: () => router.push('/settings/feedback' as any) },
        { icon: 'document-text-outline', label: 'Terms of Service', onPress: () => router.push('/settings/terms') },
        { icon: 'shield-checkmark-outline', label: 'Privacy Policy', onPress: () => router.push('/settings/privacy') },
      ],
    },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <BrandLogo size={24} />
          <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
        </View>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.accountEmail, { color: colors.textSecondary }]}>{user?.email}</Text>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{section.title}</Text>
            <View style={[styles.menuItems, { backgroundColor: colors.surface }]}>
              {section.items.map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={[styles.menuItem, { borderBottomColor: colors.border }]}
                  onPress={item.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                >
                  <View style={styles.menuItemLeft}>
                    <Ionicons name={item.icon as any} size={22} color={colors.text} />
                    <Text style={[styles.menuItemLabel, { color: colors.text }]}>{item.label}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Online status</Text>
          <View style={[styles.consultationCard, { backgroundColor: colors.surface }]}>
            <View style={styles.consultationRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>Show my online status</Text>
                <Text style={[styles.consultationDescription, { color: colors.textSecondary }]}>Let others see when you are online or away. If you turn this off, nobody sees your status.</Text>
              </View>
              <Switch value={showStatus} onValueChange={changeShowStatus} disabled={showStatusBusy} accessibilityLabel="Show my online status" trackColor={{ false: colors.border, true: colors.primary }} thumbColor={showStatus ? colors.primary : colors.textMuted} />
            </View>
          </View>
        </View>

        {isProvider && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Professional Consultation</Text>
            <View style={[styles.consultationCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.consultationTitle, { color: colors.text }]}>Professional Consultation</Text>
              <Text style={[styles.consultationDescription, { color: colors.textSecondary }]}>Allow customers to pay through iStylist for a professional consultation.</Text>
              {consultationLoading ? <ActivityIndicator color={colors.primary} /> : (
                <>
                  <Text style={[styles.certificationStatus, { color: consultationEligible ? colors.success : colors.warning }]}>Certification: {consultationEligible ? `Verified${certName ? ` · ${certName}` : ''}` : certificationStatus === 'pending' ? 'Pending Review' : certificationStatus === 'expired' ? 'Expired' : 'Not Verified'}</Text>
                  {!!certificationReason && <Text style={[styles.eligibilityText, { color: colors.error }]}>{certificationReason}</Text>}
                  <View style={styles.consultationRow}>
                    <Text style={[styles.menuItemLabel, { color: colors.text }]}>Enable Professional Consultation</Text>
                    <Switch value={consultationEnabled} onValueChange={setConsultationEnabled} disabled={!consultationEligible || consultationSaving} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={consultationEnabled ? colors.primary : colors.textMuted} />
                  </View>
                  {!consultationEligible && <>
                    <Text style={[styles.eligibilityText, { color: colors.error }]}>Verify your professional certificate to enable Professional Consultation.</Text>
                    <TouchableOpacity style={[styles.verifyButton, { borderColor: colors.primary }]} onPress={() => router.push('/(provider)/certificate' as any)}>
                      <Text style={[styles.verifyButtonText, { color: colors.primary }]}>Verify Your Certificate</Text>
                    </TouchableOpacity>
                  </>}
                  {consultationSpecialty && <Text style={[styles.specialtyText, { color: colors.textSecondary }]}>Approved specialty: {consultationSpecialty}</Text>}
                  <Input label="Consultation Fee (NGN)" value={consultationFee} onChangeText={setConsultationFee} placeholder="e.g. 15000" keyboardType="decimal-pad" editable={!consultationSaving} />
                  {consultationFee && <Text style={[styles.feePreview, { color: colors.textSecondary }]}>{formatCurrency(consultationFee)}</Text>}
                  <Input label="Description (optional)" value={consultationDescription} onChangeText={setConsultationDescription} placeholder="What customers can expect" multiline editable={!consultationSaving} style={styles.descriptionInput} />
                  <TouchableOpacity style={[styles.saveButton, { backgroundColor: colors.primary }]} onPress={saveConsultationSettings} disabled={consultationSaving}>
                    {consultationSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Consultation Settings</Text>}
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        <TouchableOpacity style={[styles.logoutButton, { backgroundColor: `${colors.error}20` }]} onPress={handleLogout} accessibilityRole="button" accessibilityLabel="Logout">
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>Logout</Text>
        </TouchableOpacity>
        <Text style={[styles.version, { color: colors.textMuted }]}>Version 1.0.0</Text>
      </ScrollView>

      <Modal transparent animationType="fade" visible={deleteModalVisible} onRequestClose={() => setDeleteModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Delete account?</Text>
            <Text style={[styles.modalText, { color: colors.textSecondary }]}>
              This action permanently removes your account and connected profile data. Enter your password to confirm.
            </Text>
            {deleteBlockers.length > 0 && (
              <View style={{ borderWidth: 1, borderColor: '#F59E0B', backgroundColor: '#FFFBEB', borderRadius: 10, padding: 10, marginBottom: 12 }}>
                <Text style={{ fontWeight: '700', color: '#78350F', marginBottom: 4 }}>Finish these first:</Text>
                {deleteBlockers.map((b: any) => (
                  <Text key={b.key} style={{ color: '#78350F', marginBottom: 4 }}>
                    • {b.label}{b.count > 1 ? ` (${b.count})` : ''}{'\n'}<Text style={{ fontSize: 12 }}>{b.hint}</Text>
                  </Text>
                ))}
              </View>
            )}
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>
              Your services, shop items, events and posts are removed from iStylist when you delete.
            </Text>
            <PasswordTextInput
              value={deletePassword}
              onChangeText={setDeletePassword}
              placeholder="Your password"
              placeholderTextColor={colors.textMuted}
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12, color: colors.text }}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalSecondaryButton, { borderColor: colors.border }]}
                onPress={() => { setDeleteModalVisible(false); setDeletePassword(''); }}
                disabled={deletingAccount}
              >
                <Text style={[styles.modalSecondaryText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalDangerButton, { backgroundColor: colors.error }]}
                onPress={handleDeleteAccount}
                disabled={deletingAccount || deleteBlockers.length > 0}
              >
                {deletingAccount ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalDangerText}>Delete Account</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  accountEmail: { fontSize: FontSizes.sm, marginBottom: Spacing.lg },
  section: { marginBottom: Spacing.lg },
  sectionTitle: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  menuItems: { borderRadius: BorderRadius.lg, overflow: 'hidden' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  menuItemLabel: { fontSize: FontSizes.md },
  consultationCard: { borderRadius: BorderRadius.lg, padding: Spacing.md },
  consultationTitle: { fontSize: FontSizes.md, fontWeight: '700' },
  consultationDescription: { fontSize: FontSizes.sm, lineHeight: 20, marginTop: Spacing.xs, marginBottom: Spacing.md },
  certificationStatus: { fontSize: FontSizes.sm, fontWeight: '700', marginBottom: Spacing.sm },
  consultationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginBottom: Spacing.sm },
  eligibilityText: { fontSize: FontSizes.sm, lineHeight: 19, marginBottom: Spacing.md },
  verifyButton: { alignItems: 'center', borderWidth: 1, borderRadius: BorderRadius.md, paddingVertical: Spacing.sm, marginBottom: Spacing.md },
  verifyButtonText: { fontSize: FontSizes.sm, fontWeight: '700' },
  specialtyText: { fontSize: FontSizes.sm, marginBottom: Spacing.md },
  feePreview: { fontSize: FontSizes.sm, marginTop: -Spacing.sm, marginBottom: Spacing.md },
  descriptionInput: { minHeight: 90, textAlignVertical: 'top' },
  saveButton: { alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.md, borderRadius: BorderRadius.md },
  saveButtonText: { color: '#fff', fontSize: FontSizes.sm, fontWeight: '700' },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  logoutText: { fontSize: FontSizes.md, fontWeight: '600' },
  version: { fontSize: FontSizes.xs, textAlign: 'center', marginTop: Spacing.lg },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  modalTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: Spacing.sm },
  modalText: { fontSize: FontSizes.sm, lineHeight: 20 },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  modalButton: {
    minWidth: 120,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryButton: { borderWidth: 1 },
  modalDangerButton: { minWidth: 140 },
  modalSecondaryText: { fontSize: FontSizes.sm, fontWeight: '600' },
  modalDangerText: { color: '#fff', fontSize: FontSizes.sm, fontWeight: '700' },
});
