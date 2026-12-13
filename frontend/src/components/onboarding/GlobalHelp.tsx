import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { guideFor } from '../../content/screenTours';
import { getIsCreator } from '../../utils/accountKind';
import { AppTour, Step } from './AppTour';
import { requestTour } from './tourBus';

// A "?" button on every main screen: a guide for this screen, the full app tour, and How to use iStylist.
export function GlobalHelp() {
  const { user, isAuthenticated } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  const [menu, setMenu] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [n, setN] = useState(0);

  const key = segments.join('/');
  const isHome = key === '(tabs)' || key === '(tabs)/index' || key === '(provider)/dashboard';
  const guide = guideFor(key, getIsCreator());

  // A guide belongs to the screen it was opened on: moving to another screen closes the menu and the guide,
  // so the next one always matches the page you are on.
  useEffect(() => { setMenu(false); setGuideOpen(false); }, [key]);
  const onTabs = segments[0] === '(tabs)' || segments[0] === '(provider)';
  const isProvider = user?.role === 'provider' || user?.role_raw === 'stylist';
  const role: 'customer' | 'provider' = isProvider ? 'provider' : 'customer';

  const steps: Step[] | undefined = useMemo(() => guide?.steps.map((s) => ({
    scene: s.scene, title: s.title, body: s.text, say: s.say || s.text,
    target: s.tab !== undefined ? { tab: s.tab, label: s.tabLabel || '' } : s.key ? { key: s.key, label: s.keyLabel || '' } : undefined,
  })), [guide]);

  if (!isAuthenticated || (!guide && !isHome)) return null;
  const bottom = (onTabs ? 60 + Math.max(insets.bottom, 24) : Math.max(insets.bottom, 16)) + 16;

  const fullTour = () => {
    setMenu(false);
    requestTour(role);
    if (!isHome) router.replace((isProvider ? '/(provider)/dashboard' : '/(tabs)') as any);
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setMenu(true)}
        style={[styles.fab, { bottom, backgroundColor: Colors.primary }]}
        accessibilityRole="button"
        accessibilityLabel="Help and app tour"
      >
        <Ionicons name="help" size={26} color="#fff" />
      </TouchableOpacity>
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenu(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => undefined}>
            <Text style={[styles.title, { color: colors.text }]}>Need help?</Text>
            {guide && steps ? (
              <Row icon="compass" label={`Guide for this screen`} sub={guide.name} onPress={() => { setMenu(false); setN((x) => x + 1); setTimeout(() => setGuideOpen(true), 250); }} />
            ) : null}
            <Row icon="play-circle" label="App tour" sub="A walk through the whole app" onPress={fullTour} />
            <Row icon="book" label="How to use iStylist" sub="Step by step help" onPress={() => { setMenu(false); router.push('/settings/how-it-works' as any); }} />
          </Pressable>
        </Pressable>
      </Modal>
      {guideOpen && steps ? <AppTour key={`${key}-${n}`} role={role} steps={steps} open onClose={() => setGuideOpen(false)} /> : null}
    </>
  );
}

function Row({ icon, label, sub, onPress }: { icon: any; label: string; sub: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={label}>
      <View style={styles.rowIcon}><Ionicons name={icon} size={22} color={Colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: FontSizes.md }}>{label}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: BorderRadius.lg, borderTopRightRadius: BorderRadius.lg, padding: Spacing.lg, paddingBottom: Spacing.xl },
  title: { fontSize: FontSizes.xl, fontWeight: '700', marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(233,30,99,0.1)', alignItems: 'center', justifyContent: 'center' },
});
