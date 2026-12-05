import AsyncStorage from '@react-native-async-storage/async-storage';

// Device preferences that belong to the phone, not the account: they survive logout.
const KEEP = ['@istylist_season_choice', '@istylist_season_fx', '@istylist_season_cache'];

/** Clears saved account data on logout but keeps theme choices. */
export async function clearAccountStorage(): Promise<void> {
  // Tips and tours are stored per account id, so they also survive logout (no repeat tour on next sign-in).
  const allKeys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
  const keep = [...KEEP, ...allKeys.filter((k) => k.startsWith('@istylist_tip_'))];
  const kept = await AsyncStorage.multiGet(keep).catch(() => [] as [string, string | null][]);
  await AsyncStorage.clear();
  const restore = kept.filter(([, v]) => v != null) as [string, string][];
  if (restore.length) await AsyncStorage.multiSet(restore).catch(() => undefined);
}
