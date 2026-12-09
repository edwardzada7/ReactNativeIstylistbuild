import React, { useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { aiService } from '../../services/ai.service';
import { AiAnswerLinks, AiLink } from './AiAnswerLinks';

type Msg = { role: 'user' | 'assistant'; content: string; links?: AiLink[] };
const SUGGESTIONS = ['How do I reschedule a booking?', 'What fees does iStylist charge?', 'When do sellers get paid?'];

/** Quick Q&A helper above the support form. Hands over to the ticket form when unsure. */
export function SupportAssistant({ onTicket }: { onTicket: () => void }) {
  const { colors } = useTheme();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const send = async (q?: string) => {
    const content = (q ?? text).trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setText('');
    setBusy(true);
    try {
      const r = await aiService.support(next.slice(-10));
      setMsgs([...next, { role: 'assistant', content: r.reply || "Sorry, I couldn't answer that.", links: r.links || [] }]);
      if (r.suggest_ticket) setTicket(true);
    } catch (e: any) {
      setMsgs([...next, { role: 'assistant', content: e?.friendlyMessage || 'The assistant is unavailable right now. Please use the form below.' }]);
      setTicket(true);
    } finally {
      setBusy(false);
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Ionicons name="sparkles" size={18} color={colors.primary} />
        <Text style={{ color: colors.text, fontWeight: '700', marginLeft: 6 }}>Ask our assistant</Text>
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 12, marginVertical: 6 }}>
        Quick answers about bookings, fees and payouts. It can make mistakes; for anything about your money or account, send us a message below.
      </Text>
      {msgs.length === 0 && (
        <View style={styles.chips}>
          {SUGGESTIONS.map((s) => (
            <TouchableOpacity key={s} onPress={() => send(s)} style={[styles.chip, { borderColor: colors.border }]}>
              <Text style={{ color: colors.primary, fontSize: 12 }}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {msgs.length > 0 && (
        <ScrollView ref={scroller} style={{ maxHeight: 260 }} nestedScrollEnabled>
          {msgs.map((m, i) => (
            <View key={i} style={[styles.bubble, m.role === 'user' ? { backgroundColor: colors.primary, alignSelf: 'flex-end' } : { backgroundColor: colors.background, alignSelf: 'flex-start' }]}>
              <Text style={{ color: m.role === 'user' ? '#fff' : colors.text }}>{m.content}</Text>
              {m.role === 'assistant' && m.links?.length ? <AiAnswerLinks links={m.links} hide={['support']} /> : null}
            </View>
          ))}
          {busy && <ActivityIndicator size="small" style={{ alignSelf: 'flex-start', margin: 6 }} />}
        </ScrollView>
      )}
      {ticket && (
        <TouchableOpacity onPress={onTicket} style={[styles.ticketBtn, { borderColor: colors.primary }]}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Send a message to our team</Text>
        </TouchableOpacity>
      )}
      <View style={[styles.row, { marginTop: 8 }]}>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
          placeholder="Type your question..."
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          maxLength={500}
          onSubmitEditing={() => send()}
          returnKeyType="send"
        />
        <TouchableOpacity onPress={() => send()} disabled={busy || !text.trim()} style={[styles.sendBtn, { backgroundColor: colors.primary, opacity: busy || !text.trim() ? 0.5 : 1 }]} accessibilityLabel="Send">
          <Ionicons name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 },
  bubble: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 6, maxWidth: '85%' },
  ticketBtn: { borderWidth: 1, borderRadius: 10, padding: 10, alignItems: 'center', marginTop: 6 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginRight: 8 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
