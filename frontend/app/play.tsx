import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useTheme } from '../src/contexts/ThemeContext';
import { STYLIST_RUNNER_HTML } from '../src/games/stylistRunnerHtml';

/** Stylist Run: a light game to enjoy while you wait for your appointment. */
export default function PlayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Stylist Run</Text>
      </View>
      <WebView
        originWhitelist={['*']}
        source={{ html: STYLIST_RUNNER_HTML, baseUrl: 'https://app.istylist.online/' }}
        style={{ flex: 1, backgroundColor: '#F3E8FF' }}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
      />
    </SafeAreaView>
  );
}
