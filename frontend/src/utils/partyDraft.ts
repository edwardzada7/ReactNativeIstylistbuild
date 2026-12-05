import { useSyncExternalStore } from 'react';

export interface PartyLine {
  provider_id: number;
  provider_name: string;
  service_id: number;
  service_name: string;
  price: number;
  duration: number;
  booking_date: string;
  booking_time: string;
  staff_id?: number | string | null;
  service_mode?: 'in_store' | 'home';
  customer_address?: string;
  customer_latitude?: number;
  customer_longitude?: number;
}

export interface PartyMember {
  key: string;
  name: string;
  member_auth_id?: string | null;
  email?: string;
  whatsapp?: string;
  lines: PartyLine[];
}

export const GROUP_TYPES: { value: string; label: string }[] = [
  { value: 'family', label: 'Family' },
  { value: 'friends', label: 'Friends' },
  { value: 'colleagues', label: 'Colleagues' },
  { value: 'bridal', label: 'Bridal party' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'corporate', label: 'Corporate event' },
  { value: 'school', label: 'School / graduation' },
  { value: 'other', label: 'Other' },
];

export interface PartyDraft {
  title: string;
  groupType: string;
  members: PartyMember[];
  /** The member the next booking-screen confirm will add a service to. */
  addingFor: string | null;
}

export const MAX_PARTY_MEMBERS = 15;

const empty = (): PartyDraft => ({ title: '', groupType: 'friends', members: [], addingFor: null });
let draft: PartyDraft = empty();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const partyDraft = {
  get: () => draft,
  set(next: PartyDraft) {
    draft = next;
    emit();
  },
  patch(p: Partial<PartyDraft>) {
    draft = { ...draft, ...p };
    emit();
  },
  reset() {
    draft = empty();
    emit();
  },
  addMember(name: string, member_auth_id?: string | null, contact?: { email?: string; whatsapp?: string }) {
    if (draft.members.length >= MAX_PARTY_MEMBERS) return false;
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    draft = { ...draft, members: [...draft.members, { key, name: name.trim(), member_auth_id: member_auth_id || null, email: contact?.email, whatsapp: contact?.whatsapp, lines: [] }] };
    emit();
    return true;
  },
  removeMember(key: string) {
    draft = { ...draft, members: draft.members.filter((m) => m.key !== key) };
    emit();
  },
  addLine(memberKey: string, line: PartyLine) {
    draft = {
      ...draft,
      addingFor: null,
      members: draft.members.map((m) => (m.key === memberKey ? { ...m, lines: [...m.lines, line] } : m)),
    };
    emit();
  },
  removeLine(memberKey: string, index: number) {
    draft = {
      ...draft,
      members: draft.members.map((m) => (m.key === memberKey ? { ...m, lines: m.lines.filter((_, i) => i !== index) } : m)),
    };
    emit();
  },
};

export function usePartyDraft(): PartyDraft {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => draft,
    () => draft,
  );
}
