import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { CRMessage, customRequestsService, errText } from '../../services/customRequests.service';

// Chat about one offer. Polls every 8 seconds while open. Phone numbers, emails and links are blocked by the server.
export function ApplicationChat({ applicationId, unread, startOpen, onRead }: { applicationId: number; unread?: number; startOpen?: boolean; onRead?: () => void }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(!!startOpen);
  const [msgs, setMsgs] = useState<CRMessage[]>([]);
  const [me, setMe] = useState('');
  const [canSend, setCanSend] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await customRequestsService.messages(applicationId);
      setMsgs(r?.messages || []); setMe(r?.me || ''); setCanSend(r?.open !== false);
      if (onRead) onRead();
    } catch { /* keep what we have */ }
  }, [applicationId, onRead]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [open, load]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try { await customRequestsService.send(applicationId, body); setText(''); await load(); }
    catch (e: any) { Alert.alert('Message not sent', errText(e)); }
    finally { setSending(false); }
  };

  return (
    <View style={{ marginTop: 8 }}>
      <TouchableOpacity onPress={() => setOpen((v) => !v)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingVertical: 8, alignItems: 'center' }} accessibilityRole="button" accessibilityLabel="Messages">
        <Text style={{ color: colors.text, fontWeight: '700' }}>{open ? 'Hide messages' : `Messages${unread ? ` (${unread} new)` : ''}`}</Text>
      </TouchableOpacity>
      {open ? (
        <View style={{ marginTop: 8, padding: 10, borderRadius: BorderRadius.md, backgroundColor: colors.surface, gap: 6 }}>
          {msgs.length === 0 ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>No messages yet. Ask about price, timing or details here.</Text> : null}
          {msgs.map((m) => (
            <View key={m.id} style={{ alignSelf: m.sender_auth_id === me ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: m.sender_auth_id === me ? colors.primary : colors.background, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, borderWidth: m.sender_auth_id === me ? 0 : 1, borderColor: colors.border }}>
              <Text style={{ color: m.sender_auth_id === me ? '#fff' : colors.text }}>{m.body}</Text>
            </View>
          ))}
          {canSend ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TextInput value={text} onChangeText={setText} maxLength={1000} placeholder="Write a message" placeholderTextColor={colors.textSecondary} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 8, color: colors.text, backgroundColor: colors.background }} />
              <TouchableOpacity onPress={send} disabled={sending || !text.trim()} style={{ backgroundColor: colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: 16, justifyContent: 'center', opacity: sending || !text.trim() ? 0.5 : 1 }} accessibilityRole="button" accessibilityLabel="Send"><Text style={{ color: '#fff', fontWeight: '700' }}>Send</Text></TouchableOpacity>
            </View>
          ) : <Text style={{ color: colors.textSecondary, fontSize: 12 }}>This conversation is closed.</Text>}
          <Text style={{ color: colors.textSecondary, fontSize: 11 }}>Phone numbers, emails and links can’t be shared. Keep everything in iStylist so you stay protected.</Text>
        </View>
      ) : null}
    </View>
  );
}
