import React, { useMemo, useState } from 'react';
import { Image, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { BorderRadius, Colors, FontSizes, Spacing } from '../../src/constants/theme';

const BASE = 'https://app.istylist.online';

/** Share & Grow: the provider's public link, QR code and ready-to-send captions. */
export default function ShareKitScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const link = `${BASE}/provider/${user?.id}`;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=10&data=${encodeURIComponent(link)}`;
  const first = ((user as any)?.name || '').trim().split(' ')[0];
  const captions = useMemo(() => [
    { id: 'wa', title: 'WhatsApp status', text: `Book me on iStylist! See my work, prices and open times, then pay safely in the app.\n${link}` },
    { id: 'ig', title: 'Instagram / TikTok bio', text: `Book ${first || 'me'} on iStylist: ${link}` },
    { id: 'client', title: 'Message to a client', text: `Hi! You can now book me directly on iStylist. Pick a time that suits you and your payment is held safely until the service is done.\n${link}` },
  ], [link, first]);
  const [open, setOpen] = useState<string | null>('wa');

  const share = (message: string) => Share.share({ message }).catch(() => undefined);
  const whatsapp = (text: string) => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => Alert.alert('WhatsApp', 'WhatsApp is not installed. Use Share instead.'));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Share & Grow</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: Spacing.md, paddingBottom: 60 }}>
        <View style={[styles.card, { backgroundColor: colors.surface, alignItems: 'center' }]}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Book me on iStylist</Text>
          <Image source={{ uri: qr }} style={styles.qr} accessibilityLabel="QR code for your profile" />
          <Text style={[styles.small, { color: colors.textSecondary }]}>Scan to open my profile</Text>
          <Text selectable style={[styles.link, { color: Colors.primary }]}>{link}</Text>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.btn, { backgroundColor: Colors.primary }]} onPress={() => share(`Book me on iStylist: ${link}`)}>
            <Ionicons name="share-social" size={18} color="#fff" /><Text style={styles.btnText}>Share my link</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#25D366' }]} onPress={() => whatsapp(`Book me on iStylist: ${link}`)}>
            <Ionicons name="logo-whatsapp" size={18} color="#fff" /><Text style={styles.btnText}>WhatsApp</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.btnOutline, { borderColor: colors.border }]} onPress={() => Share.share({ message: `My iStylist QR code: ${qr}`, url: qr }).catch(() => undefined)}>
          <Ionicons name="qr-code-outline" size={18} color={colors.text} /><Text style={[styles.btnOutlineText, { color: colors.text }]}>Share my QR code</Text>
        </TouchableOpacity>

        <Text style={[styles.section, { color: colors.text }]}>Ready-made captions</Text>
        {captions.map((c) => (
          <View key={c.id} style={[styles.card, { backgroundColor: colors.surface }]}>
            <TouchableOpacity style={styles.capHead} onPress={() => setOpen(open === c.id ? null : c.id)}>
              <Text style={[styles.capTitle, { color: colors.text }]}>{c.title}</Text>
              <Ionicons name={open === c.id ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            {open === c.id ? (
              <>
                <Text selectable style={[styles.capText, { color: colors.textSecondary }]}>{c.text}</Text>
                <View style={styles.btnRow}>
                  <TouchableOpacity style={[styles.btnSm, { borderColor: colors.border }]} onPress={() => share(c.text)}><Text style={{ color: colors.text, fontWeight: '600' }}>Share</Text></TouchableOpacity>
                  <TouchableOpacity style={[styles.btnSm, { borderColor: '#25D366' }]} onPress={() => whatsapp(c.text)}><Text style={{ color: '#128C7E', fontWeight: '600' }}>WhatsApp</Text></TouchableOpacity>
                </View>
              </>
            ) : null}
          </View>
        ))}
        <Text style={[styles.small, { color: colors.textSecondary, marginTop: 8 }]}>Tip: put your link in your Instagram and TikTok bio and post your QR code at your shop or station.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Spacing.md },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  logo: { width: 64, height: 64, borderRadius: 16, marginBottom: 8 },
  cardTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: 12 },
  qr: { width: 220, height: 220, backgroundColor: '#fff', borderRadius: 12 },
  small: { fontSize: FontSizes.sm, marginTop: 8, textAlign: 'center' },
  link: { fontSize: FontSizes.sm, marginTop: 6, textAlign: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: BorderRadius.md },
  btnText: { color: '#fff', fontWeight: '700' },
  btnOutline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: BorderRadius.md, borderWidth: 1, marginBottom: Spacing.md },
  btnOutlineText: { fontWeight: '600' },
  section: { fontSize: FontSizes.lg, fontWeight: '700', marginVertical: 8 },
  capHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capTitle: { fontWeight: '600', fontSize: FontSizes.md },
  capText: { marginVertical: 10, lineHeight: 20 },
  btnSm: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: BorderRadius.md, borderWidth: 1 },
});
