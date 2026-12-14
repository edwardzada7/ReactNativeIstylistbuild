import React, { useEffect, useState } from 'react';
import { Modal, Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { measureTourTarget, Rect } from './tourTargets';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../common';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { markTipSeen, tipSeen } from '../../utils/tips';
import { TOURS } from '../../content/tourContent';
import TourScene from './TourScene';
import { consumeTour, onTourRequest } from './tourBus';

// Voice is optional: it needs the expo-speech package. Without it the speaker button is simply hidden.
let Speech: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Speech = require('expo-speech');
} catch {
  Speech = null;
}

// Skipped without "Don't show again": hidden until the app is next opened.
const snoozed = new Set<string>();
// Ticked "Don't show again" (or finished): remembered at once in memory, so it can never reopen while the app is running,
// and saved to the device as well as the account, so a changed account id can't bring it back.
const dismissedNow = new Set<string>();
const deviceKey = (group: string) => `@istylist_tour_never_${group}`;

type StepTarget = { tab?: number; key?: string; label: string };
export type Step = { scene: string; title: string; body: string; say: string; target?: StepTarget };

// Which real button each step points at: a bottom tab (0-4, left to right) or a registered on-screen target.
// Steps with no entry show the picture card instead.
const TAB_COUNT = 5;
const TARGETS: Record<string, Record<string, { tab?: number; key?: string; label: string }>> = {
  customer: {
    search: { key: 'search', label: 'Tap here to search' },
    calendar: { tab: 1, label: 'Your bookings live here' },
    group: { key: 'group', label: 'Start a group booking here' },
    wallet: { tab: 4, label: 'Your wallet' },
  },
  provider: {
    booking: { tab: 1, label: 'New bookings appear here' },
    wallet: { tab: 4, label: 'Your earnings land here' },
    shop: { tab: 3, label: 'Open your shop here' },
  },
};

// Speak one sentence at a time with the best installed voice: much smoother than one long utterance.
let cachedVoice: string | undefined;
async function pickVoice(): Promise<string | undefined> {
  if (cachedVoice !== undefined || !Speech?.getAvailableVoicesAsync) return cachedVoice;
  try {
    const list: any[] = await Speech.getAvailableVoicesAsync();
    const score = (v: any) => {
      const lang = String(v.language || '').replace('_', '-').toLowerCase();
      let n = 0;
      if (lang === 'en-ng') n += 6; else if (lang === 'en-gb') n += 4; else if (lang.startsWith('en')) n += 2; else return -1;
      if (v.quality === 'Enhanced') n += 3;
      if (/network|neural|natural/i.test(`${v.identifier} ${v.name}`)) n += 2;
      return n;
    };
    const best = list.map((v) => ({ v, n: score(v) })).filter((x) => x.n >= 0).sort((a, b) => b.n - a.n)[0];
    cachedVoice = best?.v?.identifier || '';
  } catch {
    cachedVoice = '';
  }
  return cachedVoice;
}
const splitSentences = (t: string) => (t.match(/[^.!?]+[.!?]*/g) || [t]).map((x) => x.trim()).filter(Boolean);

const CREATOR_STEPS: Step[] = [
  { scene: 'feed', title: 'Build your media kit', body: 'Add your Instagram, TikTok and YouTube links, follower counts and portfolio. Clients see it on your profile before they book.', say: 'Build your media kit. Add your Instagram, TikTok and YouTube links, follower counts and portfolio. Clients see it on your profile before they book.' },
  { scene: 'services', title: 'Sell your packages', body: 'Add services from the Content Creators category: videos, photography, event coverage, brand promotion, editing or monthly content. You set the price.', say: 'Sell your packages. Add services from the Content Creators category: videos, photography, event coverage, brand promotion, editing or monthly content. You set the price.' },
  { scene: 'booking', title: 'Deliver and get approved', body: 'Clients send a brief when they book. Submit links to your finished work. When the client approves, your payment is released. Two revisions are included.', say: 'Deliver and get approved. Clients send a brief when they book. Submit links to your finished work. When the client approves, your payment is released. Two revisions are included.' },
  { scene: 'wallet', title: 'Get paid', body: 'Approved work is paid into your wallet and you can withdraw to your bank. Complete KYC first to unlock withdrawals.', say: 'Get paid. Approved work is paid into your wallet and you can withdraw to your bank. Complete KYC first to unlock withdrawals.' },
  { scene: 'shop', title: 'Shop and events', body: 'You can sell products in your shop. Events are a great place to be seen and to find coverage work.', say: 'Shop and events. You can sell products in your shop. Events are a great place to be seen and to find coverage work.' },
  { scene: 'shield', title: 'Check in and SOS', body: 'For in-person work such as event coverage, open the booking and tap I have arrived, then I am safe. If we hear nothing, our safety team calls you. SOS alerts your emergency contact and the team. Keep chats and payments inside iStylist.', say: 'Check in and S O S. For in-person work such as event coverage, open the booking and tap I have arrived, then I am safe. If we hear nothing, our safety team calls you. S O S alerts your emergency contact and the team. Keep chats and payments inside iStylist.' },
  { scene: 'welcome', title: 'Help is one tap away', body: 'Tap the round ? button on any main screen. It gives you a guide for the screen you are on, replays this tour, and opens step by step help.', say: 'Help is one tap away. Tap the round question mark button on any main screen. It gives you a guide for the screen you are on, replays this tour, and opens step by step help.' },
];

const EVENT_PLANNER_STEPS: Step[] = [
  { scene: 'welcome', title: 'Welcome, event planner', body: 'Let us show you how to get set up and start winning events.', say: 'Let us show you how to get set up and start winning events.' },
  { scene: 'profile', title: 'Build your profile', body: 'Add your business name, photos of past events and your location so clients trust you.', say: 'Add your business name, photos of past events and your location so clients trust you.' },
  { scene: 'services', title: 'Add your packages', body: 'List packages such as wedding planning, decor or full-day coordination with starting prices. Clients see them on your profile.', say: 'List packages such as wedding planning, decor or full-day coordination with starting prices. Clients see them on your profile.' },
  { scene: 'booking', title: 'Answer quote requests', body: 'Clients send the event type, date, venue, guest count and budget. Reply with your price and deposit. They accept or decline.', say: 'Clients send the event type, date, venue, guest count and budget. Reply with your price and deposit. They accept or decline.' },
  { scene: 'calendar', title: 'Track your events', body: 'Your dashboard shows new requests, quotes sent, confirmed events and upcoming dates.', say: 'Your dashboard shows new requests, quotes sent, confirmed events and upcoming dates.' },
  { scene: 'shield', title: 'Check in and SOS', body: 'For on-site events, open the booking and tap I have arrived, then I am safe. SOS alerts your emergency contact and the team.', say: 'For on-site events, open the booking and tap I have arrived, then I am safe. SOS alerts your emergency contact and the team.' },
  { scene: 'welcome', title: 'Help is one tap away', body: 'Tap the round ? button on any main screen. It gives you a guide for the screen you are on, replays this tour, and opens step by step help.', say: 'Tap the round ? button on any main screen. It gives you a guide for the screen you are on, replays this tour, and opens step by step help.' },
];

interface Props {
  role: 'customer' | 'provider' | 'creator' | 'event_planner';
  /** Set to true to open it on demand (Settings). Otherwise it opens once, the first time. */
  open?: boolean;
  onClose?: () => void;
  /** Custom steps (a guide for one screen). It never changes the main tour's "seen" state. */
  steps?: Step[];
}

export function AppTour({ role, open, onClose, steps: customSteps }: Props) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const [i, setI] = useState(0);
  const [never, setNever] = useState(false);
  const steps: Step[] = customSteps ? customSteps : role === 'creator' ? CREATOR_STEPS : role === 'event_planner' ? EVENT_PLANNER_STEPS : TOURS[role === 'provider' ? 'provider' : 'customer'].map((t) => ({ scene: t.scene, title: t.title, body: t.text, say: t.say }));
  const [voice, setVoice] = useState(false);
  // The welcome tour must match the account: customers get the customer tour, providers and creators never do (and the reverse)
  const isProviderAccount = user?.role === 'provider' || (user as any)?.role_raw === 'stylist';
  const wrongAudience = !customSteps && open === undefined && Boolean(user) && (role === 'customer') === isProviderAccount;
  // Providers and creators share one flag, so a changed provider type can't bring the tour back
  const group = role === 'customer' ? 'customer' : 'provider';
  const id = `tour_${group}`;

  useEffect(() => {
    if (open === undefined && user?.auth_id && !wrongAudience) {
      if (dismissedNow.has(group) || snoozed.has(`${user.auth_id}_${id}`)) return;
      let alive = true;
      Promise.all([
        tipSeen(user.auth_id, id),
        tipSeen(user.auth_id, `tour_${role}`), // older builds saved it under the exact role
        AsyncStorage.getItem(deviceKey(group)).then((v) => v === '1').catch(() => false),
      ]).then(([a, b, c]) => { if (alive && !a && !b && !c && !dismissedNow.has(group)) setVisible(true); });
      return () => { alive = false; };
    }
    return undefined;
  }, [user?.auth_id, id, group, role, open, wrongAudience]);

  useEffect(() => { if (open) { setI(0); setVisible(true); } }, [open]);

  // "App tour" pressed on another screen: it comes here (the home screen) and starts from the first step.
  useEffect(() => {
    if (customSteps || open !== undefined || wrongAudience) return undefined;
    const g = group === 'customer' ? 'customer' : 'provider';
    const start = () => { if (consumeTour(g)) { setNever(false); setI(0); setVisible(true); } };
    start();
    return onTourRequest(() => setTimeout(start, 350));
  }, [customSteps, open, role, group, wrongAudience]);

  // Voice: stop, wait a moment (so the stop never cuts the new line), then read sentence by sentence.
  useEffect(() => {
    if (!Speech) return undefined;
    Speech.stop();
    if (!visible || !voice) return undefined;
    let alive = true;
    const timer = setTimeout(async () => {
      const v = await pickVoice();
      if (!alive) return;
      splitSentences(steps[i]?.say || '').forEach((sentence) => {
        Speech.speak(sentence, { language: 'en-GB', rate: 0.9, pitch: 1.0, ...(v ? { voice: v } : {}) });
      });
    }, 250);
    return () => { alive = false; clearTimeout(timer); Speech.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, voice, visible]);

  // Spotlight: find the real button for this step. If it can't be found, the picture card is shown instead.
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [rect, setRect] = useState<Rect | null>(null);
  const [hint, setHint] = useState('');
  // The tour sits in its own window that starts at the very top of the screen, while the measured buttons are
  // counted from below the status bar. oy is that difference, so rings land exactly on the buttons.
  const [oy, setOy] = useState(Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0);
  const [boxH, setBoxH] = useState(0);
  const boxRef = React.useRef<View>(null);
  const onBox = (e: any) => {
    setBoxH(e.nativeEvent.layout.height);
    boxRef.current?.measureInWindow((_x: number, y: number) => {
      if (y < -1) setOy(Math.round(-y));
    });
  };
  useEffect(() => {
    setRect(null);
    if (!visible || role === 'creator' || role === 'event_planner') return undefined;
    const t = steps[i]?.target || (customSteps ? undefined : TARGETS[role === 'provider' ? 'provider' : 'customer'][steps[i]?.scene]);
    if (!t) return undefined;
    let alive = true;
    if (t.tab !== undefined) {
      const bottomInset = Math.max(insets.bottom, 24);
      const barH = 60 + bottomInset;
      setHint(t.label);
      setRect({ x: (W / TAB_COUNT) * t.tab + 4, y: H - barH + 2, w: W / TAB_COUNT - 8, h: 56 });
    } else if (t.key) {
      const tryMeasure = (n: number) => measureTourTarget(t.key as string).then((r) => {
        if (!alive) return;
        if (r && r.y >= 0 && r.y + r.h <= H) { setHint(t.label); setRect(r); } else if (n > 0) setTimeout(() => tryMeasure(n - 1), 200);
      });
      tryMeasure(5);
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, visible, role, W, H]);

  const close = (forever = false) => {
    setVisible(false);
    if (Speech) Speech.stop();
    if (customSteps) {
      // a single-screen guide: nothing to remember
    } else if (forever || never || open) {
      dismissedNow.add(group);
      void markTipSeen(user?.auth_id, id);
      void AsyncStorage.setItem(deviceKey(group), '1').catch(() => undefined);
    } else {
      snoozed.add(`${user?.auth_id}_${id}`);
    }
    onClose?.();
  };

  const s = steps[i];
  const last = i === steps.length - 1;
  if (wrongAudience) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => close()}>
      {rect ? (
        <View ref={boxRef} onLayout={onBox} style={StyleSheet.absoluteFill} pointerEvents="box-none" collapsable={false}>
          <View style={[styles.dim, { top: 0, left: 0, right: 0, height: Math.max(0, rect.y + oy - 6) }]} />
          <View style={[styles.dim, { top: rect.y + oy + rect.h + 6, left: 0, right: 0, bottom: 0 }]} />
          <View style={[styles.dim, { top: rect.y + oy - 6, left: 0, width: Math.max(0, rect.x - 6), height: rect.h + 12 }]} />
          <View style={[styles.dim, { top: rect.y + oy - 6, left: rect.x + rect.w + 6, right: 0, height: rect.h + 12 }]} />
          <View pointerEvents="none" style={[styles.ring, { top: rect.y + oy - 6, left: rect.x - 6, width: rect.w + 12, height: rect.h + 12 }]} />
          <View style={[styles.tip, { backgroundColor: colors.surface }, rect.y + oy > (boxH || H + oy) / 2 ? { bottom: (boxH || H + oy) - (rect.y + oy) + 22 } : { top: rect.y + oy + rect.h + 22 }]}>
            <Text style={[styles.hint, { color: Colors.primary }]}>{hint}</Text>
            <Text style={[styles.title, { color: colors.text, fontSize: FontSizes.lg }]}>{s.title}</Text>
            <Text style={[styles.body, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>{s.body}</Text>
            <View style={styles.dots}>
              {steps.map((_, n) => <View key={n} style={[styles.dot, { backgroundColor: n === i ? Colors.primary : colors.border }]} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {Speech ? (
                <TouchableOpacity onPress={() => setVoice((v) => !v)} accessibilityRole="button" accessibilityLabel={voice ? 'Turn voice off' : 'Read this aloud'}>
                  <Ionicons name={voice ? 'volume-high' : 'volume-mute-outline'} size={24} color={voice ? Colors.primary : colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
              {!last ? (
                <TouchableOpacity onPress={() => close()} accessibilityRole="button"><Text style={{ color: colors.textSecondary }}>Skip</Text></TouchableOpacity>
              ) : null}
              <View style={{ flex: 1 }}>
                <Button title={last ? 'Got it' : 'Next'} onPress={() => (last ? close(true) : setI(i + 1))} fullWidth />
              </View>
            </View>
          </View>
        </View>
      ) : (
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {Speech ? (
            <TouchableOpacity onPress={() => setVoice((v) => !v)} style={styles.voiceBtn} accessibilityRole="button" accessibilityState={{ selected: voice }} accessibilityLabel={voice ? 'Turn voice off' : 'Read this aloud'}>
              <Ionicons name={voice ? 'volume-high' : 'volume-mute-outline'} size={20} color={voice ? Colors.primary : colors.textSecondary} />
              <Text style={{ color: voice ? Colors.primary : colors.textSecondary, fontSize: 12 }}>{voice ? 'Voice on' : 'Voice off'}</Text>
            </TouchableOpacity>
          ) : null}
          <TourScene scene={s.scene} />
          <Text style={[styles.title, { color: colors.text }]}>{s.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{s.body}</Text>
          <View style={styles.dots}>
            {steps.map((_, n) => <View key={n} style={[styles.dot, { backgroundColor: n === i ? Colors.primary : colors.border }]} />)}
          </View>
          <TouchableOpacity onPress={() => setNever((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: never }} style={styles.neverRow}>
            <Ionicons name={never ? 'checkbox' : 'square-outline'} size={22} color={never ? Colors.primary : colors.textSecondary} />
            <Text style={{ color: colors.textSecondary }}>Don't show this again</Text>
          </TouchableOpacity>
          <Button title={last ? 'Got it' : 'Next'} onPress={() => (last ? close(true) : setI(i + 1))} fullWidth size="large" />
          {!last ? (
            <TouchableOpacity onPress={() => close()} style={{ marginTop: 10 }} accessibilityRole="button">
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>Skip</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  ring: { position: 'absolute', borderRadius: 14, borderWidth: 3, borderColor: Colors.primary },
  tip: { position: 'absolute', left: Spacing.md, right: Spacing.md, borderRadius: BorderRadius.lg, padding: Spacing.md },
  hint: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 2, textTransform: 'uppercase' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: Spacing.lg },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, alignItems: 'stretch' },
  voiceBtn: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  iconWrap: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  title: { fontSize: FontSizes.xl, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: FontSizes.md, textAlign: 'center', marginTop: 8, marginBottom: Spacing.md, lineHeight: 22 },
  neverRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: Spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: Spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
