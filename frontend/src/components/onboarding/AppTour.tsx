import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../common';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { markTipSeen, tipSeen } from '../../utils/tips';

type Step = { icon: keyof typeof Ionicons.glyphMap; title: string; body: string };

const CUSTOMER_STEPS: Step[] = [
  { icon: 'search-outline', title: 'Find your stylist', body: 'Search by service, area or gender. Open a provider to see photos, reviews and prices.' },
  { icon: 'calendar-outline', title: 'Book a time', body: 'Pick a service and a free time slot. Some providers can come to you for a home visit.' },
  { icon: 'shield-checkmark-outline', title: 'Your money is safe', body: 'Top up your wallet and pay. We hold the money until your session is done, then release it to the provider.' },
  { icon: 'people-outline', title: 'Book for a group', body: 'Family, friends or colleagues? Go to Profile, then Group bookings, to book several people at once.' },
  { icon: 'help-circle-outline', title: 'Need help?', body: 'Message your provider from Messages, or open the Help Center in Profile any time.' },
];

const PROVIDER_STEPS: Step[] = [
  { icon: 'storefront-outline', title: 'Set up your profile', body: 'Add a photo, a short bio, your services and working hours. My Growth shows what is left to do.' },
  { icon: 'notifications-outline', title: 'Get bookings', body: 'Confirm or decline new requests quickly. Customers pick providers who reply fast.' },
  { icon: 'cash-outline', title: 'Get paid', body: 'After the session, mark it completed (allowed 15 minutes after it starts). Your money is released to your wallet, and you can withdraw to your bank.' },
  { icon: 'people-circle-outline', title: 'Staff and shop', body: 'Business accounts can add staff members. You can also sell products in your shop and buy stock from other providers.' },
  { icon: 'lock-closed-outline', title: 'Stay safe', body: 'Keep chats and payments inside iStylist so you are protected. Use Report if anything feels wrong.' },
];

const CREATOR_STEPS: Step[] = [
  { icon: 'camera-outline', title: 'Build your media kit', body: 'Add your Instagram, TikTok and YouTube links, follower counts and portfolio. Clients see it on your profile before they book.' },
  { icon: 'pricetags-outline', title: 'Sell your packages', body: 'Add services from the Content Creators category: videos, photography, event coverage, brand promotion, editing or monthly content. You set the price.' },
  { icon: 'checkmark-done-outline', title: 'Deliver and get approved', body: 'Clients send a brief when they book. Submit links to your finished work. When the client approves, your payment is released. Two revisions are included.' },
  { icon: 'cash-outline', title: 'Get paid', body: 'Approved work is paid into your wallet and you can withdraw to your bank. Complete KYC first to unlock withdrawals.' },
  { icon: 'bag-handle-outline', title: 'Shop and events', body: 'You can sell products in your shop. Events are a great place to be seen and to find coverage work.' },
  { icon: 'lock-closed-outline', title: 'Stay safe', body: 'Keep chats and payments inside iStylist so you are protected. Use Report if anything feels wrong.' },
];

interface Props {
  role: 'customer' | 'provider' | 'creator';
  /** Set to true to open it on demand (Settings). Otherwise it opens once, the first time. */
  open?: boolean;
  onClose?: () => void;
}

export function AppTour({ role, open, onClose }: Props) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const [i, setI] = useState(0);
  const steps = role === 'creator' ? CREATOR_STEPS : role === 'provider' ? PROVIDER_STEPS : CUSTOMER_STEPS;
  const id = `tour_${role}`;

  useEffect(() => {
    if (open === undefined && user?.auth_id) {
      tipSeen(user.auth_id, id).then((seen) => { if (!seen) setVisible(true); });
    }
  }, [user?.auth_id, id, open]);

  useEffect(() => { if (open) { setI(0); setVisible(true); } }, [open]);

  const close = () => {
    setVisible(false);
    markTipSeen(user?.auth_id, id);
    onClose?.();
  };

  const s = steps[i];
  const last = i === steps.length - 1;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.iconWrap, { backgroundColor: `${Colors.primary}18` }]}>
            <Ionicons name={s.icon} size={36} color={Colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{s.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{s.body}</Text>
          <View style={styles.dots}>
            {steps.map((_, n) => <View key={n} style={[styles.dot, { backgroundColor: n === i ? Colors.primary : colors.border }]} />)}
          </View>
          <Button title={last ? 'Got it' : 'Next'} onPress={() => (last ? close() : setI(i + 1))} fullWidth size="large" />
          {!last ? (
            <TouchableOpacity onPress={close} style={{ marginTop: 10 }} accessibilityRole="button">
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>Skip</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: Spacing.lg },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, alignItems: 'stretch' },
  iconWrap: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  title: { fontSize: FontSizes.xl, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: FontSizes.md, textAlign: 'center', marginTop: 8, marginBottom: Spacing.md, lineHeight: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: Spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
