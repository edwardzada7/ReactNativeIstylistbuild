import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FontSizes, Spacing } from '../../src/constants/theme';
import { Button, Input } from '../../src/components/common';
import { useTheme } from '../../src/contexts/ThemeContext';
import { profileExtrasService } from '../../src/services/profileExtras.service';

/** Provider sets the return policy shown on every product they sell. */
export default function ReturnPolicyScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [days, setDays] = useState('7');
  const [isDefault, setIsDefault] = useState(true);
  const [ship, setShip] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    profileExtrasService.myReturnPolicy().then((p) => {
      setText(p.is_default ? '' : p.policy);
      setDays(String(p.window_days));
      setIsDefault(p.is_default);
      setShip(p.shipping_is_default ? '' : p.shipping_note || '');
    }).catch(() => {});
  }, []);

  const save = async () => {
    const n = parseInt(days, 10);
    if (Number.isNaN(n) || n < 0 || n > 30) {
      Alert.alert('Return window', 'Enter a number from 0 to 30 days. Use 0 if you do not accept returns.');
      return;
    }
    setSaving(true);
    try {
      await profileExtrasService.setReturnPolicy({ policy: text.trim(), window_days: n, shipping_note: ship.trim() });
      Alert.alert('Saved', 'Shoppers will see this on your products.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert('Could not save', e?.friendlyMessage || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Returns and delivery</Text>
        <View style={{ width: 24 }} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            Shoppers see this on every product you sell. {isDefault ? 'You are using the iStylist default until you save your own.' : ''}
          </Text>
          <Input label="Return window (days, 0 = no returns)" value={days} onChangeText={setDays} keyboardType="number-pad" />
          <Input
            label="Your policy"
            value={text}
            onChangeText={setText}
            placeholder="Leave empty to use the default. Example: Returns accepted within 7 days if the item is damaged or wrong. Unused items only."
            multiline
            numberOfLines={6}
            maxLength={1500}
            style={{ minHeight: 140, textAlignVertical: 'top' }}
          />
          <Input
            label="Shipping and delivery"
            value={ship}
            onChangeText={setShip}
            placeholder="Leave empty to use the default. Example: We deliver within Lagos in 1 to 3 days. Delivery fee is paid to the rider. Pickup is free at our shop."
            multiline
            numberOfLines={4}
            maxLength={1500}
            style={{ minHeight: 100, textAlignVertical: 'top' }}
          />
          <Button title="Save policies" onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  content: { padding: Spacing.md },
  hint: { fontSize: FontSizes.sm, marginBottom: Spacing.md, lineHeight: 20 },
});
