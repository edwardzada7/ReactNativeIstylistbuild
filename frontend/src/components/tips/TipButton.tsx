import React, { useCallback, useEffect, useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { tipsService } from '../../services/tips.service';
import { TipSheet } from './TipSheet';

/** "Say thanks with a tip" button that turns into "Tip sent" once a tip exists. Only render it for a finished booking or job. */
export function TipButton({ bookingId, quoteId, baseAmount }: { bookingId?: number; quoteId?: number; baseAmount?: number | null }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [show, setShow] = useState(true);

  const check = useCallback(() => {
    tipsService.info({ booking_id: bookingId, quote_id: quoteId })
      .then((i) => { setSent(!i.eligible && !!i.already); setShow(i.eligible || !!i.already); })
      .catch(() => setShow(false));
  }, [bookingId, quoteId]);
  useEffect(() => { check(); }, [check]);

  if (!show) return null;
  return (
    <>
      <TouchableOpacity onPress={() => !sent && setOpen(true)} disabled={sent} accessibilityRole="button" accessibilityLabel={sent ? 'Tip sent' : 'Say thanks with a tip'}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary, borderRadius: BorderRadius.md, paddingVertical: 12, marginTop: 8, opacity: sent ? 0.7 : 1 }}>
        <Ionicons name={sent ? 'heart' : 'heart-outline'} size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '800' }}>{sent ? 'Tip sent. Thank you!' : 'Say thanks with a tip'}</Text>
      </TouchableOpacity>
      <TipSheet visible={open} onClose={() => setOpen(false)} onSent={check} bookingId={bookingId} quoteId={quoteId} baseAmount={baseAmount} />
    </>
  );
}
