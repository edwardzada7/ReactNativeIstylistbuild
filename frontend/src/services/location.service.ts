import * as Location from 'expo-location';
import apiService from './api';

export type LocationResolutionError = 'permission-denied' | 'service-unavailable' | 'reverse-geocode-failed' | 'network-error' | 'unknown';

export interface LocationResolutionResult {
  success: boolean;
  latitude?: number;
  longitude?: number;
  location_address?: string | null;
  addressName?: string | null;
  error?: LocationResolutionError;
  message?: string;
}

const getReadableAddress = (addresses: Location.LocationGeocodedAddress[] | undefined): string | null => {
  const place = addresses?.[0];
  const parts = [place?.street, place?.name, place?.city, place?.region, place?.country].filter(Boolean) as string[];
  const compact = parts.join(', ').trim();
  return compact || null;
};

export async function resolveCurrentLocation(): Promise<LocationResolutionResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        success: false,
        error: 'permission-denied',
        message: 'Permission is required to use your current location.',
      };
    }
    // High accuracy often times out indoors; fall back to balanced, then the last known position.
    let position: Location.LocationObject | null = null;
    try {
      position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    } catch {
      position = await Location.getLastKnownPositionAsync();
    }
    if (!position) {
      return { success: false, error: 'service-unavailable', message: 'Could not get a GPS fix. Turn on Location in your phone settings, step outside or near a window, and try again. You can also choose your area instead.' };
    }
    let geocoded: Location.LocationGeocodedAddress[] = [];
    try {
      geocoded = await Location.reverseGeocodeAsync({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch {
      /* address lookup is optional; coordinates are enough */
    }

    const locationAddress = cleanAddress(getReadableAddress(geocoded)) || 'Shared Location';
    return {
      success: true,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      location_address: locationAddress,
      addressName: locationAddress,
      message: locationAddress,
    };
  } catch (error: any) {
    const message = error?.message || '';
    if (/services/i.test(message) || /disabled/i.test(message)) {
      return {
        success: false,
        error: 'service-unavailable',
        message: 'Location services are currently unavailable.',
      };
    }

    if (/network/i.test(message) || /fetch/i.test(message)) {
      return {
        success: false,
        error: 'network-error',
        message: 'We could not reach the location service right now.',
      };
    }

    if (/reverse/i.test(message) || /geocode/i.test(message)) {
      return {
        success: false,
        error: 'reverse-geocode-failed',
        message: 'We could not resolve your address from the GPS coordinates.',
      };
    }

    return {
      success: false,
      error: 'unknown',
      message: 'We could not determine your location right now.',
    };
  }
}

export interface ServiceArea {
  id: number;
  country_code: string;
  region: string;
  city: string;
  name: string;
  latitude: number;
  longitude: number;
}

/** The areas people can pick from (Lagos for now). */
export async function fetchAreas(): Promise<ServiceArea[]> {
  const res = await apiService.get<any>('/locations/areas');
  return res?.areas || [];
}

/** Nearest supported area for a GPS point, or null when the person is outside our launch area. */
export async function resolveArea(latitude: number, longitude: number): Promise<ServiceArea | null> {
  try {
    const res = await apiService.post<any>('/locations/resolve', { latitude, longitude });
    // Fall back to the nearest known area so a picked location always gets an area.
    return res?.area || res?.nearest || null;
  } catch {
    return null;
  }
}

/** Drops Google plus codes ("CHM9+JF8, Lekki" becomes "Lekki") so the saved location reads like a place. */
export const cleanAddress = (addr?: string | null): string => {
  const a = String(addr || '').trim();
  return a.replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,}\s*,?\s*/i, '').trim() || a;
};

/** The fields to save on the user record for a chosen area. */
export const areaFields = (a: ServiceArea) => ({ area_id: a.id, country_code: a.country_code, region: a.region, city: a.city });

/** Saves the person's own location/area through the server (customers and providers). */
export async function saveMyLocation(fields: Record<string, any>): Promise<void> {
  await apiService.put('/me/location', fields);
}

/** Short, readable reason from a failed request, shown to the person so problems can be reported. */
export function errText(e: any): string {
  const d = e?.response?.data?.detail;
  const status = e?.response?.status;
  const msg = typeof d === 'string' ? d : d ? JSON.stringify(d) : e?.message || 'Unknown error';
  return status ? `(${status}) ${msg}`.slice(0, 220) : String(msg).slice(0, 220);
}
