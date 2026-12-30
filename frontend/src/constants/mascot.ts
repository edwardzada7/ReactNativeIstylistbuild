// Generated from the iStylist mascot sheets. Two characters (male / female), 8 expressions each.
// Names follow the artwork: wave (walking, waving), waiting (bored, thought bubble), rushing (running, checking watch), sad (crying), beauty (heart eyes + brush), shopping (sunglasses + bags), celebrate (confetti), booked (thumbs up + ticket).
/* eslint-disable @typescript-eslint/no-var-requires */
export type MascotGender = 'male' | 'female';
export type MascotExpression = 'wave' | 'shopping' | 'beauty' | 'celebrate' | 'booked' | 'waiting' | 'rushing' | 'sad';
export type MascotCharacter = 'winged_male' | 'winged_female' | 'suit_male' | 'suit_female';

const SET: Record<string, 'hair' | 'suit'> = { wave: 'hair', waiting: 'hair', rushing: 'hair', sad: 'hair', shopping: 'suit', beauty: 'suit', celebrate: 'suit', booked: 'suit' };

export const MASCOT_EMOJI: Record<string, any> = {
  female_hair_wave: require('../../assets/mascot/female_hair_wave.webp'),
  female_hair_rushing: require('../../assets/mascot/female_hair_rushing.webp'),
  female_hair_sad: require('../../assets/mascot/female_hair_sad.webp'),
  female_hair_waiting: require('../../assets/mascot/female_hair_waiting.webp'),
  female_suit_beauty: require('../../assets/mascot/female_suit_beauty.webp'),
  female_suit_booked: require('../../assets/mascot/female_suit_booked.webp'),
  female_suit_celebrate: require('../../assets/mascot/female_suit_celebrate.webp'),
  female_suit_shopping: require('../../assets/mascot/female_suit_shopping.webp'),
  male_hair_wave: require('../../assets/mascot/male_hair_wave.webp'),
  male_hair_rushing: require('../../assets/mascot/male_hair_rushing.webp'),
  male_hair_sad: require('../../assets/mascot/male_hair_sad.webp'),
  male_hair_waiting: require('../../assets/mascot/male_hair_waiting.webp'),
  male_suit_beauty: require('../../assets/mascot/male_suit_beauty.webp'),
  male_suit_booked: require('../../assets/mascot/male_suit_booked.webp'),
  male_suit_celebrate: require('../../assets/mascot/male_suit_celebrate.webp'),
  male_suit_shopping: require('../../assets/mascot/male_suit_shopping.webp'),
};

export const MASCOT_CHARACTER: Record<MascotCharacter, any> = {
  suit_female: require('../../assets/mascot/char_suit_female.webp'),
  suit_male: require('../../assets/mascot/char_suit_male.webp'),
  winged_female: require('../../assets/mascot/char_winged_female.webp'),
  winged_male: require('../../assets/mascot/char_winged_male.webp'),
};

export function mascotSource(expression: MascotExpression, gender: MascotGender) {
  return MASCOT_EMOJI[`${gender}_${SET[expression]}_${expression}`];
}

/** Stable gender when the user has not chosen one: use their profile gender if known, else alternate by id. */
export function pickMascotGender(user?: { gender?: string | null; auth_id?: string | null } | null): MascotGender {
  const g = String(user?.gender || '').toLowerCase();
  if (g.startsWith('m')) return 'male';
  if (g.startsWith('f') || g === 'woman') return 'female';
  const id = String(user?.auth_id || '');
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 2 === 0 ? 'female' : 'male';
}
