import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useTheme } from '../src/contexts/ThemeContext';
import apiService from '../src/services/api';
import { STYLIST_RUNNER_HTML } from '../src/games/stylistRunnerHtml';
import { STYLIST_MATCH_HTML } from '../src/games/stylistMatchHtml';

const GAMES = [
  { id: 'run', title: 'iStylist Run', blurb: 'Outrun the storm cloud. Jump over the ticking logo bombs!', emoji: '🏃‍♀️', html: STYLIST_RUNNER_HTML },
  { id: 'match', title: 'iStylist Match', blurb: 'Match 3 beauty items and defuse the logo bomb.', emoji: '💄', html: STYLIST_MATCH_HTML },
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

/** Games hub with leaderboards. Game code loads only when a game is opened. */
export default function PlayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [game, setGame] = useState<string | null>(null);
  const [board, setBoard] = useState<string | null>(null);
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
      {g ? (
        <WebView
          key={g.id}
          originWhitelist={['*']}
          source={{ html: g.html, baseUrl: 'https://app.istylist.online/' }}
          style={{ flex: 1, backgroundColor: '#F3E8FF' }}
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
          <Text style={{ color: colors.textSecondary }}>Something fun while you wait for your appointment. Pick Easy, Medium or Hard in each game.</Text>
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
