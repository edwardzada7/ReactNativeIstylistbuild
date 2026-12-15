import React, { useState } from 'react';
import { AuthBanner, BuiltBy } from '../../src/components/branding';
import apiService from '../../src/services/api';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSizes, Spacing } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { BrandLogo } from '../../src/components/branding';
import { Button, Input } from '../../src/components/common';
import { useAuth } from '../../src/contexts/AuthContext';

export default function Signup() {
  const { colors: themeColors } = useTheme(); // the auth screens follow light, dark and auto night mode like the rest of the app
  const router = useRouter();
  const { signup } = useAuth();
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    username: '',
  });
  const [uStatus, setUStatus] = useState<{ available: boolean; reason?: string | null } | null>(null);
  const [role, setRole] = useState<'customer' | 'provider'>('customer');
  const [accountType, setAccountType] = useState<'individual' | 'business' | 'creator' | 'event_planner'>('individual');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<any>({});

  const validate = () => {
    const newErrors: any = {};

    if (formData.username.trim() && uStatus && !uStatus.available) {
      newErrors.username = uStatus.reason || 'Choose another username';
    }
    if (!formData.full_name) {
      newErrors.full_name = 'Full name is required';
    }

    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      if (role === 'provider' && accountType === 'business') {
        if (!businessName.trim()) {
          Alert.alert('Missing info', 'Enter your store / shop / business name.');
          return;
        }
        const check = await apiService.get<{ available: boolean }>('/providers/business-name-available', { params: { name: businessName.trim() } }).catch(() => ({ available: true }));
        if (!check.available) {
          Alert.alert('Name taken', 'Another provider already uses that business name. Please choose a different one.');
          return;
        }
      }
      const { needsVerification, user: newUser } = await signup({
        email: formData.email,
        password: formData.password,
        full_name: formData.full_name,
        username: formData.username.trim() || undefined,
        phone: formData.phone,
        role,
        account_type: role === 'provider' && accountType === 'business' ? 'business' : 'individual',
        provider_type: role === 'provider' && (accountType === 'creator' || accountType === 'event_planner') ? accountType : undefined,
        business_name: role === 'provider' && accountType === 'business' ? businessName.trim() : undefined,
      });

      if (needsVerification) {
        router.push({
          pathname: '/(auth)/verify-otp',
          params: { email: formData.email },
        });
      } else {
        if (newUser?.role === 'admin') {
          router.replace('/(admin)/feed-moderation');
        } else {
          router.replace(newUser?.role === 'provider' ? '/(provider)/dashboard' : '/(tabs)');
        }
      }
    } catch (error: any) {
      Alert.alert(
        'Signup Failed',
        error.message || error.response?.data?.detail || 'Something went wrong'
      );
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
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AuthBanner placement="signup" />
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={themeColors.text} />
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.logoWrap}>
              <BrandLogo size={88} />
            </View>
            <Text style={[styles.title, { color: themeColors.text }]}>Create Account</Text>
            <Text style={[styles.subtitle, { color: themeColors.textSecondary }]}>Join the iStylist community</Text>
          </View>

          <View style={styles.roleSelector}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'customer' && styles.roleButtonActive,
              ]}
              onPress={() => setRole('customer')}
              accessibilityRole="button"
              accessibilityLabel="Customer"
            >
              <Text
                style={[
                  styles.roleText,
                  role === 'customer' && styles.roleTextActive,
                ]}
              >
                Customer
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'provider' && styles.roleButtonActive,
              ]}
              onPress={() => setRole('provider')}
              accessibilityRole="button"
              accessibilityLabel="Service Provider"
            >
              <Text
                style={[
                  styles.roleText,
                  role === 'provider' && styles.roleTextActive,
                ]}
              >
                Service Provider
              </Text>
            </TouchableOpacity>
          </View>

          {role === 'provider' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 14, fontWeight: '600' }}>What best describes the services you offer?</Text>
              <Text style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>Choose the account type that best matches how you provide services on iStylist.</Text>
              <View style={styles.roleSelector}>
                {(['individual', 'business', 'creator', 'event_planner'] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.roleButton, accountType === t && styles.roleButtonActive]}
                    onPress={() => setAccountType(t)}
                    accessibilityRole="button"
                    accessibilityLabel={t === 'individual' ? 'Independent professional' : t === 'business' ? 'Business provider' : t === 'creator' ? 'Content creator' : 'Event planner'}
                  >
                    <Text style={[styles.roleText, accountType === t && styles.roleTextActive]}>{t === 'individual' ? 'Independent Professional' : t === 'business' ? 'Business' : t === 'creator' ? 'Content Creator' : 'Event Planner'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>
                {accountType === 'business' ? 'For salons, spas, beauty studios, fashion brands, boutiques, agencies and other businesses offering services through a business or team.' : accountType === 'event_planner' ? 'For independent event planners and event management companies that plan and coordinate weddings, parties and corporate events, with customised event quotes.' : accountType === 'creator' ? 'For photographers, videographers, editors, influencers and digital creators who showcase their work and accept bookings.' : 'For independent professionals, freelancers and self-employed service providers offering services under their own name.'}
              </Text>
            </View>
          )}

          {role === 'provider' && accountType === 'business' ? (
            <Input
              label="Store / shop / business name"
              placeholder="Shown to customers across iStylist"
              value={businessName}
              onChangeText={setBusinessName}
              icon="storefront-outline"
            />
          ) : null}

          <View style={styles.form}>
            <Input
              label="Full Name"
              placeholder="Enter your full name"
              value={formData.full_name}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, full_name: text }))}
              icon="person-outline"
              error={errors.full_name}
            />

            <Input
              label="@username (optional)"
              placeholder="@yourname"
              value={formData.username}
              onChangeText={(text) => {
                setFormData((prev) => ({ ...prev, username: text }));
                const n = text.trim().replace(/^@/, '').toLowerCase();
                if (!n) { setUStatus(null); return; }
                apiService.get<any>(`/username/available?name=${encodeURIComponent(n)}`).then((r: any) => setUStatus(r)).catch(() => setUStatus(null));
              }}
              autoCapitalize="none"
              icon="at-outline"
              error={uStatus && !uStatus.available ? (uStatus.reason || 'Not available') : undefined}
            />
            {uStatus?.available ? <Text style={{ color: '#16A34A', fontSize: 12, marginTop: -8, marginBottom: 8 }}>Available</Text> : null}

            <Input
              label="Email"
              placeholder="Enter your email"
              value={formData.email}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, email: text }))}
              keyboardType="email-address"
              autoCapitalize="none"
              icon="mail-outline"
              error={errors.email}
            />

            <Input
              label="Phone (Optional)"
              placeholder="Enter your phone number"
              value={formData.phone}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, phone: text }))}
              keyboardType="phone-pad"
              icon="call-outline"
            />

            <Input
              label="Password"
              placeholder="Create a password"
              value={formData.password}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, password: text }))}
              secureTextEntry
              icon="lock-closed-outline"
              error={errors.password}
            />

            <Input
              label="Confirm Password"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, confirmPassword: text }))}
              secureTextEntry
              icon="lock-closed-outline"
              error={errors.confirmPassword}
            />

            <Text style={styles.consentText}>
              By creating an account you agree to our{' '}
              <Text
                style={styles.consentLink}
                onPress={() => router.push('/settings/terms')}
                accessibilityRole="link"
                accessibilityLabel="Terms of Service"
              >
                Terms of Service
              </Text>{' '}
              and{' '}
              <Text
                style={styles.consentLink}
                onPress={() => router.push('/settings/privacy')}
                accessibilityRole="link"
                accessibilityLabel="Privacy Policy"
              >
                Privacy Policy
              </Text>
              . There is no tolerance for objectionable content or abusive behaviour; you can report or block anyone in the app.
            </Text>

            <Button
              title="Sign Up"
              onPress={handleSignup}
              loading={loading}
              fullWidth
              size="large"
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Sign In"
            >
              <Text style={styles.footerLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
          <BuiltBy />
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
  },
  backButton: {
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  header: {
    marginBottom: Spacing.lg,
    alignItems: 'center',
  },
  logoWrap: {
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSizes.xxxl,
    fontWeight: 'bold',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: FontSizes.lg,
    color: Colors.textSecondary,
  },
  roleSelector: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  roleButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  roleButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: `${Colors.primary}20`,
  },
  roleText: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  roleTextActive: {
    color: Colors.primary,
  },
  form: {
    marginBottom: Spacing.lg,
  },
  consentText: {
    fontSize: FontSizes.xs,
    lineHeight: 18,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  consentLink: {
    color: Colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  footerText: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
  },
  footerLink: {
    fontSize: FontSizes.md,
    color: Colors.primary,
    fontWeight: '600',
  },
});