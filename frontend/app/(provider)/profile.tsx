import React, { useCallback, useEffect, useState } from 'react';
import { LearnCard } from '../../src/components/onboarding/LearnCard';
import { BuiltBy } from '../../src/components/branding';
import { joinedLabel } from '../../src/utils/serverTime';
import { UsernameCard } from '../../src/components/profile/UsernameCard';
import { SeasonPicker } from '../../src/components/season/SeasonPicker';
import { useFocusEffect } from 'expo-router';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, FlatList, Image as RNImage, ActivityIndicator, Switch, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { providerService } from '../../src/services/provider.service';
import { feedService } from '../../src/services/feed.service';
import { resolveCurrentLocation, resolveArea, areaFields, saveMyLocation, errText, ServiceArea } from '../../src/services/location.service';
import { AreaPickerModal } from '../../src/components/common/AreaPickerModal';
import { supabase } from '../../src/lib/supabase';
import { Provider, Post, Review } from '../../src/types';
import apiService from '../../src/services/api';
import { peopleService } from '../../src/services/people.service';
import { withCacheBuster, bumpAvatarVersion } from '../../src/utils/display';
import { queryClient } from '../_layout';
import { ProfileAvatar, RatingStars } from '../../src/components/common';

export default function ProviderProfile() {
  const router = useRouter();
  const { user, logout, refreshUser, updateUser } = useAuth();
  const { colors, isDark, toggleTheme, auto, setAuto } = useTheme();
  const [profile, setProfile] = useState<Provider | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'detecting' | 'updated' | 'permission-required' | 'unavailable'>('idle');
  const [locationLabel, setLocationLabel] = useState('');
  const { pickArea } = useLocalSearchParams<{ pickArea?: string }>();
  const [areaPickerOpen, setAreaPickerOpen] = useState(false);
  useEffect(() => {
    if (pickArea) setAreaPickerOpen(true);
  }, [pickArea]);
  const [radiusKm, setRadiusKm] = useState('');
  const [feePerKm, setFeePerKm] = useState('');
  const [rangeSaving, setRangeSaving] = useState(false);

  useEffect(() => {
    if (!user?.auth_id) return;
    supabase.from('stylists').select('travel_radius_km, travel_fee_per_km').eq('auth_id', user.auth_id).single().then(({ data }) => {
      if (data) {
        setRadiusKm(data.travel_radius_km != null ? String(data.travel_radius_km) : '');
        setFeePerKm(data.travel_fee_per_km != null ? String(data.travel_fee_per_km) : '');
      }
    });
  }, [user?.auth_id]);

  const [flatRateCount, setFlatRateCount] = useState<number | null>(null);
  useFocusEffect(useCallback(() => {
    apiService.get<any>('/travel-rates/mine').then((r) => setFlatRateCount(Array.isArray(r) ? r.length : null)).catch(() => {});
  }, []));

  const saveHomeServiceRange = async () => {
    if (!user?.auth_id) return;
    const radius = radiusKm.trim() === '' ? null : Number(radiusKm);
    const fee = feePerKm.trim() === '' ? null : Number(feePerKm);
    if ((radius !== null && !(radius >= 0 && radius <= 200)) || (fee !== null && !(fee >= 0))) {
      Alert.alert('Check the numbers', 'Enter a range between 0 and 200 km and a fee of 0 or more.');
      return;
    }
    setRangeSaving(true);
    let failed = false;
    try { await apiService.put('/me/travel-range', { travel_radius_km: radius, travel_fee_per_km: fee }); } catch { failed = true; }
    setRangeSaving(false);
    Alert.alert(failed ? 'Could not save' : 'Saved', failed ? 'Please try again.' : 'Your home service range has been updated.');
  };
  const [accountType, setAccountType] = useState<'individual' | 'business' | 'creator'>('individual');
  const [kycStatus, setKycStatus] = useState<'not_submitted' | 'pending' | 'verified' | 'rejected'>('not_submitted');

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await providerService.getProviderFullProfile(user.id);
      setProfile(data);
      const nextLocation = data.location_address || data.location || '';
      setLocationLabel(nextLocation);
      setLocationStatus(nextLocation ? 'updated' : 'idle');
      const profileAvatarUri = data.avatarUrl || data.user?.avatarUrl || data.profileImage || data.user?.profileImage || data.profile_image_url || data.avatar;
      if (profileAvatarUri) {
        setAvatarUrl(withCacheBuster(profileAvatarUri));
      }
    } catch (err) {
      console.error('[provider-profile-tab] failed to load', err);
    }
  }, [user?.id]);

  const loadPosts = useCallback(async () => {
    if (!user?.id) return;
    setLoadingPosts(true);
    try {
      const response = await feedService.getFeed({ page: 1, per_page: 100 });
      console.log('[provider-profile] user.id:', user.id, 'user.auth_id:', user.auth_id);
      console.log('[provider-profile] total posts from API:', response.data?.length);
      // Filter posts by this provider - try multiple possible fields
      const providerPosts = (response.data || []).filter(
        (post: Post) => {
          const matches = 
            post.provider_auth_id === user.auth_id ||
            post.provider?.id === user.id ||
            post.user_id === user.auth_id ||
            post.provider?.auth_id === user.auth_id;
          if (matches) {
            console.log('[provider-profile] matched post:', post.id, 'provider_auth_id:', post.provider_auth_id, 'provider.id:', post.provider?.id);
          }
          return matches;
        }
      );
      console.log('[provider-profile] filtered posts:', providerPosts.length);
      setPosts(providerPosts);
    } catch (err) {
      console.error('[provider-profile] failed to load posts', err);
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }, [user?.id, user?.auth_id]);

  const loadReviews = useCallback(async () => {
    if (!user?.id) return;
    setReviews(await providerService.getProviderReviews(user.id));
  }, [user?.id]);

  useEffect(() => {
    setAvatarUrl(withCacheBuster(user?.avatarUrl || user?.profileImage || user?.profile_image_url || user?.avatar));
    const nextLocation = user?.location_address || [user?.city, user?.state, user?.country].filter(Boolean).join(', ') || '';
    setLocationLabel(nextLocation);
    setLocationStatus(nextLocation ? 'updated' : 'idle');
    loadProfile();
    loadPosts();
    loadReviews();
    loadAccountType();
    loadKycStatus();
  }, [loadProfile, loadPosts, loadReviews, user?.id, user?.profile_image_url, user?.avatar, user?.location_address, user?.city, user?.state, user?.country]);

  useFocusEffect(
    useCallback(() => {
      const refreshProfileData = async () => {
        if (!user?.auth_id) return;
        try {
          const { data, error } = await supabase
            .from('stylists')
            .select('profile_image_url, location_address, latitude, longitude')
            .eq('auth_id', user.auth_id)
            .single();
          if (!error && data) {
            updateUser({
              profile_image_url: data.profile_image_url,
              location_address: data.location_address,
              latitude: data.latitude,
              longitude: data.longitude,
            });
          }
        } catch (err) {
          console.error('[provider-profile] failed to refresh profile data', err);
        }
      };
      refreshProfileData();
    }, [user?.auth_id, updateUser])
  );

  const handlePickAvatar = async (source: 'camera' | 'library') => {
    if (!user?.auth_id) return;

    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (permission.status !== 'granted') {
        Alert.alert('Permission required', 'Please allow access to your photos to update your profile image.');
        return;
      }

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.8, mediaTypes: ['images'] })
          : await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, quality: 0.8, mediaTypes: ['images'] });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const response = await fetch(asset.uri);
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength > 2 * 1024 * 1024) {
        Alert.alert('Image too large', 'Please choose an image smaller than 2 MB.');
        return;
      }
      const mimeType = 'image/jpeg';
      const path = `providers/${user.auth_id}/profile-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage.from('profile-images').upload(path, arrayBuffer, {
        contentType: mimeType,
        upsert: true,
      });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from('profile-images').getPublicUrl(path);
      const publicUrl = publicUrlData.publicUrl;

      const { error: updateError } = await supabase.from('stylists').update({ profile_image_url: publicUrl }).eq('auth_id', user.auth_id);
      if (updateError) throw updateError;
      await apiService.put(`/users/${user.id}`, { profile_image_url: publicUrl });

      const refreshedUrl = withCacheBuster(publicUrl, bumpAvatarVersion()) as string;
      peopleService.invalidate(user.auth_id);
      setAvatarUrl(refreshedUrl);
      updateUser({ profile_image_url: refreshedUrl, avatar: refreshedUrl });
        await queryClient.invalidateQueries({ queryKey: ['currentUser'] });
        await queryClient.invalidateQueries({ queryKey: ['providers'] });
        await queryClient.invalidateQueries({ queryKey: ['featuredProviders'] });
        await queryClient.invalidateQueries({ queryKey: ['conversations'] });
        await queryClient.invalidateQueries({ queryKey: ['providerProfile', String(user.id)] });
      await refreshUser();
      updateUser({ profile_image_url: refreshedUrl, avatar: refreshedUrl });
      Alert.alert('Success', 'Your profile image has been updated.');
    } catch (err) {
      console.error('[provider-avatar] upload failed', err);
      Alert.alert('Upload failed', 'Could not update your profile image right now.');
    }
  };

  const handleAvatarPress = () => {
    Alert.alert('Profile photo', 'Choose how you want to update your profile image.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Take Photo', onPress: () => handlePickAvatar('camera') },
      { text: 'Choose from Gallery', onPress: () => handlePickAvatar('library') },
    ]);
  };

  const handlePickArea = async (area: ServiceArea) => {
    if (!user?.auth_id) return;
    try {
      const patch = {
        ...areaFields(area),
        location_address: `${area.name}, ${area.city}`,
        latitude: area.latitude,
        longitude: area.longitude,
      };
      await saveMyLocation(patch);
      updateUser(patch as any);
      setLocationLabel(`${area.name}, ${area.city}`);
      setLocationStatus('updated');
      try { await refreshUser(); } catch { /* saved already; refresh is best-effort */ }
      Alert.alert('Area saved', `Your area is now ${area.name}.`);
    } catch (err) {
      console.error('[profile-area] save failed', err);
      Alert.alert('Could not save', `We could not save your area right now. Please try again.\n\n${errText(err)}`);
    }
  };

  const handleDetectLocation = async () => {
    if (!user?.auth_id) return;

    setLocationLoading(true);
    setLocationStatus('detecting');
    try {
      const result = await resolveCurrentLocation();
      if (!result.success) {
        setLocationStatus(result.error === 'permission-denied' ? 'permission-required' : 'unavailable');
        setLocationLabel('');
        Alert.alert('Location unavailable', result.message || 'We could not determine your location right now.');
        return;
      }

      const area = await resolveArea(result.latitude as number, result.longitude as number);
      if (!area) Alert.alert('Not in our area yet', "iStylist is starting in Lagos. We've saved your location and will tell you when we reach you.");
      const nextLocationLabel = result.location_address || 'Location updated';
      setLocationLabel(nextLocationLabel);
      await saveMyLocation({
        location_address: result.location_address || null,
        latitude: result.latitude ?? null,
        longitude: result.longitude ?? null,
        ...(area ? areaFields(area) : {}),
      });

      updateUser({
        location_address: result.location_address || null,
        latitude: result.latitude ?? null,
        longitude: result.longitude ?? null,
        ...(area ? areaFields(area) : {}),
      } as any);
      try { await refreshUser(); await loadProfile(); } catch { /* saved already; refresh is best-effort */ }
      setLocationStatus('updated');
      Alert.alert('Location updated', 'Your current location has been saved to your profile.');
    } catch (err) {
      console.error('[provider-location] detect failed', err);
      setLocationStatus('unavailable');
      Alert.alert('Location unavailable', `We found you, but could not save your location right now. Please try again.\n\n${errText(err)}`);
    } finally {
      setLocationLoading(false);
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
            console.error('[provider-profile] logout failed', err);
          } finally {
            router.replace('/(auth)/login');
          }
        },
      },
    ]);
  };

  const loadAccountType = async () => {
    if (!user?.auth_id) return;
    try {
      const res = await apiService.get<{ account_type?: string; provider_type?: string }>('/me/account-type');
      setAccountType(res?.provider_type === 'creator' ? 'creator' : res?.account_type === 'business' ? 'business' : 'individual');
    } catch (err) {
      console.error('[provider-profile] failed to load account type', err);
    }
  };

  const loadKycStatus = async () => {
    if (!user?.auth_id) return;
    try {
      const res = await apiService.get<{ status: string }>(`/kyc/me?auth_id=${encodeURIComponent(user.auth_id)}`);
      setKycStatus((res?.status as 'not_submitted' | 'pending' | 'verified' | 'rejected') || 'not_submitted');
    } catch (err) {
      console.error('[provider-profile] failed to load KYC status', err);
    }
  };

  const averageRating = Number(profile?.rating || profile?.avgRating || 0).toFixed(1);
  const reviewCount = profile?.ratingCount ?? profile?.reviewsCount ?? profile?.review_count ?? 0;
  const isKycVerified = profile?.isVerified === true || profile?.isKycVerified === true || profile?.user?.isKycVerified === true || profile?.is_verified === true || kycStatus === 'verified';

  const menuItems = [
    { icon: 'shield-checkmark-outline', label: 'Safety & emergency contact', onPress: () => router.push('/settings/safety' as any) },
    { icon: 'heart-outline', label: 'Saved Providers', onPress: () => router.push('/favorites' as any) },
    { icon: 'ban-outline', label: 'Blocked Users', onPress: () => router.push('/settings/blocked-users' as any) },
    { icon: 'images-outline', label: 'Portfolio & location', onPress: () => router.push('/(provider)/public-profile' as any) },
    { icon: 'cut-outline', label: 'My Services', onPress: () => router.push('/(provider)/services') },
    { icon: 'time-outline', label: 'Availability', onPress: () => router.push('/(provider)/availability') },
    { icon: 'calendar-outline', label: 'Bookings', onPress: () => router.push('/(provider)/bookings') },
    { icon: 'star-outline', label: 'Reviews', onPress: () => router.push('/(provider)/reviews') },
    { icon: 'ticket-outline', label: 'My Tickets', onPress: () => router.push('/events/tickets' as any) },
    { icon: 'calendar-outline', label: 'Events', onPress: () => router.push('/events' as any) },
    { icon: 'scan-outline', label: 'Ticket Scanner (event staff)', onPress: () => router.push('/events/scanner' as any) },
    {
      icon: 'wallet-outline',
      label: 'Wallet',
      onPress: () => router.push('/(provider)/wallet'),
    },
    { icon: 'trending-up-outline', label: 'Referral Earnings', onPress: () => router.push('/(provider)/referral-earnings' as any) },
    { icon: 'shield-checkmark-outline', label: 'KYC Verification', onPress: () => router.push('/(provider)/kyc') },
    { icon: 'ribbon-outline', label: 'Verify Your Certificate', onPress: () => router.push('/(provider)/certificate' as any) },
    { icon: 'settings-outline', label: 'Settings', onPress: () => router.push('/settings') },
    { icon: 'help-circle-outline', label: 'Help Center', onPress: () => router.push('/settings/help') },
  ];

  const appearanceItems = [
    { 
      icon: 'moon-outline', 
      label: 'Dark Mode', 
      onPress: () => {}, 
      isToggle: true, 
      value: isDark,
      onToggle: toggleTheme 
    },
    {
      icon: 'time-outline',
      label: 'Auto (dark at night)',
      onPress: () => {},
      isToggle: true,
      value: auto,
      onToggle: setAuto,
    },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.backHeader}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.backHeaderTitle, { color: colors.text }]}>Profile</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <LearnCard role="provider" />
        <View style={styles.profileHeader}>
          <TouchableOpacity onPress={handleAvatarPress} accessibilityRole="button" accessibilityLabel="Update profile image">
            <View style={[styles.avatarContainer, { backgroundColor: colors.surface, overflow: 'visible' }]}>
              <ProfileAvatar uri={avatarUrl} size={88} type="provider" self />
            </View>
          </TouchableOpacity>
          <View style={styles.profileNameRow}>
            <Text style={[styles.userName, { color: colors.text }]}>{user?.full_name || profile?.business_name || 'Provider'}</Text>
            {isKycVerified && <Ionicons name="checkmark-circle" size={18} color={colors.info} />}
          </View>
          <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user?.email}</Text>
          <View style={[styles.badge, { backgroundColor: `${colors.primary}20` }]}>
            <Ionicons name="briefcase" size={14} color={colors.primary} />
            <Text style={[styles.badgeText, { color: colors.primary }]}>Service Provider</Text>
          </View>
        </View>

        <View style={[styles.locationCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Location</Text>
          <Text style={[styles.locationSummary, { color: colors.textSecondary }]} numberOfLines={2}>
            {locationLabel || 'Location not provided'}
          </Text>
          <Text style={[styles.locationStatusText, { color: colors.textSecondary }]}>
            {locationLoading
              ? 'Detecting location...'
              : locationStatus === 'updated'
                ? 'Location updated'
                : locationStatus === 'permission-required'
                  ? 'Permission required'
                  : locationStatus === 'unavailable'
                    ? 'Unable to determine location'
                    : 'Use your current location to add it to your profile'}
          </Text>
          <TouchableOpacity style={[styles.locationButton, { borderColor: colors.primary }]} onPress={handleDetectLocation} disabled={locationLoading}>
            {locationLoading ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="locate-outline" size={18} color={colors.primary} />}
            <Text style={[styles.locationButtonText, { color: colors.primary }]}>{locationLoading ? 'Detecting...' : locationStatus === 'permission-required' || locationStatus === 'unavailable' ? 'Retry' : 'Use My Current Location'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="choose-area" style={[styles.locationButton, { borderColor: colors.border, marginTop: 8 }]} onPress={() => setAreaPickerOpen(true)} accessibilityRole="button">
            <Ionicons name="map-outline" size={18} color={colors.text} />
            <Text style={[styles.locationButtonText, { color: colors.text }]}>{user?.area_id ? 'Change my area' : 'Choose my area'}</Text>
          </TouchableOpacity>
          <AreaPickerModal visible={areaPickerOpen} onClose={() => setAreaPickerOpen(false)} onSelect={handlePickArea} selectedId={(user as any)?.area_id ?? null} />
        </View>

        <View style={[styles.locationCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Home Service Range</Text>
          <Text style={[styles.locationSummary, { color: colors.textSecondary }]}>How far you will travel to clients. Leave blank if you don't do home visits.</Text>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>How far will you travel? (km)</Text>
          <TextInput testID="travel-radius" style={[styles.rangeInput, { color: colors.text, borderColor: colors.border }]} value={radiusKm} onChangeText={setRadiusKm} keyboardType="decimal-pad" placeholder="Range in km, e.g. 15" placeholderTextColor={colors.textSecondary} />
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Travel fee per km (₦, optional)</Text>
          <TextInput testID="travel-fee" style={[styles.rangeInput, { color: colors.text, borderColor: colors.border }]} value={feePerKm} onChangeText={setFeePerKm} keyboardType="decimal-pad" placeholder="Travel fee per km (optional)" placeholderTextColor={colors.textSecondary} />
          <TouchableOpacity style={[styles.locationButton, { borderColor: colors.primary }]} onPress={saveHomeServiceRange} disabled={rangeSaving} accessibilityRole="button">
            {rangeSaving ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="car-outline" size={18} color={colors.primary} />}
            <Text style={[styles.locationButtonText, { color: colors.primary }]}>Save range</Text>
          </TouchableOpacity>
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 14 }} />
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Flat-rate travel destinations</Text>
          <Text style={[styles.locationSummary, { color: colors.textSecondary }]}>Set a fixed travel fee for places you travel to, for example Lagos ₦800 or Abuja ₦1,500. Customers pick one when they book a home visit.</Text>
          {flatRateCount !== null ? <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>{flatRateCount === 0 ? 'No destinations added yet.' : `${flatRateCount} destination${flatRateCount === 1 ? '' : 's'} added.`}</Text> : null}
          <TouchableOpacity testID="flat-rate-travel" style={[styles.locationButton, { borderColor: colors.primary }]} onPress={() => router.push('/(provider)/travel-rates' as any)} accessibilityRole="button">
            <Ionicons name="location-outline" size={18} color={colors.primary} />
            <Text style={[styles.locationButtonText, { color: colors.primary }]}>Manage flat-rate destinations</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.statsContainer, { backgroundColor: colors.surface }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{averageRating}</Text>
            <RatingStars rating={Number(averageRating)} count={null} size={11} testID="provider-own-rating-stars" />
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Rating</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border, height: 40 }]} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push('/(provider)/reviews')}
            accessibilityRole="button"
            accessibilityLabel="View reviews"
          >
            <Text style={[styles.statValue, { color: colors.text }]}>{reviewCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Reviews</Text>
          </TouchableOpacity>
          <View style={[styles.statDivider, { backgroundColor: colors.border, height: 40 }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{profile?.services.length ?? 0}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Services</Text>
          </View>
        </View>

        {/* Account Type Section */}
        <View style={[styles.menuItems, { backgroundColor: colors.surface }]}>
          <View style={[styles.menuItem, { borderBottomColor: colors.border }]}>
            <View style={styles.menuItemLeft}>
              <Ionicons name="business-outline" size={22} color={colors.text} />
              <Text style={[styles.menuItemLabel, { color: colors.text }]}>Account Type</Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{accountType === 'creator' ? 'Content Creator' : accountType === 'business' ? 'Business' : 'Independent Professional'}</Text>
          </View>
          <View style={[styles.menuItem, { borderBottomColor: colors.border }]}>
            <View style={styles.menuItemLeft}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.text} />
              <Text style={[styles.menuItemLabel, { color: colors.text }]}>KYC Status</Text>
            </View>
            <View style={[
              styles.kycBadge,
              {
                backgroundColor: kycStatus === 'verified' ? `${colors.success}20` :
                               kycStatus === 'pending' ? `${colors.warning}20` :
                               kycStatus === 'rejected' ? `${colors.error}20` : `${colors.textMuted}20`,
                borderColor: kycStatus === 'verified' ? colors.success :
                              kycStatus === 'pending' ? colors.warning :
                              kycStatus === 'rejected' ? colors.error : colors.textMuted
              }
            ]}>
              <Text style={[
                styles.kycBadgeText,
                { color: kycStatus === 'verified' ? colors.success :
                        kycStatus === 'pending' ? colors.warning :
                        kycStatus === 'rejected' ? colors.error : colors.textMuted }
              ]}>
                {kycStatus === 'not_submitted' ? 'Not Submitted' :
                 kycStatus === 'pending' ? 'Pending' :
                 kycStatus === 'verified' ? 'Verified' : 'Rejected'}
              </Text>
            </View>
          </View>
        </View>

        {/* Posts Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Posts</Text>
        </View>
        {loadingPosts ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.emptyPosts}>
            <Ionicons name="images-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No posts yet</Text>
          </View>
        ) : (
          <FlatList
            data={posts}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.postCard, { backgroundColor: colors.surface }]}
                accessibilityRole="button"
                accessibilityLabel="View post"
              >
                {item.image_url && (
                  <RNImage source={{ uri: item.image_url }} style={styles.postImage} />
                )}
                <View style={styles.postMeta}>
                  <Ionicons name="heart" size={14} color={colors.error} />
                  <Text style={[styles.postMetaText, { color: colors.textSecondary }]}>{item.likes_count || 0}</Text>
                </View>
              </TouchableOpacity>
            )}
            contentContainerStyle={styles.postsList}
          />
        )}

        {/* Appearance Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
        </View>
        <View style={[styles.menuItems, { backgroundColor: colors.surface }]}>
          {appearanceItems.map((item) => (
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
              {item.isToggle ? (
                <Switch
                  value={item.value}
                  onValueChange={item.onToggle}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={item.value ? colors.primary : colors.textMuted}
                />
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.menuItems, { backgroundColor: colors.surface }]}>
          {menuItems.map((item) => (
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

        <SeasonPicker />

        <UsernameCard />
        {joinedLabel((user as any)?.created_at) ? <Text style={{ color: colors.textSecondary, textAlign: 'center', marginBottom: 12 }}>{joinedLabel((user as any)?.created_at)}</Text> : null}
        <TouchableOpacity
          style={[styles.logoutButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={handleLogout}
          accessibilityRole="button"
          accessibilityLabel="Logout"
        >
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>Logout</Text>
        </TouchableOpacity>
        <BuiltBy color={(colors as any).textSecondary} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: Spacing.xl },
  backHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backHeaderTitle: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  profileHeader: { alignItems: 'center', paddingVertical: Spacing.xl, paddingHorizontal: Spacing.lg },
  profileNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatarContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 88,
    height: 88,
  },
  userName: { fontSize: FontSizes.xl, fontWeight: 'bold', marginBottom: 4 },
  userEmail: { fontSize: FontSizes.md },
  locationCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: Spacing.sm,
  },
  rangeInput: { borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, height: 44, marginTop: Spacing.sm },
  locationButtonText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  locationSummary: {
    fontSize: FontSizes.md,
    marginTop: Spacing.xs,
    fontWeight: '600',
  },
  locationStatusText: {
    fontSize: FontSizes.sm,
    marginTop: Spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  badgeText: { fontSize: FontSizes.xs, fontWeight: '600' },
  statsContainer: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1 },
  statValue: { fontSize: FontSizes.xl, fontWeight: 'bold', marginBottom: 4 },
  statLabel: { fontSize: FontSizes.sm },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '700' },
  addPostButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  emptyPosts: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  emptyText: { fontSize: FontSizes.sm, marginTop: Spacing.sm },
  postsList: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  postCard: {
    width: 120,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  postImage: { width: '100%', height: 120 },
  postMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  postMetaText: { fontSize: FontSizes.xs },
  menuItems: {
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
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
  fieldLabel: { fontSize: FontSizes.sm, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  accountTypeRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  accountTypeButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  accountTypeText: { fontSize: FontSizes.xs, fontWeight: '600' },
  kycBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  kycBadgeText: { fontSize: FontSizes.xs, fontWeight: '600' },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  logoutText: { fontSize: FontSizes.md, fontWeight: '600' },
});
