import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BorderRadius, Spacing } from '../../src/constants/theme';
import { SERVICE_CATALOG } from '../../src/constants/serviceCatalog';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { CRMedia, customRequestsService, errText } from '../../src/services/customRequests.service';
import { MoodBoardPicker } from '../../src/components/customRequests/MoodBoard';
import { DatePickerField } from '../../src/components/DatePickerField';
import { TimePickerField } from '../../src/components/TimePickerField';
import { AreaPickerModal } from '../../src/components/common/AreaPickerModal';
import type { ServiceArea } from '../../src/services/location.service';

// Customer: describe a job, attach a mood board, send it to every provider who offers that service.
export default function NewCustomRequest() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, isProvider } = useAuth();
  // Providers answer requests; only customers post them.
  useEffect(() => { if (isProvider) router.replace('/custom-requests' as any); }, [isProvider]);
  const cats = useMemo(() => Object.values(SERVICE_CATALOG), []);
  const [catId, setCatId] = useState<string>(cats[0]?.id || '');
  const [serviceId, setServiceId] = useState('');
  type Pick = { key: string; catId: string; svcId: string; svcName: string; subName: string };
  const [picks, setPicks] = useState<Pick[]>([]); // everything the customer needs (any mix of services)
  const togglePick = (p: Pick) => setPicks((l) => (l.some((x) => x.key === p.key) ? l.filter((x) => x.key !== p.key) : l.length >= 10 ? (Alert.alert('Limit reached', 'You can pick up to 10 services.'), l) : [...l, p]));
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [areaPick, setAreaPick] = useState<ServiceArea | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [budget, setBudget] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [neededTime, setNeededTime] = useState('');
  const [media, setMedia] = useState<CRMedia[]>([]);
  const [busy, setBusy] = useState(false);

  const cat = SERVICE_CATALOG[catId];
  const services = cat ? Object.values(cat.services) : [];
  const service = services.find((s) => s.id === serviceId);
  const subs = service?.subServices || [];
  const input = { borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, backgroundColor: colors.surface } as const;
  const label = { fontWeight: '700', color: colors.text, marginTop: 6 } as const;
  const chip = (on: boolean) => ({ borderWidth: 1, borderColor: colors.border, backgroundColor: on ? colors.primary : colors.surface, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 });

  const submit = async () => {
    if (picks.length === 0) return Alert.alert('Choose a service', 'Pick at least one service you need so the right providers see it.');
    if (!areaPick) return Alert.alert('Choose your area', 'Pick your area from the list so nearby providers can see your request.');
    if (title.trim().length < 3) return Alert.alert('Add a title', 'Give your request a short title, for example "Bridal makeup for 4 people".');
    if (!neededBy || !/^\d{4}-\d{2}-\d{2}$/.test(neededBy.trim())) return Alert.alert('Pick a date', 'Choose the day you need the service. It becomes your booking date once you accept an offer.');
    if (!neededTime) return Alert.alert('Pick a time', 'Choose the time you want the appointment. Only providers who are free then can send you an offer.');
    setBusy(true);
    try {
      const r = await customRequestsService.create({
        service_id: picks[0].svcId, service_ids: Array.from(new Set(picks.map((p) => p.svcId))), sub_service_ids: picks.filter((p) => p.key.includes(':')).map((p) => p.key), service_name: picks.map((p) => (p.subName ? `${p.svcName} · ${p.subName}` : p.svcName)).join(', ').slice(0, 600), category_id: picks[0].catId, title: title.trim(), details: details.trim() || undefined,
        area_id: areaPick.id, address: address.trim() || undefined, budget: budget ? Number(budget) : null, needed_by: neededBy.trim() || null, needed_time: neededTime || null, media,
      });
      Alert.alert('Request sent', r?.matched ? `Sent to ${r.matched} provider${r.matched === 1 ? '' : 's'}. Offers will appear on your request.` : 'No providers offer this service yet, but it stays open and providers who add it will see it.');
      router.replace({ pathname: '/custom-requests/[id]', params: { id: String(r.id) } } as any);
    } catch (e: any) {
      Alert.alert('Could not send', errText(e));
    } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Request (Custom)</Text>
        <TouchableOpacity onPress={() => router.push('/custom-requests' as any)} accessibilityRole="button" accessibilityLabel="My requests"><Text style={{ color: colors.primary, fontWeight: '800' }}>My requests</Text></TouchableOpacity>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: Spacing.md, paddingBottom: 60, gap: 8 }} keyboardShouldPersistTaps="handled">
          <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: 12 }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>How it works</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>1. Tell us what you need and add photos. 2. Providers who offer it send you a price. 3. Chat with them, accept the ones you like, then book.</Text>
          </View>
          <Text style={label}>What kind of service?</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {cats.map((c) => <TouchableOpacity key={c.id} onPress={() => { setCatId(c.id); setServiceId(''); }} style={chip(catId === c.id)}><Text style={{ color: catId === c.id ? '#fff' : colors.text }}>{c.icon} {c.name}</Text></TouchableOpacity>)}
          </ScrollView>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {services.map((s) => <TouchableOpacity key={s.id} onPress={() => { setServiceId(s.id); if (!(s.subServices || []).length) togglePick({ key: s.id, catId, svcId: s.id, svcName: s.name, subName: '' }); }} style={chip(serviceId === s.id)}><Text style={{ color: serviceId === s.id ? '#fff' : colors.text }}>{s.icon} {s.name}</Text></TouchableOpacity>)}
          </View>
          {subs.length > 0 ? (
            <>
              <Text style={label}>What exactly? <Text style={{ fontWeight: '400', color: colors.textSecondary }}>(tap as many as you need)</Text></Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {subs.map((x) => { const on = picks.some((p) => p.key === `${service!.id}:${x.id}`); return <TouchableOpacity key={x.id} onPress={() => togglePick({ key: `${service!.id}:${x.id}`, catId, svcId: service!.id, svcName: service!.name, subName: x.name })} style={chip(on)}><Text style={{ color: on ? '#fff' : colors.text }}>{x.name}</Text></TouchableOpacity>; })}
              </View>
            </>
          ) : null}
          {picks.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {picks.map((p) => <TouchableOpacity key={p.key} onPress={() => togglePick(p)} style={{ backgroundColor: '#ECFDF5', borderColor: '#6EE7B7', borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 }} accessibilityRole="button" accessibilityLabel={`Remove ${p.svcName}`}><Text style={{ color: '#065F46', fontSize: 12 }}>{p.svcName}{p.subName ? ` · ${p.subName}` : ''}  ✕</Text></TouchableOpacity>)}
            </View>
          ) : null}
          <Text style={label}>Title</Text>
          <TextInput style={input} value={title} onChangeText={setTitle} placeholder="e.g. Bridal makeup for 4 people" placeholderTextColor={colors.textSecondary} maxLength={90} />
          <Text style={label}>Details</Text>
          <TextInput style={[input, { minHeight: 100, textAlignVertical: 'top' }]} value={details} onChangeText={setDetails} multiline placeholder="Describe the look, number of people, timing and anything else providers should know." placeholderTextColor={colors.textSecondary} maxLength={2000} />
          <Text style={label}>Area</Text>
          <TouchableOpacity onPress={() => setAreaOpen(true)} style={[input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]} accessibilityRole="button" accessibilityLabel="Choose your area">
            <Text style={{ color: areaPick ? colors.text : colors.textSecondary }}>{areaPick ? `${areaPick.name}, ${areaPick.city}` : 'Choose your area from the list'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
          <AreaPickerModal visible={areaOpen} onClose={() => setAreaOpen(false)} onSelect={(a) => { setAreaPick(a); setAreaOpen(false); }} selectedId={areaPick?.id ?? null} />
          <Text style={label}>Street address</Text>
          <TextInput style={input} value={address} onChangeText={setAddress} placeholder="House number and street (only the provider you accept sees this)" placeholderTextColor={colors.textSecondary} maxLength={200} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={label}>Budget (optional)</Text>
              <TextInput style={input} value={budget} onChangeText={(t) => setBudget(t.replace(/[^0-9]/g, ''))} placeholder="₦" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={label}>Date</Text>
              <DatePickerField value={neededBy} onChange={setNeededBy} placeholder="Pick a date" clearable={false} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={label}>Time</Text>
              <TimePickerField value={neededTime} onChange={setNeededTime} placeholder="Pick a time" />
            </View>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Providers only see this request if they are free at this date and time. Once you accept an offer it becomes a normal booking: you pay, and you can reschedule or cancel like any other booking.</Text>
          <MoodBoardPicker value={media} onChange={setMedia} authId={user?.auth_id} />
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Do not put phone numbers, emails or links in your request. Chat with providers inside iStylist.</Text>
          <TouchableOpacity onPress={submit} disabled={busy} style={{ backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center', marginTop: 8, opacity: busy ? 0.6 : 1 }} accessibilityRole="button" accessibilityLabel="Send request">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>Send request</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
