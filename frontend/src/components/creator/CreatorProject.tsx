import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

type Deliverable = { id: number; links: string[]; note?: string; status: string; review_note?: string };
type Project = {
  is_creator: boolean;
  brief?: { brief: string; reference_link?: string; deadline?: string } | null;
  deliverables: Deliverable[];
  revisions_used: number;
  revisions_included: number;
  can_edit_brief: boolean;
  can_submit: boolean;
  can_review: boolean;
};

const errMsg = (e: any, fallback: string) => {
  const d = e?.response?.data?.detail ?? e?.friendlyMessage ?? e?.message;
  return typeof d === 'string' ? d : fallback;
};

/** Brief, delivered work and approval for a Content Creator booking. Renders nothing for other bookings. */
export function CreatorProject({ bookingId, onChanged }: { bookingId: number | string; onChanged?: () => void }) {
  const { colors } = useTheme();
  const [data, setData] = useState<Project | null>(null);
  const [brief, setBrief] = useState({ brief: '', reference_link: '', deadline: '' });
  const [links, setLinks] = useState('');
  const [note, setNote] = useState('');
  const [revNote, setRevNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await apiService.get<Project>(`/bookings/${bookingId}/creator-project`);
      setData(r);
      if (r?.brief) setBrief({ brief: r.brief.brief || '', reference_link: r.brief.reference_link || '', deadline: r.brief.deadline || '' });
    } catch {
      setData(null);
    }
  }, [bookingId]);
  useEffect(() => { void load(); }, [load]);

  if (!data || !data.is_creator) return null;
  const latest = data.deliverables[data.deliverables.length - 1];
  const asLinks = () => links.split(/\s+/).map((x) => x.trim()).filter(Boolean);

  const run = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r && typeof r === 'object' && 'deliverables' in r) setData(r as Project);
      if (ok) Alert.alert('Done', (r && r.message) || ok);
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Error', errMsg(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const Btn = ({ label, onPress, outline, disabled }: { label: string; onPress: () => void; outline?: boolean; disabled?: boolean }) => (
    <TouchableOpacity onPress={onPress} disabled={busy || disabled} activeOpacity={0.8}
      style={[styles.btn, { backgroundColor: outline ? 'transparent' : colors.primary, borderColor: colors.primary, borderWidth: outline ? 1 : 0, opacity: busy || disabled ? 0.5 : 1 }]}>
      {busy && !outline ? <ActivityIndicator color="#fff" /> : <Text style={{ color: outline ? colors.primary : '#fff', fontWeight: '700' }}>{label}</Text>}
    </TouchableOpacity>
  );
  const input = (value: string, set: (v: string) => void, placeholder: string, multiline = false) => (
    <TextInput value={value} onChangeText={set} placeholder={placeholder} placeholderTextColor={colors.textMuted} multiline={multiline}
      autoCapitalize="none" style={[styles.input, { color: colors.text, borderColor: colors.border, minHeight: multiline ? 70 : undefined, textAlignVertical: multiline ? 'top' : 'center' }]} />
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]} testID="creator-project">
      <Text style={[styles.title, { color: colors.text }]}>Content project</Text>

      <Text style={[styles.label, { color: colors.text }]}>Brief</Text>
      {data.can_edit_brief ? (
        <View style={{ gap: 8 }}>
          {input(brief.brief, (v) => setBrief({ ...brief, brief: v }), 'What do you need? Style, mood, products, platforms...', true)}
          {input(brief.reference_link, (v) => setBrief({ ...brief, reference_link: v }), 'Reference link (optional) https://...')}
          {input(brief.deadline, (v) => setBrief({ ...brief, deadline: v }), 'Needed by (optional) YYYY-MM-DD')}
          <Btn label={data.brief ? 'Update brief' : 'Send brief to creator'} disabled={brief.brief.trim().length < 5}
            onPress={() => void run(() => apiService.put(`/bookings/${bookingId}/brief`, { brief: brief.brief, reference_link: brief.reference_link || null, deadline: brief.deadline || null }), 'Brief saved')} />
        </View>
      ) : data.brief ? (
        <View style={[styles.box, { backgroundColor: colors.background }]}>
          <Text style={{ color: colors.text }}>{data.brief.brief}</Text>
          {data.brief.reference_link ? <Text style={{ color: colors.primary, marginTop: 4 }} onPress={() => void Linking.openURL(data.brief!.reference_link!)}>Reference link</Text> : null}
          {data.brief.deadline ? <Text style={{ color: colors.textSecondary, marginTop: 4 }}>Needed by {data.brief.deadline}</Text> : null}
        </View>
      ) : <Text style={{ color: colors.textSecondary }}>The client has not added a brief yet.</Text>}

      <Text style={[styles.label, { color: colors.text, marginTop: Spacing.md }]}>Delivered work</Text>
      {data.deliverables.length === 0 ? <Text style={{ color: colors.textSecondary }}>Nothing delivered yet.</Text> : data.deliverables.map((d, i) => (
        <View key={d.id} style={[styles.box, { backgroundColor: colors.background, marginBottom: 8 }]}>
          <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>Delivery {i + 1} · {d.status.replace('_', ' ')}</Text>
          {(d.links || []).map((l) => <Text key={l} style={{ color: colors.primary, marginTop: 2 }} onPress={() => void Linking.openURL(l)}>{l}</Text>)}
          {d.note ? <Text style={{ color: colors.text, marginTop: 4 }}>{d.note}</Text> : null}
          {d.review_note ? <Text style={{ color: '#B45309', marginTop: 4 }}>Client asked: {d.review_note}</Text> : null}
        </View>
      ))}

      {data.can_submit ? (
        <View style={{ gap: 8, marginTop: Spacing.sm }}>
          <Text style={[styles.label, { color: colors.text }]}>{latest ? 'Submit the revised work' : 'Submit your finished work'}</Text>
          {input(links, setLinks, 'Paste links to the files (Drive, Dropbox, WeTransfer). One per line.', true)}
          {input(note, setNote, 'Note to the client (optional)')}
          <Btn label="Submit for review" disabled={asLinks().length === 0}
            onPress={() => void run(async () => { const r = await apiService.post(`/bookings/${bookingId}/deliverables`, { links: asLinks(), note: note || null }); setLinks(''); setNote(''); return r; }, 'Work submitted')} />
        </View>
      ) : null}

      {data.can_review && latest ? (
        <View style={[styles.box, { backgroundColor: colors.background, gap: 8, marginTop: Spacing.sm }]}>
          <Text style={[styles.label, { color: colors.text }]}>Happy with the work?</Text>
          <Text style={{ color: colors.textSecondary }}>Approving releases the payment to the creator. Revisions used: {data.revisions_used} of {data.revisions_included}.</Text>
          <Btn label="Approve and release payment" onPress={() => void run(() => apiService.post(`/bookings/${bookingId}/deliverables/${latest.id}/review`, { action: 'approve' }), 'Approved')} />
          {data.revisions_used < data.revisions_included ? (
            <>
              {input(revNote, setRevNote, 'What should change?', true)}
              <Btn outline label="Ask for a revision" disabled={!revNote.trim()}
                onPress={() => void run(async () => { const r = await apiService.post(`/bookings/${bookingId}/deliverables/${latest.id}/review`, { action: 'revision', note: revNote }); setRevNote(''); return r; }, 'Revision requested')} />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, marginBottom: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: 8 },
  label: { fontSize: FontSizes.md, fontWeight: '600', marginBottom: 6 },
  box: { borderRadius: BorderRadius.md, padding: 10 },
  input: { borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: 10, paddingVertical: 8 },
  btn: { borderRadius: BorderRadius.md, paddingVertical: 11, alignItems: 'center' },
});
