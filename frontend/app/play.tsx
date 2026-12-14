import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useTheme } from '../src/contexts/ThemeContext';
import { STYLIST_RUNNER_HTML } from '../src/games/stylistRunnerHtml';
import { STYLIST_MATCH_HTML } from '../src/games/stylistMatchHtml';

const GAMES = [
  { id: 'run', title: 'iStylist Run', blurb: 'Outrun the storm cloud. Tap to jump, grab coins.', emoji: '🏃‍♀️', html: STYLIST_RUNNER_HTML },
  { id: 'match', title: 'iStylist Match', blurb: "Match 3 beauty items to hit each level's goal.", emoji: '💄', html: STYLIST_MATCH_HTML },
];

/** Games hub: light games to enjoy while you wait for your appointment. The game code loads only when opened. */
export default function PlayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [game, setGame] = useState<string | null>(null);
  const g = GAMES.find((x) => x.id === game);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <TouchableOpacity onPress={() => (g ? setGame(null) : router.back())} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{g ? g.title : 'Games'}</Text>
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
        />
      ) : (
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={{ color: colors.textSecondary }}>Something fun while you wait for your appointment.</Text>
          {GAMES.map((x) => (
            <TouchableOpacity key={x.id} onPress={() => setGame(x.id)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Play ${x.title}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontSize: 36 }}>{x.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: colors.text }}>{x.title}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{x.blurb}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}
