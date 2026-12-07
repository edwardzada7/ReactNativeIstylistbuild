// Defensive normalizers for the production API.
// Different endpoints occasionally use slightly different field names for the
// same concept (e.g. business_name vs name vs stylist_name). These helpers
// pick the first available value so the UI never crashes on a missing/renamed
// field and always renders a sane fallback instead of blank/undefined text.
import { Provider, Service, Review, Category, Booking } from '../types';

const pick = (obj: any, keys: string[], fallback: any = undefined) => {
  if (!obj) return fallback;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return fallback;
};

export function normalizeService(raw: any): Service {
  return {
    id: String(pick(raw, ['id', 'sub_service_id', 'service_id'], '')),
    provider_id: String(pick(raw, ['provider_id', 'stylist_id'], '')),
    // Real production shape uses `sub_service_name` on provider-service rows
    // (e.g. { sub_service_id: "haircut", sub_service_name: "Haircut", ... })
    // and plain `name` on catalog rows (e.g. /catalog/sub-services). Both are
    // covered here so a real name is always shown instead of the "Service"
    // placeholder that silently rendered everywhere before this fix.
    name: pick(raw, ['name', 'sub_service_name', 'service_name', 'title'], 'Service'),
    description: pick(raw, ['description', 'details'], ''),
    price: Number(pick(raw, ['price', 'default_price', 'amount', 'cost'], 0)),
    duration: Number(
      pick(raw, ['duration_minutes', 'default_duration', 'duration', 'minutes'], 30)
    ),
    category: pick(raw, ['category', 'category_name', 'category_id', 'service_category']),
    is_active: pick(raw, ['is_active', 'active'], true),
    category_id: pick(raw, ['category_id'], undefined),
    service_group: pick(raw, ['service_id'], undefined),
    in_store: pick(raw, ['in_store'], undefined),
    home_service: pick(raw, ['home_service'], undefined),
  } as Service;
}

export function normalizeProvider(raw: any): Provider {
  const servicesRaw =
    pick(raw, ['services', 'provider_services', 'catalog_services'], []) || [];
  const images = pick(raw, ['portfolio_images', 'images', 'gallery', 'photos'], []) || [];
  const profileImageUrl = pick(raw, [
    'avatarUrl',
    'profileImage',
    'profile_image_url',
    'avatar_url',
    'avatar',
    'photo_url',
    'photo',
    'image',
    'profile_photo',
  ]);
  const city = pick(raw, ['city']);
  const country = pick(raw, ['country']);
  const locationAddress = pick(raw, ['location_address', 'address', 'location']);
  const location = locationAddress || [city, country].filter(Boolean).join(', ');
  const firstName = pick(raw, ['firstName', 'first_name']);
  const lastName = pick(raw, ['lastName', 'last_name']);
  const businessName = pick(
    raw,
    ['businessName', 'business_name', 'name', 'full_name', 'stylist_name'],
    'Stylist'
  );
  const ratingSource = pick(raw, ['rating', 'average_rating', 'avg_rating'], 0);
  const ratingValue = typeof ratingSource === 'object'
    ? pick(ratingSource, ['average', 'average_rating', 'avg_rating', 'value'], 0)
    : ratingSource;
  const reviewCountSource = pick(raw, ['review_count', 'ratingCount', 'rating_count', 'reviews_count', 'total_reviews'], 0);
  const reviewCountValue = typeof reviewCountSource === 'object'
    ? pick(reviewCountSource, ['count', 'review_count', 'rating_count', 'total'], 0)
    : reviewCountSource;

  const verificationSource = raw?.user || raw?.profile || raw?.stylist || raw;
  const verificationStatus = String(pick(verificationSource, ['kyc_status', 'verification_status'], '')).toLowerCase();
  const verificationFlag = pick(verificationSource, ['isKycVerified', 'is_kyc_verified', 'kyc_verified', 'is_verified', 'verified'], undefined);
  const isKycVerified = verificationStatus === 'verified' || (Boolean(verificationFlag) && !['pending', 'rejected', 'unverified', 'false'].includes(verificationStatus));

  return {
    id: String(pick(raw, ['id', 'provider_id'], '')),
    user_id: String(pick(raw, ['auth_id', 'user_id'], '')),
    business_name: businessName,
    provider_type: pick(raw, ['provider_type'], undefined),
    growth_level: pick(raw, ['growth_level'], undefined),
    is_certified: Boolean(raw?.is_certified),
    gender: raw?.gender || null,
    available_genders: Array.isArray(raw?.available_genders) ? raw.available_genders : [],
    certification_name: pick(raw, ['certification_name'], undefined),
    certification_specialty: pick(raw, ['certification_specialty'], undefined),
    account_type: pick(raw, ['account_type'], undefined),
    workspace_photos: Array.isArray(raw?.workspace_photos) ? raw.workspace_photos.filter((u: any) => typeof u === 'string') : [],
    bio: pick(raw, ['bio', 'about', 'description'], ''),
    category_id: String(pick(raw, ['category_id', 'category'], '')),
    category: pick(raw, ['category', 'category_name', 'specialty']),
    primary_category: pick(raw, ['primary_category', 'category_id'], undefined),
    primary_service: pick(raw, ['primary_service'], undefined),
    rating: Number(ratingValue) || 0,
    review_count: Number(reviewCountValue) || 0,
    price_range: pick(raw, ['price_range', 'price_level'], '\u20A6\u20A6'),
    location: location || 'Location not set',
    location_address: locationAddress || location || null,
    latitude: pick(raw, ['latitude', 'lat']),
    longitude: pick(raw, ['longitude', 'lng']),
    area_id: pick(raw, ['area_id'], undefined),
    area_name: pick(raw, ['area_name'], undefined),
    distance_km: pick(raw, ['distance_km'], undefined),
    travel_radius_km: pick(raw, ['travel_radius_km'], undefined),
    travel_fee_per_km: pick(raw, ['travel_fee_per_km'], undefined),
    home_service_in_range: pick(raw, ['home_service_in_range'], undefined),
    images: Array.isArray(images) ? images : [],
    services: Array.isArray(servicesRaw) ? servicesRaw.map(normalizeService) : [],
    is_verified: isKycVerified,
    is_available: pick(raw, ['is_available', 'available'], true) !== false,
    response_time: pick(raw, ['response_time']),
    completion_rate: pick(raw, ['completion_rate']),
    created_at: pick(raw, ['created_at'], ''),
    avatar: profileImageUrl,
    profile_image_url: profileImageUrl,
    avatarUrl: pick(raw, ['avatarUrl', 'avatar_url'], profileImageUrl),
    profileImage: pick(raw, ['profileImage', 'profile_image'], profileImageUrl),
    businessName,
    ratingCount: Number(reviewCountValue) || 0,
    isKycVerified,
    firstName,
    lastName,
  } as Provider;
}

export function normalizeReview(raw: any): Review {
  return {
    id: String(pick(raw, ['id', 'review_id'], '')),
    booking_id: String(pick(raw, ['booking_id'], '')),
    provider_id: String(pick(raw, ['provider_id'], '')),
    customer_id: String(pick(raw, ['customer_id', 'user_id'], '')),
    customer_name: pick(raw, ['customer_name', 'reviewer_name', 'name'], 'Customer'),
    rating: Number(pick(raw, ['rating', 'stars'], 0)),
    comment: pick(raw, ['comment', 'review', 'text', 'feedback'], ''),
    images: pick(raw, ['images'], []),
    created_at: pick(raw, ['created_at', 'member_since'], ''),
  } as Review;
}

function deriveDateTime(scheduledAt: string): { date: string; time: string } {
  if (!scheduledAt) return { date: '', time: '' };
  const d = new Date(scheduledAt);
  if (isNaN(d.getTime())) return { date: scheduledAt, time: '' };
  const date = d.toISOString().slice(0, 10);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return { date, time };
}

// Reduces a value that may be a string or a small address object to display text.
const asText = (value: any): string => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const direct = value.formatted_address || value.location_address || value.address || value.name || value.label;
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    return [value.street, value.city, value.state, value.country].filter((part) => typeof part === 'string' && part.trim()).join(', ');
  }
  return '';
};

const firstText = (...values: any[]): string | undefined => {
  for (const value of values) {
    const text = asText(value);
    if (text) return text;
  }
  return undefined;
};

// The customer's location can come back in several shapes depending on the
// endpoint: flat booking fields (customer_address, customer_location, ...), the
// booking's own `location`, or a nested customer/user object whose address may
// be one string or split into city/state/country. The old code only looked in
// the nested object, so cards showed "Location not provided" even when the
// customer had saved a location.
function resolveCustomerAddress(raw: any): string | undefined {
  const customer = raw?.customer || raw?.customer_profile || raw?.user || raw?.customer_details || null;
  const cityStateCountry = [customer?.city, customer?.state, customer?.country]
    .filter((part) => typeof part === 'string' && part.trim())
    .join(', ');
  return firstText(
    raw?.customer_address,
    raw?.customer_location,
    raw?.customer_location_address,
    raw?.service_location,
    raw?.location_address,
    raw?.address,
    raw?.location,
    customer?.location_address,
    customer?.address,
    customer?.location,
    cityStateCountry,
    raw?.customer_area_name,
    raw?.customer_area
  );
}

export function normalizeBooking(raw: any): Booking {
  // GROUND TRUTH (Phase 6): the production booking object uses SEPARATE
  // `booking_date` ("YYYY-MM-DD") + `booking_time` (raw slot string, e.g.
  // "10:00") fields - NOT a single combined `scheduled_at` ISO datetime.
  // Prioritize those exact fields; only fall back to a combined
  // scheduled_at/date_time shape for older/other endpoints that might
  // still use it.
  const bookingDate = pick(raw, ['booking_date'], '');
  const bookingTime = pick(raw, ['booking_time'], '');
  let date = bookingDate;
  let time = bookingTime;
  let scheduledAt = pick(raw, ['scheduled_at', 'date_time'], '');
  if ((!bookingDate || !bookingTime) && scheduledAt) {
    const derived = deriveDateTime(scheduledAt);
    date = date || derived.date;
    time = time || derived.time;
  }
  if (!scheduledAt && bookingDate) {
    scheduledAt = bookingTime ? `${bookingDate}T${bookingTime}` : bookingDate;
  }
  // `services` is the real (plural) field on the booking object - a
  // single-service booking still has one entry in that array.
  const servicesList = Array.isArray(raw?.services) ? raw.services : [];
  const firstService = servicesList[0] || {};

  return {
    id: String(pick(raw, ['id', 'booking_id'], '')),
    customer_id: String(pick(raw, ['customer_id', 'user_id'], '')),
    customer_auth_id: pick(raw, ['customer_auth_id']),
    no_show_reported_by: pick(raw, ['no_show_reported_by']),
    no_show_reporter_role: pick(raw, ['no_show_reporter_role']),
    no_show_reason: pick(raw, ['no_show_reason']),
    no_show_deadline: pick(raw, ['no_show_deadline']),
    checked_in_at: pick(raw, ['checked_in_at']),
    session_started_at: pick(raw, ['session_started_at']),
    dispute_reason: pick(raw, ['dispute_reason']),
    provider_id: String(pick(raw, ['provider_id', 'stylist_id'], '')),
    provider_auth_id: pick(raw, ['provider_auth_id', 'stylist_auth_id'], /^\d+$/.test(String(raw?.provider_id ?? '')) ? undefined : raw?.provider_id || undefined),
    service_id: String(pick(raw, ['service_id'], firstService.service_id ?? firstService.id ?? firstService.sub_service_id ?? '')),
    service_name: pick(raw, ['service_name', 'service_title'], firstService.service_name || firstService.sub_service_name || firstService.name || 'Service'),
    provider_name: pick(raw, ['provider_name', 'stylist_name', 'business_name', 'provider_display_name'], 'Provider'),
    customer_name: pick(raw, ['customer_name', 'customer_display_name']),
    customer_profile_image_url: pick(raw.customer || raw.customer_profile || raw.user, ['profile_image_url', 'avatarUrl', 'avatar_url', 'avatar', 'photo_url']),
    customer_address: resolveCustomerAddress(raw),
    customer_phone: firstText(
      raw?.customer_phone,
      raw?.customer_phone_number,
      (raw?.customer || raw?.customer_profile || raw?.user)?.phone,
      (raw?.customer || raw?.customer_profile || raw?.user)?.phone_number
    ),
    customer_email: firstText(
      raw?.customer_email,
      (raw?.customer || raw?.customer_profile || raw?.user)?.email
    ),
    service_category: firstText(
      raw?.service_category,
      raw?.category_name,
      raw?.category,
      firstService.category_name,
      firstService.category,
      firstService.service_category
    ),
    service_type: firstText(raw?.service_type, raw?.booking_type, raw?.location_type, firstService.service_type),
    staff_name: firstText(raw?.staff_name, raw?.staff?.name),
    staff_gender: firstText(raw?.staff_gender, raw?.staff?.gender),
    provider_gender: firstText(raw?.provider_gender),
    provider_confirmed_at: raw?.provider_confirmed_at ?? null,
    awaiting_customer_confirmation: !!raw?.awaiting_customer_confirmation || (String(raw?.status) === 'confirmed' && !!raw?.provider_confirmed_at),
    confirmer_name: firstText(raw?.confirmer_name),
    is_group: !!raw?.is_group,
    group_id: raw?.group_id ?? null,
    group_title: firstText(raw?.group_title),
    group_type: firstText(raw?.group_type),
    group_for_name: firstText(raw?.group_for_name),
    group_for_me: !!raw?.group_for_me,
    provider_area: firstText(raw?.provider_area),
    customer_gender: firstText(raw?.customer_gender),
    customer_area: firstText(raw?.customer_area_name, raw?.customer_area),
    provider_avatar: pick(raw, ['provider_avatar', 'provider_image', 'avatar']),
    scheduled_at: scheduledAt,
    date: pick(raw, ['date'], date),
    time: pick(raw, ['time'], time),
    status: pick(raw, ['status'], 'pending'),
    total_amount: Number(pick(raw, ['total_amount', 'amount', 'price', 'total'], 0)),
    total_duration: raw?.total_duration != null ? Number(raw.total_duration) : undefined,
    services: servicesList.map((s: any) => ({
      service_id: s.service_id ?? s.id,
      service_name: s.service_name || s.sub_service_name || s.name || 'Service',
      duration_minutes: s.duration_minutes != null ? Number(s.duration_minutes) : undefined,
      price: s.price != null ? Number(s.price) : undefined,
    })),
    platform_fee_amount: pick(raw, ['platform_fee_amount']) != null ? Number(pick(raw, ['platform_fee_amount'])) : undefined,
    payment_status: pick(raw, ['payment_status']),
    location: pick(raw, ['location', 'location_address', 'address']),
    notes: pick(raw, ['notes'], ''),
    created_at: pick(raw, ['created_at'], ''),
    updated_at: pick(raw, ['updated_at']),
  } as Booking;
}

const CATEGORY_ICONS: Record<string, string> = {
  hair: 'cut',
  makeup: 'color-palette',
  nail: 'hand-left',
  spa: 'water',
  massage: 'fitness',
  skin: 'sparkles',
  brow: 'eye',
  lash: 'eye-outline',
  barber: 'cut-outline',
  wax: 'flame',
};

export function iconForCategory(name: string): string {
  const lower = (name || '').toLowerCase();
  for (const key of Object.keys(CATEGORY_ICONS)) {
    if (lower.includes(key)) return CATEGORY_ICONS[key];
  }
  return 'sparkles';
}

/**
 * The production API has no dedicated /categories endpoint, so categories
 * are derived client-side from the services catalog (grouped by whichever
 * category-like field is present on each service).
 */
export function deriveCategories(services: any[]): Category[] {
  const map = new Map<string, number>();
  (services || []).forEach((s) => {
    const name = pick(s, ['category', 'category_name', 'service_category']);
    if (!name) return;
    map.set(name, (map.get(name) || 0) + 1);
  });
  return Array.from(map.entries()).map(([name, count]) => ({
    id: name,
    name,
    icon: iconForCategory(name),
    provider_count: count,
  }));
}
