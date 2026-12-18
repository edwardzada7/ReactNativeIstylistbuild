import apiService from './api';

export type FeePreview = { amount: number; commission_percent: number; fee: number; vat: number; vat_mode: 'inclusive' | 'added'; vat_percent: number; provider_net: number; platform_net: number };
export type StatementLine = { kind: 'booking' | 'job'; ref: string; date?: string | null; gross: number; fee: number; vat: number; vat_mode?: string | null; net: number };
export type Statement = { month: string; totals: { gross: number; fee: number; vat: number; net: number }; lines: StatementLine[] };

export const feesService = {
  preview: async (amount: number, kind: 'job' | 'booking' = 'job'): Promise<FeePreview> => (await apiService.get('/fees/preview', { params: { amount, kind } })).data,
  statement: async (month?: string): Promise<Statement> => (await apiService.get('/fees/my-statement', { params: month ? { month } : {} })).data,
};
