import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (authId: string | undefined | null, id: string) => `@istylist_tip_${authId || 'guest'}_${id}`;

export async function tipSeen(authId: string | undefined | null, id: string): Promise<boolean> {
  try { return (await AsyncStorage.getItem(key(authId, id))) === '1'; } catch { return false; }
}

export async function markTipSeen(authId: string | undefined | null, id: string): Promise<void> {
  try { await AsyncStorage.setItem(key(authId, id), '1'); } catch { /* ignore */ }
}
