import * as Location from 'expo-location';
import { openDatabaseSync } from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as PathTraceTracker from '../../modules/pathtrace-tracker';

import { insertVisit, insertRouteSegment, type LocationPoint } from './database';

const DB_NAME = 'pathtrace.db';
const VISIT_MIN_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const TRACKING_STATE_KEY = '@pathtrace_tracking_active';

function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function startTracking(): Promise<boolean> {
  const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
  if (fgStatus !== 'granted') {
    console.warn('[PathTrace] Foreground location permission denied');
    return false;
  }

  const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
  if (bgStatus !== 'granted') {
    console.warn('[PathTrace] Background location permission denied');
    return false;
  }

  const success = await PathTraceTracker.startObserving();
  if (success) {
    await AsyncStorage.setItem(TRACKING_STATE_KEY, 'true');
    console.log('[PathTrace] Native Background tracking started');
  }
  return success;
}

export async function stopTracking(): Promise<void> {
  await PathTraceTracker.stopObserving();
  await AsyncStorage.setItem(TRACKING_STATE_KEY, 'false');
  console.log('[PathTrace] Native Background tracking stopped');
}

export async function isTracking(): Promise<boolean> {
  return (await AsyncStorage.getItem(TRACKING_STATE_KEY)) === 'true';
}

// ── Retroactive Visit & Route Processing ─────────────────────────────────────

export async function processRawPointsIntoVisits(): Promise<void> {
  try {
    const db = openDatabaseSync(DB_NAME);
    
    const lastVisit = db.getFirstSync<{departure_time: number}>(
      "SELECT departure_time FROM visits WHERE source = 'live' ORDER BY departure_time DESC LIMIT 1"
    );
    const startTime = lastVisit ? lastVisit.departure_time : 0;

    const points = db.getAllSync<LocationPoint>(
      "SELECT * FROM location_points WHERE source = 'live' AND timestamp > ? ORDER BY timestamp ASC",
      [startTime]
    );

    if (points.length < 2) return;

    let currentRoute = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const pt = points[i];
      const prev = points[i - 1];
      const gap = pt.timestamp - prev.timestamp;

      if (gap > VISIT_MIN_DURATION_MS) {
        // Gap > 5 mins -> The user was STILL between prev.timestamp and pt.timestamp.
        // This is a Visit!
        
        // 1. Save the preceding route segment
        if (currentRoute.length > 1) {
          let dist = 0;
          for (let j = 1; j < currentRoute.length; j++) {
             dist += haversineDistance(
               currentRoute[j-1].latitude, currentRoute[j-1].longitude, 
               currentRoute[j].latitude, currentRoute[j].longitude
             );
          }
          await insertRouteSegment(db, {
             start_time: currentRoute[0].timestamp,
             end_time: prev.timestamp,
             transport_mode: prev.activity_type || 'unknown',
             distance_meters: dist,
             source: 'live'
          });
        }

        // 2. Save the Visit
        let address: string | null = null;
        let placeName: string | null = null;
        try {
          const geocoded = await Location.reverseGeocodeAsync({
            latitude: prev.latitude,
            longitude: prev.longitude,
          });
          if (geocoded.length > 0) {
            const g = geocoded[0];
            placeName = g.name ?? null;
            address = [g.street, g.streetNumber, g.city].filter(Boolean).join(', ');
          }
        } catch {}

        await insertVisit(db, {
          latitude: prev.latitude,
          longitude: prev.longitude,
          arrival_time: prev.timestamp,
          departure_time: pt.timestamp,
          address,
          place_name: placeName,
          source: 'live'
        });

        // Start new route
        currentRoute = [pt];
      } else {
        currentRoute.push(pt);
      }
    }
  } catch (e) {
    console.error('[PathTrace] Error processing raw points:', e);
  }
}
