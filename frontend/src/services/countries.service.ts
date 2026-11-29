import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from './api';

export interface Country { code: string; name: string; flag: string; currency: string; symbol: string; dial_code: string; emergency_number: string; timezone: string }
interface CountryList { default_country: string; countries: Country[] }

const KEY = 'ISTYLIST_VIEWER_COUNTRY';
let cache: Promise<CountryList> | null = null;

export const countriesService = {
  /** Enabled countries (cached for the session). Falls back to no list if the call fails. */
  load(): Promise<CountryList> {
    if (!cache) {
      cache = apiService.get<CountryList>('/countries').catch(() => {
        cache = null;
        return { default_country: 'NG', countries: [] } as CountryList;
      });
    }
    return cache;
  },
  async getChoice(): Promise<string | null> {
    try { return (await AsyncStorage.getItem(KEY)) || null; } catch { return null; }
  },
  async setChoice(code: string): Promise<void> {
    try { await AsyncStorage.setItem(KEY, code); } catch { /* ignore */ }
  },
  /** Country code to filter provider lists by; undefined while fewer than 2 countries are live. */
  async viewerFilter(): Promise<string | undefined> {
    const { countries, default_country } = await this.load();
    if (!countries || countries.length < 2) return undefined;
    const mine = ((await this.getChoice()) || default_country || 'NG').toUpperCase();
    return countries.some((c) => c.code === mine) ? mine : default_country || 'NG';
  },
};
