import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Button } from '../../src/components/common';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { HelpButton } from '../../src/components/onboarding/HelpButton';
import { useAuth } from '../../src/contexts/AuthContext';
import { HintBanner } from '../../src/components/onboarding/HintBanner';
import { useTheme } from '../../src/contexts/ThemeContext';
import apiService from '../../src/services/api';
import { formatCurrency } from '../../src/utils/currency';
import { GROUP_TYPES, MAX_PARTY_MEMBERS, partyDraft, usePartyDraft } from '../../src/utils/partyDraft';

export default function NewParty() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const draft = usePartyDraft();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ auth_id: string; name: string; username?: string | null }[]>([]);
  const [linked, setLinked] = useState<{ auth_id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); return; }
    const t = setTimeout(async () => {
      try {
        setResults(await apiService.get(`/groups/search-users?q=${encodeURIComponent(query.trim())}`));
      } catch { setResults([]); }
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const addMember = () => {
    const finalName = (linked?.name || name).trim();
    if (!finalName) { Alert.alert('Name needed', 'Type the name of the person.'); return; }
    if (!linked) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.trim())) { Alert.alert('Email needed', 'Enter their email address so we can send the invitation.'); return; }
      if (whatsapp.replace(/\D/g, '').length < 7) { Alert.alert('WhatsApp needed', 'Enter their WhatsApp number.'); return; }
    }
    if (!partyDraft.addMember(finalName, linked?.auth_id, linked ? undefined : { email: email.trim(), whatsapp: whatsapp.trim() })) {
      Alert.alert('Group is full', `A group can have up to ${MAX_PARTY_MEMBERS} people.`);
      return;
    }
    setName(''); setQuery(''); setLinked(null); setResults([]); setEmail(''); setWhatsapp('');
  };

  const addMe = () => {
    if (!user?.auth_id) return;
    if (draft.members.some((m) => m.member_auth_id === user.auth_id)) return;
    partyDraft.addMember(`${user.name || 'Me'} (me)`, user.auth_id);
  };

  const addService = (key: string) => {
    partyDraft.patch({ addingFor: key });
    Alert.alert('Pick a provider', 'Find a provider and service as usual. On the booking screen you will see "Add to group list" instead of paying.', [
      { text: 'Cancel', style: 'cancel', onPress: () => partyDraft.patch({ addingFor: null }) },
      { text: 'Find provider', onPress: () => router.push('/(tabs)/search' as any) },
    ]);
  };

  const total = draft.members.reduce((s, m) => s + m.lines.reduce((a, l) => a + l.price, 0), 0);
  const ready = draft.title.trim().length >= 2 && draft.members.length > 0 && draft.members.every((m) => m.lines.length > 0);

  const create = async () => {
    setSaving(true);
    try {
      const res: any = await apiService.post('/groups', {
        title: draft.title.trim(),
        group_type: draft.groupType,
        members: draft.members.map((m) => ({
          name: m.name,
          member_auth_id: m.member_auth_id || undefined,
          email: m.email || undefined,
          whatsapp: m.whatsapp || undefined,
          lines: m.lines.map((l) => ({
            provider_id: l.provider_id,
            service_ids: [l.service_id],
            booking_date: l.booking_date,
            booking_time: l.booking_time,
            staff_id: l.staff_id ? Number(l.staff_id) : undefined,
            service_mode: l.service_mode,
            customer_address: l.customer_address,
            customer_latitude: l.customer_latitude,
            customer_longitude: l.customer_longitude,
          })),
        })),
      });
      partyDraft.reset();
      router.replace(`/party/${res.id}` as any);
    } catch (err: any) {
      Alert.alert('Could not create the group', err?.friendlyMessage || err?.response?.data?.detail || err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const input = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>New group</Text>
        <HelpButton topic="group" />
      </View>
      <HintBanner id="group_builder" text="Add each person, then pick a service for them. You pay once for everyone and each provider gets their own booking." />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.label, { color: colors.text }]}>What kind of group is this?</Text>
        <View style={styles.chips}>
          {GROUP_TYPES.map((t) => {
            const on = draft.groupType === t.value;
            return (
              <TouchableOpacity key={t.value} onPress={() => partyDraft.patch({ groupType: t.value })} style={[styles.chip, { borderColor: on ? Colors.primary : colors.border, backgroundColor: on ? Colors.primary : colors.surface }]}>
                <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '600' }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={[styles.label, { color: colors.text }]}>Group name</Text>
        <TextInput style={input} value={draft.title} onChangeText={(t) => partyDraft.patch({ title: t })} placeholder="e.g. Ada's family, Friday crew, Sales team" placeholderTextColor={colors.textSecondary} />

        <Text style={[styles.label, { color: colors.text }]}>Add a person ({draft.members.length}/{MAX_PARTY_MEMBERS})</Text>
        <TextInput style={input} value={name} onChangeText={(t) => { setName(t); setLinked(null); }} placeholder="Full name" placeholderTextColor={colors.textSecondary} />
        {!linked ? (
          <>
            <TextInput style={input} value={email} onChangeText={setEmail} placeholder="Email (they get the invitation link)" placeholderTextColor={colors.textSecondary} keyboardType="email-address" autoCapitalize="none" />
            <TextInput style={input} value={whatsapp} onChangeText={setWhatsapp} placeholder="WhatsApp number" placeholderTextColor={colors.textSecondary} keyboardType="phone-pad" />
          </>
        ) : null}
        <Text style={[styles.hint, { color: colors.textSecondary }]}>Or link an iStylist account so the session shows up for her, and clashes with her own bookings are caught:</Text>
        <TextInput style={input} value={query} onChangeText={setQuery} placeholder="Search by name or @username" placeholderTextColor={colors.textSecondary} />
        {results.map((r) => (
          <TouchableOpacity key={r.auth_id} onPress={() => { setLinked(r); setName(r.name); setQuery(r.name); setResults([]); }} style={[styles.result, { borderColor: colors.border }]}>
            <Ionicons name="person-circle-outline" size={20} color={colors.textSecondary} />
            <Text style={{ color: colors.text, marginLeft: 8 }}>{r.name}{r.username ? `  @${r.username}` : ''}</Text>
          </TouchableOpacity>
        ))}
        {linked ? <Text style={{ color: Colors.success, marginBottom: 6 }}>Linked to {linked.name}. They will get an invitation to accept.</Text> : null}
        <View style={styles.row}>
          <Button title="Add person" onPress={addMember} style={{ flex: 1 }} />
          <Button title="Add me" variant="outline" onPress={addMe} style={{ flex: 1 }} />
        </View>

        {draft.members.map((m) => (
          <View key={m.key} style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.memberName, { color: colors.text }]}>{m.name}{m.member_auth_id ? '  ✓ account' : ''}</Text>
              {!m.member_auth_id && m.email ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{m.email} · {m.whatsapp}</Text> : null}
              <TouchableOpacity onPress={() => partyDraft.removeMember(m.key)} accessibilityLabel={`Remove ${m.name}`}>
                <Ionicons name="trash-outline" size={20} color={Colors.error} />
              </TouchableOpacity>
            </View>
            {m.lines.map((l, i) => (
              <View key={i} style={styles.lineRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '600' }}>{l.service_name}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm }}>{l.provider_name} · {l.booking_date} {l.booking_time}</Text>
                </View>
                <Text style={{ color: colors.text, marginRight: 8 }}>{formatCurrency(l.price)}</Text>
                <TouchableOpacity onPress={() => partyDraft.removeLine(m.key, i)} accessibilityLabel="Remove service">
                  <Ionicons name="close-circle-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ))}
            <Button title="+ Add a service" variant="outline" onPress={() => addService(m.key)} />
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.total, { color: colors.text }]}>Total {formatCurrency(total)}</Text>
        {saving ? <ActivityIndicator color={Colors.primary} /> : <Button title="Create group" onPress={create} disabled={!ready} fullWidth size="large" />}
        {!ready ? <Text style={[styles.hint, { color: colors.textSecondary }]}>Give the group a name and add at least one service for every person.</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { fontSize: FontSizes.xl, fontWeight: '700' },
  body: { padding: Spacing.lg, paddingBottom: 40, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  label: { fontSize: FontSizes.sm, fontWeight: '600', marginTop: 8 },
  hint: { fontSize: FontSizes.sm },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, padding: 12 },
  result: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: BorderRadius.md, padding: 10 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, marginTop: 10, gap: 8 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberName: { fontSize: FontSizes.md, fontWeight: '700' },
  lineRow: { flexDirection: 'row', alignItems: 'center' },
  footer: { padding: Spacing.lg, borderTopWidth: 1, gap: 6 },
  total: { fontSize: FontSizes.lg, fontWeight: '700' },
});
