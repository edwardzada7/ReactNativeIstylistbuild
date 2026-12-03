import AsyncStorage from '@react-native-async-storage/async-storage';

// Device preferences that belong to the phone, not the account: they survive logout.
const KEEP = ['@istylist_season_choice', '@istylist_season_fx', '@istylist_season_cache'];

/** Clears saved account data on logout but keeps theme choices. */
export async function clearAccountStorage(): Promise<void> {
  const kept = await AsyncStorage.multiGet(KEEP).catch(() => [] as [string, string | null][]);
  await AsyncStorage.clear();
  const restore = kept.filter(([, v]) => v != null) as [string, string][];
  if (restore.length) await AsyncStorage.multiSet(restore).catch(() => undefined);
}
