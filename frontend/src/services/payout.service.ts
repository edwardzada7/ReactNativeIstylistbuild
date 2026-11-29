import apiService from './api';

export interface PayoutBank { code: string; name: string }
export interface PayoutAccount {
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  name_match?: boolean | null;
}

export const payoutService = {
  async getBanks(): Promise<PayoutBank[]> {
    const r = await apiService.get<any>('/payout/banks');
    return r?.banks ?? [];
  },
  async resolve(bankCode: string, accountNumber: string): Promise<{ account_name: string; name_match: boolean | null }> {
    return apiService.post<any>('/payout/resolve', { bank_code: bankCode, account_number: accountNumber });
  },
  async getAccount(): Promise<PayoutAccount | null> {
    const r = await apiService.get<any>('/payout/account');
    return r?.account ?? null;
  },
  async saveAccount(bankCode: string, accountNumber: string): Promise<PayoutAccount> {
    const r = await apiService.put<any>('/payout/account', { bank_code: bankCode, account_number: accountNumber });
    return r?.account;
  },
};
