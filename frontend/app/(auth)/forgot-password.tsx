import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSizes, Spacing } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { BrandLogo } from '../../src/components/branding';
import { Button, Input } from '../../src/components/common';
import { authService } from '../../src/services/auth.service';

export default function ForgotPassword() {
  const { colors: themeColors } = useTheme(); // the auth screens follow light, dark and auto night mode like the rest of the app
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Step 2: the emailed code and the new password
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const handleReset = async () => {
    if (code.trim().length < 6) { setError('Enter the code from your email'); return; }
    if (newPassword.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (newPassword !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await authService.resetPassword(email.trim(), code.trim(), newPassword);
      Alert.alert('Password changed', 'Your password has been updated.', [{ text: 'OK', onPress: () => router.replace('/(auth)/login') }]);
    } catch (e: any) {
      setError(e?.message || 'That code is wrong or has expired');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!email) {
      setError('Email is required');
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Email is invalid');
      return;
    }

    setLoading(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
      setError('');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { flexGrow: 1, paddingBottom: Spacing.xl * 2 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          persistentScrollbar
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={themeColors.text} />
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <BrandLogo size={72} />
            </View>
            <Text style={[styles.title, { color: themeColors.text }]}>{sent ? 'Check your email' : 'Forgot Password?'}</Text>
            <Text style={[styles.subtitle, { color: themeColors.textSecondary }]}>
              {sent
                ? `We sent a code to ${email.trim()}. Enter it below with your new password.`
                : "Enter your email and we'll send you a code to reset your password"}
            </Text>
          </View>

          <View style={styles.form}>
            <Input
              label="Email"
              placeholder="Enter your email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError('');
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              icon="mail-outline"
              error={sent ? undefined : error}
              editable={!sent}
            />

            {sent ? (
              <>
                <Input label="Code" placeholder="Code from your email" value={code} onChangeText={(t) => { setCode(t.replace(/\s/g, '')); setError(''); }} keyboardType="number-pad" maxLength={10} icon="key-outline" />
                <Input label="New password" placeholder="At least 8 characters" value={newPassword} onChangeText={(t) => { setNewPassword(t); setError(''); }} secureTextEntry autoCapitalize="none" icon="lock-closed-outline" />
                <Input label="Confirm new password" placeholder="Type it again" value={confirm} onChangeText={(t) => { setConfirm(t); setError(''); }} secureTextEntry autoCapitalize="none" icon="lock-closed-outline" error={error} />
                <Button title="Change password" onPress={handleReset} loading={loading} fullWidth size="large" />
                <TouchableOpacity onPress={handleSubmit} disabled={loading} style={{ marginTop: Spacing.md, alignItems: 'center' }} accessibilityRole="button">
                  <Text style={{ color: Colors.primary, fontWeight: '600' }}>Send a new code</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Button
                title="Send Code"
                onPress={handleSubmit}
                loading={loading}
                fullWidth
                size="large"
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
  },
  backButton: {
    marginTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: 'bold',
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    marginTop: Spacing.lg,
  },
});