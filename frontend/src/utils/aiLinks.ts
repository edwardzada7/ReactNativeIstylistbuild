/** Turns the helper's link keys (see AI_LINKS in backend/ai_routes.py) into app screens. */
export function aiLinkRoute(key: string, isProvider: boolean): any {
  if (key.startsWith('guide:')) return { pathname: '/settings/how-it-works', params: { topic: key.slice(6) } };
  switch (key) {
    case 'find': return '/(tabs)/search';
    case 'bookings': return isProvider ? '/(provider)/bookings' : '/(tabs)/bookings';
    case 'messages': return isProvider ? '/(provider)/messages' : '/(tabs)/messages';
    case 'wallet': return isProvider ? '/(provider)/wallet' : '/(tabs)/wallet';
    case 'events': return '/events';
    case 'shop': return isProvider ? '/(provider)/shop' : '/(tabs)/shop';
    case 'group_new': return '/party/new';
    case 'groups': return '/party';
    case 'profile': return isProvider ? '/(provider)/profile' : '/(tabs)/profile';
    case 'support': return '/settings/help';
    default: return '/settings/how-it-works';
  }
}
