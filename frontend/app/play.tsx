import React, { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useTheme } from '../src/contexts/ThemeContext';
import apiService from '../src/services/api';
import { bookingService } from '../src/services/booking.service';
import { useAuth } from '../src/contexts/AuthContext';
import { scopeGameToUser } from '../src/games/accountScope';
import { pickMascotGender } from '../src/constants/mascot';
import { STYLIST_RUNNER_HTML } from '../src/games/stylistRunnerHtml';
import { STYLIST_MATCH_HTML } from '../src/games/stylistMatchHtml';
import { STYLIST_MEMORY_HTML } from '../src/games/stylistMemoryHtml';

const GAMES = [
  { id: 'run', title: 'iStylist Run', blurb: 'Outrun the storm cloud. Jump over the ticking logo bombs!', emoji: '🏃‍♀️', html: STYLIST_RUNNER_HTML },
  { id: 'match', title: 'iStylist Match', blurb: 'Climb the level map, make special pieces and defuse the logo bomb.', emoji: '💄', html: STYLIST_MATCH_HTML },
  { id: 'memory', title: 'iStylist Memory Match', blurb: 'Memorize the beauty cards before they flip, then find every pair. 50 levels.', emoji: '🃏', html: STYLIST_MEMORY_HTML },
];

type Row = { rank: number; name: string; score: number; me?: boolean };

function Leaderboard({ game }: { game: string }) {
  const { colors } = useTheme();
  const [data, setData] = useState<{ top: Row[]; me: Row | null } | null>(null);
  useEffect(() => {
    setData(null);
    apiService.get('/games/leaderboard', { params: { game } }).then((r: any) => setData(r)).catch(() => setData({ top: [], me: null }));
  }, [game]);
  if (!data) return <Text style={{ padding: 16, color: colors.textSecondary }}>Loading...</Text>;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 6 }}>
      {data.top.length === 0 && <Text style={{ color: colors.textSecondary }}>No scores yet. Be the first on the board!</Text>}
      {data.top.map((r) => (
        <View key={r.rank} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, backgroundColor: r.me ? colors.primary + '22' : colors.surface }}>
          <Text style={{ width: 28, textAlign: 'center', color: colors.text }}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</Text>
          <Text style={{ flex: 1, color: colors.text, fontWeight: r.me ? '700' : '400' }} numberOfLines={1}>{r.name}</Text>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{r.score}</Text>
        </View>
      ))}
      {data.me && !data.top.some((r) => r.me) && (
        <Text style={{ marginTop: 8, fontWeight: '700', color: colors.primary }}>Your rank: #{data.me.rank} · {data.me.score}</Text>
      )}
    </ScrollView>
  );
}

const HEADS_UP_MIN = 10;
const startOf = (b: any): Date | null => {
  const date = b?.date || b?.booking_date;
  const time = b?.time || b?.booking_time;
  if (!date || !time) return null;
  const d = new Date(`${date}T${String(time).slice(0, 5)}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Next confirmed appointment (as customer or provider) due within 10 minutes, so the player gets alerted. */
function useAppointmentAlert() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [now, setNow] = useState(Date.now());
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!user?.auth_id) return undefined;
    let live = true;
    const pull = async () => {
      const [c, p] = await Promise.all((['customer', 'provider'] as const).map((role) => bookingService.getBookings({ role }).catch(() => [])));
      if (live) setBookings([...(c as any[]).map((b) => ({ ...b, _role: 'customer' })), ...(p as any[]).map((b) => ({ ...b, _role: 'provider' }))]);
    };
    pull();
    const t1 = setInterval(pull, 120000);
    const t2 = setInterval(() => setNow(Date.now()), 15000);
    return () => { live = false; clearInterval(t1); clearInterval(t2); };
  }, [user?.auth_id]);
  const alert = bookings.find((b) => {
    if (b.status !== 'confirmed' || dismissed[b.id]) return false;
    const st = startOf(b);
    if (!st) return false;
    const mins = (st.getTime() - now) / 60000;
    return mins <= HEADS_UP_MIN && mins > -60;
  });
  const minsLeft = alert ? Math.round(((startOf(alert) as Date).getTime() - now) / 60000) : 0;
  useEffect(() => { if (alert) Vibration.vibrate([0, 400, 200, 400]); }, [alert?.id]);
  return { alert, minsLeft, dismiss: (id: string) => setDismissed((d) => ({ ...d, [id]: true })) };
}

/** Games hub with leaderboards. Game code loads only when a game is opened. */
export default function PlayScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const [game, setGame] = useState<string | null>(null);
  const [board, setBoard] = useState<string | null>(null);
  const { alert, minsLeft, dismiss } = useAppointmentAlert();
  const { user } = useAuth();
  const webRef = useRef<WebView>(null);
  // Pause the game when the appointment alert pops up so nothing is lost while the player reads it.
  useEffect(() => {
    if (alert) webRef.current?.injectJavaScript('window.__pause && window.__pause(); true;');
  }, [alert]);
  const g = GAMES.find((x) => x.id === game);
  const title = g ? g.title : board ? `Leaderboard · ${GAMES.find((x) => x.id === board)?.title}` : 'Games';

  const onMessage = (e: any) => {
    try {
      const d = JSON.parse(e.nativeEvent.data);
      if (d?.type === 'istylist-game' && d.game && Number.isFinite(d.score) && d.score > 0) {
        apiService.post('/games/score', { game: d.game, score: Math.round(d.score) }).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <TouchableOpacity onPress={() => (g ? setGame(null) : board ? setBoard(null) : router.back())} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{title}</Text>
      </View>
      <Modal visible={!!alert} transparent animationType="fade" onRequestClose={() => alert && dismiss(alert.id)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 360, borderRadius: 20, backgroundColor: colors.surface, padding: 24, alignItems: 'center' }} accessibilityRole="alert">
            <Text style={{ fontSize: 48 }}>⏰</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: 8 }}>
              {minsLeft <= 0 ? 'Your appointment is now!' : `Your appointment starts in ${minsLeft} min`}
            </Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 6 }}>
              {alert?._role === 'provider' ? 'A customer is waiting for you.' : 'Time to get ready.'} {alert?.service_name || ''}
            </Text>
            <TouchableOpacity
              onPress={() => { const role = alert?._role; if (alert) dismiss(alert.id); router.push((role === 'provider' ? '/(provider)/bookings' : '/(tabs)/bookings') as any); }}
              style={{ marginTop: 16, alignSelf: 'stretch', backgroundColor: colors.primary, borderRadius: 24, paddingVertical: 12, alignItems: 'center' }}
              accessibilityRole="button"
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>View booking</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => alert && dismiss(alert.id)} style={{ marginTop: 10, paddingVertical: 8 }} accessibilityRole="button">
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Keep playing</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {g ? (
        <WebView
          ref={webRef}
          key={`${g.id}-${isDark ? 'dark' : 'light'}-${user?.auth_id || 'guest'}`}
          originWhitelist={['*']}
          source={{ html: scopeGameToUser(g.html, user?.auth_id, isDark, pickMascotGender(user as any)), baseUrl: 'https://app.istylist.online/' }}
          style={{ flex: 1, backgroundColor: isDark ? '#0B1026' : '#F3E8FF' }}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          onMessage={onMessage}
        />
      ) : board ? (
        <Leaderboard game={board} />
      ) : (
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={{ color: colors.textSecondary }}>Something fun while you wait for your appointment. Pick Easy, Medium or Hard in each game, and pause any time.</Text>
          {GAMES.map((x) => (
            <View key={x.id} style={{ padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 10 }}>
              <TouchableOpacity onPress={() => setGame(x.id)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Play ${x.title}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Text style={{ fontSize: 36 }}>{x.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{x.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{x.blurb}</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setBoard(x.id)} accessibilityRole="button" accessibilityLabel={`${x.title} leaderboard`}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>🏆 Leaderboard</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}
