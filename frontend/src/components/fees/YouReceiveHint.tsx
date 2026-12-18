import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { feesService, FeePreview } from '../../services/fees.service';

const money = (n: number) => `₦${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

/** Under a provider's price field: what they receive after iStylist's fee (and VAT on that fee when it is switched on). Customers still pay the price shown. */
export function YouReceiveHint({ amount, kind = 'job' }: { amount: number; kind?: 'job' | 'booking' }) {
  const { colors } = useTheme();
  const [p, setP] = useState<FeePreview | null>(null);
  useEffect(() => {
    if (!amount || amount <= 0) { setP(null); return; }
    let alive = true;
    const t = setTimeout(() => { feesService.preview(amount, kind).then((r) => alive && setP(r)).catch(() => alive && setP(null)); }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [amount, kind]);
  if (!p || !(p.fee > 0)) return null;
  const vat = p.vat > 0 ? (p.vat_mode === 'added' ? ` + ${money(p.vat)} VAT on the fee` : ` incl. ${money(p.vat)} VAT`) : '';
  return <Text style={{ color: colors.textSecondary, fontSize: 12 }}>You receive {money(p.provider_net)} after iStylist's fee of {money(p.fee)}{vat}</Text>;
}
