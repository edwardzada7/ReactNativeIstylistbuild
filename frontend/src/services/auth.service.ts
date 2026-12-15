import { supabase } from '../lib/supabase';
import apiService from './api';
import { User } from '../types';

// UI shows 'provider'; the production `users` table stores 'stylist'.
const ROLE_TO_BACKEND: Record<string, string> = {
  provider: 'stylist',
  customer: 'customer',
};
const ROLE_FROM_BACKEND: Record<string, 'customer' | 'provider' | 'admin'> = {
  stylist: 'provider',
  provider: 'provider', // defensive: some accounts may already store 'provider' literally
  customer: 'customer',
  user: 'customer',
  admin: 'admin',
};

export function mapProfile(raw: any): User {
  return {
    id: String(raw?.id ?? ''),
    auth_id: raw?.auth_id ?? '',
    email: raw?.email ?? '',
    full_name: raw?.name ?? raw?.full_name ?? '',
    name: raw?.name,
    phone: raw?.phone ?? undefined,
    role: ROLE_FROM_BACKEND[raw?.role] || 'customer',
    role_raw: raw?.role,
    is_verified: !!raw?.phone_verified,
    phone_verified: raw?.phone_verified,
    profile_completed: raw?.profile_completed,
    country: raw?.country,
    city: raw?.city,
    area_id: raw?.area_id ?? null,
    country_code: raw?.country_code ?? undefined,
    region: raw?.region ?? undefined,
    state: raw?.state,
    address: raw?.address || raw?.location || raw?.location_address || undefined,
    location: raw?.location || raw?.address || raw?.location_address || undefined,
    location_address: raw?.location_address || raw?.address || raw?.location || undefined,
    latitude: raw?.latitude != null ? Number(raw.latitude) : undefined,
    longitude: raw?.longitude != null ? Number(raw.longitude) : undefined,
    gender: raw?.gender,
    avatar: raw?.avatar || raw?.profile_image_url || raw?.photo_url || undefined,
    profile_image_url: raw?.profile_image_url || raw?.avatar || raw?.photo_url || undefined,
    displayName: raw?.displayName || raw?.name || raw?.full_name,
    account_type: raw?.account_type,
    created_at: raw?.created_at,
    updated_at: raw?.updated_at,
  };
}

// Ensures a provider always has a matching `stylists` row (needed for
// Portfolio, since stylists.portfolio is the official field per the Phase 3
// backend audit). RLS-verified: a provider can insert/upsert their own row
// (auth.uid() = auth_id on the new row). `ignoreDuplicates: true` makes
// this a pure "create if missing" - it will NEVER touch an existing row's
// portfolio/bio/rating on subsequent logins.
async function ensureStylistRow(userId: string, authId: string, accountType: string = 'individual', businessName?: string, providerKind?: string) {
  try {
    const { error } = await supabase
      .from('stylists')
      .upsert({ user_id: Number(userId), auth_id: authId, provider_type: providerKind === 'creator' || providerKind === 'event_planner' ? providerKind : accountType === 'business' ? 'business' : 'individual', ...(accountType === 'business' && businessName ? { business_name: businessName } : {}) }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (error) console.warn('[ensureStylistRow] upsert failed:', error.message);
  } catch (err) {
    console.warn('[ensureStylistRow] unexpected error:', err);
  }
}

export const authService = {
  /**
   * Fetches the business-API profile for a Supabase auth user, creating it
   * on first login/signup if it doesn't exist yet (production API returns
   * 404 in that case).
   */
  async ensureProfile(authUser: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, any>;
  }): Promise<User> {
    try {
      const profile = await apiService.get(`/users/by-auth/${authUser.id}`);
      const mapped = mapProfile(profile);
      if (mapped.role === 'provider') await ensureStylistRow(mapped.id, authUser.id);
      return mapped;
    } catch (err: any) {
      if (err?.response?.status === 410) {
        // Soft-deleted account: the sign-in itself worked, so close the session and say why.
        await supabase.auth.signOut().catch(() => undefined);
        const gone: any = new Error('This account has been deleted. Contact support@istylist.online if this is a mistake.');
        gone.friendlyMessage = gone.message;
        throw gone;
      }
      if (err?.response?.status !== 404) throw err;

      const meta = authUser.user_metadata || {};
      const backendRole = ROLE_TO_BACKEND[meta.role] || meta.role || 'customer';
      const created = await apiService.post('/users', {
        auth_id: authUser.id,
        name: meta.full_name || authUser.email?.split('@')[0] || 'User',
        email: authUser.email,
        phone: meta.phone || undefined,
        role: backendRole,
        account_type: meta.account_type === 'business' ? 'business' : 'individual',
      });
      if (meta.username) await apiService.post('/username/claim', { username: meta.username }).catch(() => undefined);
      const mapped = mapProfile(created);
      if (mapped.role === 'provider') {
        await ensureStylistRow(mapped.id, authUser.id, meta.account_type, meta.business_name, meta.provider_type);
        // Content Creator is a provider type; KYC stays on the individual form.
        if (meta.provider_type === 'creator' || meta.provider_type === 'event_planner') await apiService.put('/me/account-type', { account_type: meta.provider_type }).catch(() => undefined);
      }
      return mapped;
    }
  },

  // Login
  async login({ email, password }: { email: string; password: string }) {
    // @username sign-in: the server finds the account and returns a session
    if (!email.includes('@') || email.startsWith('@')) {
      const r: any = await apiService.post('/username/login', { identifier: email, password });
      const { data: sess, error: sErr } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
      if (sErr) throw sErr;
      return sess;
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  // Signup - stores full_name/phone/role in Supabase user_metadata so the
  // profile can be created later (immediately, or after OTP verification)
  // without needing to re-collect the form data.
  async signup({
    email,
    password,
    full_name,
    phone,
    role,
    account_type,
    business_name,
    provider_type,
    username,
  }: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    role: string;
    account_type?: 'individual' | 'business';
    business_name?: string;
    provider_type?: 'creator' | 'event_planner';
    username?: string;
  }) {
    // The server creates the account and emails the confirmation code itself. Supabase's built-in
    // mailer fails with "Error sending confirmation email" (500) and often never delivers.
    await apiService.post('/auth/signup', {
      email: email.trim(),
      password,
      full_name,
      phone: phone || undefined,
      username: username ? username.trim().replace(/^@/, '').toLowerCase() : undefined,
      role,
      account_type: role === 'provider' ? account_type || 'individual' : 'individual',
      business_name: business_name || undefined,
      provider_type: role === 'provider' && (provider_type === 'creator' || provider_type === 'event_planner') ? provider_type : undefined,
    });
    return { session: null, user: null }; // always needs the emailed code
  },

  // Verify OTP (email confirmation code sent on signup). The code may be a signup or a
  // magic-link style token (when it was re-sent), so accept either.
  async verifyOTP({ email, code }: { email: string; code: string }) {
    let lastError: any;
    for (const type of ['signup', 'email', 'magiclink'] as const) {
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type });
      if (!error) return data;
      lastError = error;
    }
    throw lastError;
  },

  // Resend signup confirmation code (sent by our server, not Supabase's mailer)
  async resendOTP(email: string) {
    await apiService.post('/auth/resend-code', { email: email.trim() });
  },

  // Forgot Password - sends a Supabase recovery email
  async forgotPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  },

  // Verify a password-recovery OTP and set a new password
  async resetPassword(email: string, code: string, newPassword: string) {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'recovery',
    });
    if (verifyError) throw verifyError;

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) throw updateError;
  },

  // Change password while already logged in (re-verifies the current
  // password via a real sign-in call first, then updates via Supabase's
  // own supabase.auth.updateUser - same underlying call resetPassword()
  // already uses below, just without the OTP step since the user is
  // already authenticated). No new/custom backend endpoint involved.
  async changePassword(email: string, currentPassword: string, newPassword: string) {
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) throw verifyError;

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) throw updateError;
  },

  // Get current Supabase session
  async getSession() {
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  // Logout
  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};
