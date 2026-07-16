import * as FileSystem from 'expo-file-system/legacy';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  insertLocationPoints,
  insertVisits,
  insertRouteSegments,
  type LocationPoint,
  type Visit,
  type RouteSegment,
} from './database';

// ── Types ────────────────────────────────────────────────────────────────────

export interface ImportResult {
  success: boolean;
  pointsImported: number;
  visitsImported: number;
  routesImported: number;
  dateRange: { start: string; end: string } | null;
  error?: string;
}

type ProgressCallback = (progress: number, message: string) => void;

// ── Google Takeout JSON Parser ───────────────────────────────────────────────

/**
 * Parse Google Takeout Records.json format.
 * Supports both the older `locations` array and the newer `semanticSegments` formats.
 */
function parseRecordsJson(
  jsonContent: string,
  onProgress?: ProgressCallback
): {
  points: Omit<LocationPoint, 'id'>[];
  visits: Omit<Visit, 'id'>[];
  routes: Omit<RouteSegment, 'id'>[];
} {
  const points: Omit<LocationPoint, 'id'>[] = [];
  const visits: Omit<Visit, 'id'>[] = [];
  const routes: Omit<RouteSegment, 'id'>[] = [];

  let data: any;
  try {
    data = JSON.parse(jsonContent);
  } catch {
    throw new Error('Invalid JSON file');
  }

  // ── Format 1: Records.json with "locations" array ──
  if (data.locations && Array.isArray(data.locations)) {
    const locs = data.locations;
    const total = locs.length;

    for (let i = 0; i < total; i++) {
      const loc = locs[i];
      if (i % 5000 === 0) {
        onProgress?.(
          (i / total) * 100,
          `Processing ${i.toLocaleString()} of ${total.toLocaleString()} points...`
        );
      }

      // Coordinates are in E7 format
      const latitude = (loc.latitudeE7 ?? loc.latitude ?? 0) / 1e7;
      const longitude = (loc.longitudeE7 ?? loc.longitude ?? 0) / 1e7;

      if (latitude === 0 && longitude === 0) continue;

      // Parse timestamp — can be ISO string or "timestampMs"
      let timestamp: number;
      if (loc.timestampMs) {
        timestamp = parseInt(loc.timestampMs, 10);
      } else if (loc.timestamp) {
        timestamp = new Date(loc.timestamp).getTime();
      } else {
        continue;
      }

      if (isNaN(timestamp)) continue;

      points.push({
        latitude,
        longitude,
        altitude: loc.altitude ?? null,
        accuracy: loc.accuracy ?? null,
        speed: loc.velocity ?? null,
        heading: loc.heading ?? null,
        timestamp,
        source: 'import',
        activity_type: loc.activity?.[0]?.type ?? null,
      });
    }
  }

  // ── Format 2: Semantic Location History (per-month JSON files) ──
  if (data.timelineObjects && Array.isArray(data.timelineObjects)) {
    const objects = data.timelineObjects;
    const total = objects.length;

    for (let i = 0; i < total; i++) {
      const obj = objects[i];
      if (i % 500 === 0) {
        onProgress?.(
          (i / total) * 100,
          `Processing ${i} of ${total} timeline objects...`
        );
      }

      // Place visits
      if (obj.placeVisit) {
        const pv = obj.placeVisit;
        const loc = pv.location;
        if (loc) {
          const latitude = (loc.latitudeE7 ?? 0) / 1e7;
          const longitude = (loc.longitudeE7 ?? 0) / 1e7;
          if (latitude !== 0 || longitude !== 0) {
            const arrival = pv.duration?.startTimestamp
              ? new Date(pv.duration.startTimestamp).getTime()
              : pv.duration?.startTimestampMs
                ? parseInt(pv.duration.startTimestampMs, 10)
                : 0;
            const departure = pv.duration?.endTimestamp
              ? new Date(pv.duration.endTimestamp).getTime()
              : pv.duration?.endTimestampMs
                ? parseInt(pv.duration.endTimestampMs, 10)
                : 0;

            if (arrival && departure) {
              visits.push({
                latitude,
                longitude,
                arrival_time: arrival,
                departure_time: departure,
                address: loc.address ?? null,
                place_name: loc.name ?? null,
                source: 'import',
              });
            }
          }
        }
      }

      // Activity segments (routes)
      if (obj.activitySegment) {
        const seg = obj.activitySegment;
        const startTime = seg.duration?.startTimestamp
          ? new Date(seg.duration.startTimestamp).getTime()
          : seg.duration?.startTimestampMs
            ? parseInt(seg.duration.startTimestampMs, 10)
            : 0;
        const endTime = seg.duration?.endTimestamp
          ? new Date(seg.duration.endTimestamp).getTime()
          : seg.duration?.endTimestampMs
            ? parseInt(seg.duration.endTimestampMs, 10)
            : 0;

        if (startTime && endTime) {
          const activityType = (seg.activityType ?? 'UNKNOWN').toLowerCase();
          let transportMode = 'unknown';
          if (
            activityType.includes('vehicle') ||
            activityType.includes('driving') ||
            activityType.includes('car')
          ) {
            transportMode = 'driving';
          } else if (
            activityType.includes('bicycle') ||
            activityType.includes('cycling')
          ) {
            transportMode = 'cycling';
          } else if (
            activityType.includes('walk') ||
            activityType.includes('foot')
          ) {
            transportMode = 'walking';
          } else if (
            activityType.includes('transit') ||
            activityType.includes('bus') ||
            activityType.includes('train') ||
            activityType.includes('subway') ||
            activityType.includes('tram')
          ) {
            transportMode = 'transit';
          }

          routes.push({
            start_time: startTime,
            end_time: endTime,
            transport_mode: transportMode,
            distance_meters: seg.distance ?? null,
            source: 'import',
          });

          // Also extract waypoints if available
          if (seg.waypointPath?.waypoints) {
            for (const wp of seg.waypointPath.waypoints) {
              const lat = (wp.latE7 ?? 0) / 1e7;
              const lng = (wp.lngE7 ?? 0) / 1e7;
              if (lat !== 0 || lng !== 0) {
                points.push({
                  latitude: lat,
                  longitude: lng,
                  altitude: null,
                  accuracy: null,
                  speed: null,
                  heading: null,
                  timestamp: startTime,
                  source: 'import',
                  activity_type: transportMode,
                });
              }
            }
          }

          // Simplified path
          if (seg.simplifiedRawPath?.points) {
            for (const pt of seg.simplifiedRawPath.points) {
              const lat = (pt.latE7 ?? 0) / 1e7;
              const lng = (pt.lngE7 ?? 0) / 1e7;
              const ts = pt.timestamp
                ? new Date(pt.timestamp).getTime()
                : pt.timestampMs
                  ? parseInt(pt.timestampMs, 10)
                  : startTime;

              if (lat !== 0 || lng !== 0) {
                points.push({
                  latitude: lat,
                  longitude: lng,
                  altitude: null,
                  accuracy: pt.accuracyMeters ?? null,
                  speed: null,
                  heading: null,
                  timestamp: ts,
                  source: 'import',
                  activity_type: transportMode,
                });
              }
            }
          }
        }
      }
    }
  }

  // ── Format 3: On-Device Timeline Data (semanticSegments and rawSignals) ──
  // This is the new format when exporting directly from the Google Maps mobile app
  if (data.semanticSegments && Array.isArray(data.semanticSegments)) {
    const segments = data.semanticSegments;
    const total = segments.length;

    for (let i = 0; i < total; i++) {
      const seg = segments[i];
      if (i % 500 === 0) {
        onProgress?.(
          (i / total) * 100,
          `Processing ${i} of ${total} timeline segments...`
        );
      }

      const startTime = seg.startTime ? new Date(seg.startTime).getTime() : 0;
      const endTime = seg.endTime ? new Date(seg.endTime).getTime() : 0;

      // Place visits
      if (seg.visit) {
        const locString = seg.visit.topCandidate?.placeLocation?.latLng ?? seg.visit.placeLocation?.latLng;
        if (locString) {
          const [latStr, lngStr] = locString.replace(/°/g, '').split(',');
          const latitude = parseFloat(latStr);
          const longitude = parseFloat(lngStr);
          
          if (!isNaN(latitude) && !isNaN(longitude) && startTime && endTime) {
            visits.push({
              latitude,
              longitude,
              arrival_time: startTime,
              departure_time: endTime,
              address: 
                seg.visit.topCandidate?.placeLocation?.address ?? 
                seg.visit.topCandidate?.address ?? 
                seg.visit.placeLocation?.address ?? 
                null,
              place_name: 
                seg.visit.topCandidate?.placeLocation?.name ?? 
                seg.visit.topCandidate?.name ?? 
                seg.visit.placeLocation?.name ?? 
                (seg.visit.topCandidate?.semanticType ? 
                  seg.visit.topCandidate.semanticType.replace('INFERRED_', '').replace('SEARCH_ADDRESS', 'Address').replace(/_/g, ' ') : 
                  'Unknown'),
              source: 'import',
            });
          }
        }
      }

      // Activity / Route
      if (seg.activity) {
        const activityType = (seg.activity.topCandidate?.type ?? seg.activity.activityType ?? 'UNKNOWN').toLowerCase();
        let transportMode = 'unknown';
        if (activityType.includes('vehicle') || activityType.includes('driving') || activityType.includes('car')) transportMode = 'driving';
        else if (activityType.includes('bicycle') || activityType.includes('cycling')) transportMode = 'cycling';
        else if (activityType.includes('walk') || activityType.includes('foot')) transportMode = 'walking';
        else if (activityType.includes('transit') || activityType.includes('bus') || activityType.includes('train')) transportMode = 'transit';

        if (startTime && endTime) {
          routes.push({
            start_time: startTime,
            end_time: endTime,
            transport_mode: transportMode,
            distance_meters: seg.activity.distanceMeters ?? null,
            source: 'import',
          });
        }
      }

      // High precision path points (equivalent to locations in Format 1)
      if (seg.timelinePath && Array.isArray(seg.timelinePath)) {
        for (const pt of seg.timelinePath) {
          if (pt.point) {
            const [latStr, lngStr] = pt.point.replace(/°/g, '').split(',');
            const latitude = parseFloat(latStr);
            const longitude = parseFloat(lngStr);
            const timestamp = pt.time ? new Date(pt.time).getTime() : startTime;
            
            if (!isNaN(latitude) && !isNaN(longitude) && timestamp) {
              points.push({
                latitude,
                longitude,
                altitude: null,
                accuracy: null,
                speed: null,
                heading: null,
                timestamp,
                source: 'import',
                activity_type: null,
              });
            }
          }
        }
      }
    }
  }

  // Parse rawSignals (background locations) which may exist alongside semanticSegments
  if (data.rawSignals && Array.isArray(data.rawSignals)) {
    for (const signal of data.rawSignals) {
      if (signal.position) {
        const locString = signal.position.latLng;
        const timestamp = signal.position.timestamp ? new Date(signal.position.timestamp).getTime() : 0;
        
        if (locString && timestamp) {
          const [latStr, lngStr] = locString.replace(/°/g, '').split(',');
          const latitude = parseFloat(latStr);
          const longitude = parseFloat(lngStr);
          
          if (!isNaN(latitude) && !isNaN(longitude)) {
            points.push({
              latitude,
              longitude,
              altitude: signal.position.altitudeMeters ?? null,
              accuracy: signal.position.accuracyMeters ?? null,
              speed: null,
              heading: null,
              timestamp,
              source: 'import',
              activity_type: null,
            });
          }
        }
      }
    }
  }

  return { points, visits, routes };
}

// ── KML Parser ───────────────────────────────────────────────────────────────

function parseKml(
  kmlContent: string,
  onProgress?: ProgressCallback
): {
  points: Omit<LocationPoint, 'id'>[];
  visits: Omit<Visit, 'id'>[];
  routes: Omit<RouteSegment, 'id'>[];
} {
  const points: Omit<LocationPoint, 'id'>[] = [];
  const visits: Omit<Visit, 'id'>[] = [];
  const routes: Omit<RouteSegment, 'id'>[] = [];

  onProgress?.(10, 'Parsing KML data...');

  // Extract Placemarks
  const placemarkRegex = /<Placemark>([\s\S]*?)<\/Placemark>/gi;
  const coordRegex = /<coordinates>([\s\S]*?)<\/coordinates>/gi;
  const nameRegex = /<name>([\s\S]*?)<\/name>/i;
  const timeSpanStartRegex = /<begin>([\s\S]*?)<\/begin>/i;
  const timeSpanEndRegex = /<end>([\s\S]*?)<\/end>/i;
  const timeStampRegex = /<when>([\s\S]*?)<\/when>/i;

  let match: RegExpExecArray | null;
  let placemarkIndex = 0;

  while ((match = placemarkRegex.exec(kmlContent)) !== null) {
    const placemark = match[1];
    placemarkIndex++;

    if (placemarkIndex % 100 === 0) {
      onProgress?.(
        Math.min(50 + (placemarkIndex / 1000) * 50, 95),
        `Processing placemark ${placemarkIndex}...`
      );
    }

    const nameMatch = nameRegex.exec(placemark);
    const name = nameMatch ? nameMatch[1].trim() : null;

    // Parse timestamps
    const startMatch = timeSpanStartRegex.exec(placemark);
    const endMatch = timeSpanEndRegex.exec(placemark);
    const whenMatch = timeStampRegex.exec(placemark);

    let startTime = startMatch
      ? new Date(startMatch[1].trim()).getTime()
      : whenMatch
        ? new Date(whenMatch[1].trim()).getTime()
        : Date.now();
    let endTime = endMatch
      ? new Date(endMatch[1].trim()).getTime()
      : startTime;

    if (isNaN(startTime)) startTime = Date.now();
    if (isNaN(endTime)) endTime = startTime;

    // Extract coordinates
    let coordMatch: RegExpExecArray | null;
    const allCoords: { lat: number; lng: number; alt: number }[] = [];

    // Reset lastIndex for coordRegex since we reuse it
    coordRegex.lastIndex = 0;
    while ((coordMatch = coordRegex.exec(placemark)) !== null) {
      const coordStr = coordMatch[1].trim();
      const coordPairs = coordStr.split(/\s+/);

      for (const pair of coordPairs) {
        const parts = pair.split(',');
        if (parts.length >= 2) {
          const lng = parseFloat(parts[0]);
          const lat = parseFloat(parts[1]);
          const alt = parts.length >= 3 ? parseFloat(parts[2]) : 0;

          if (!isNaN(lat) && !isNaN(lng) && (lat !== 0 || lng !== 0)) {
            allCoords.push({ lat, lng, alt });
          }
        }
      }
    }

    if (allCoords.length === 0) continue;

    if (allCoords.length === 1) {
      // Single point — likely a visit/placemark
      const coord = allCoords[0];
      if (startTime !== endTime && endTime - startTime > 60_000) {
        visits.push({
          latitude: coord.lat,
          longitude: coord.lng,
          arrival_time: startTime,
          departure_time: endTime,
          address: null,
          place_name: name,
          source: 'import',
        });
      }
      points.push({
        latitude: coord.lat,
        longitude: coord.lng,
        altitude: coord.alt || null,
        accuracy: null,
        speed: null,
        heading: null,
        timestamp: startTime,
        source: 'import',
        activity_type: null,
      });
    } else {
      // Multiple points — a route/path
      const timeDelta =
        allCoords.length > 1
          ? (endTime - startTime) / (allCoords.length - 1)
          : 0;

      for (let i = 0; i < allCoords.length; i++) {
        const coord = allCoords[i];
        points.push({
          latitude: coord.lat,
          longitude: coord.lng,
          altitude: coord.alt || null,
          accuracy: null,
          speed: null,
          heading: null,
          timestamp: startTime + i * timeDelta,
          source: 'import',
          activity_type: null,
        });
      }

      routes.push({
        start_time: startTime,
        end_time: endTime,
        transport_mode: 'unknown',
        distance_meters: null,
        source: 'import',
      });
    }
  }

  return { points, visits, routes };
}

// ── Public Import API ────────────────────────────────────────────────────────

export async function importFromFile(
  db: SQLiteDatabase,
  fileUri: string,
  fileName: string,
  onProgress?: ProgressCallback
): Promise<ImportResult> {
  try {
    onProgress?.(0, 'Reading file...');

    console.log(`[Import] Attempting to read file from URI: ${fileUri}`);
    let content = '';
    let tempUri = '';
    try {
      // expo-file-system's readAsStringAsync strictly rejects non-SAF content:// URIs.
      // However, copyAsync natively supports standard content:// URIs via ContentResolver.
      // We copy it to the document directory first to ensure we have a fully readable file:// URI.
      tempUri = FileSystem.documentDirectory + 'temp_timeline.json';
      
      console.log(`[Import] Copying content:// URI to: ${tempUri}`);
      await FileSystem.copyAsync({
        from: fileUri,
        to: tempUri
      });

      console.log('[Import] Copy successful. Reading local file...');
      content = await FileSystem.readAsStringAsync(tempUri);
    } catch (readError) {
      console.error('[Import] Error reading file natively:', readError);
      throw new Error(`Failed to read file: ${readError instanceof Error ? readError.message : String(readError)}`);
    } finally {
      // Clean up the temporary file
      if (tempUri) {
        try {
          await FileSystem.deleteAsync(tempUri, { idempotent: true });
        } catch (e) {
          console.warn('[Import] Failed to delete temp file:', e);
        }
      }
    }

    console.log(`[Import] Successfully read file, length: ${content.length} characters`);

    if (!content || content.length === 0) {
      return {
        success: false,
        pointsImported: 0,
        visitsImported: 0,
        routesImported: 0,
        dateRange: null,
        error: 'File is empty',
      };
    }

    onProgress?.(5, 'Parsing file...');

    // Detect format and parse
    const lowerName = fileName.toLowerCase();
    let parsed: {
      points: Omit<LocationPoint, 'id'>[];
      visits: Omit<Visit, 'id'>[];
      routes: Omit<RouteSegment, 'id'>[];
    };

    if (lowerName.endsWith('.kml')) {
      parsed = parseKml(content, onProgress);
    } else {
      // Assume JSON
      parsed = parseRecordsJson(content, onProgress);
    }

    const totalItems =
      parsed.points.length + parsed.visits.length + parsed.routes.length;

    if (totalItems === 0) {
      return {
        success: false,
        pointsImported: 0,
        visitsImported: 0,
        routesImported: 0,
        dateRange: null,
        error: 'No location data found in the file',
      };
    }

    // Clear existing imported data before inserting to prevent duplicates
    onProgress?.(65, 'Clearing previous import data...');
    const { deleteImportedData } = require('./database');
    await deleteImportedData(db);

    // Insert into database
    onProgress?.(70, 'Saving location points...');
    await insertLocationPoints(db, parsed.points);

    onProgress?.(85, 'Saving visits...');
    await insertVisits(db, parsed.visits);

    onProgress?.(95, 'Saving routes...');
    await insertRouteSegments(db, parsed.routes);

    // Calculate date range
    let minTime = Infinity;
    let maxTime = -Infinity;

    for (const p of parsed.points) {
      if (p.timestamp < minTime) minTime = p.timestamp;
      if (p.timestamp > maxTime) maxTime = p.timestamp;
    }
    for (const v of parsed.visits) {
      if (v.arrival_time < minTime) minTime = v.arrival_time;
      if (v.departure_time > maxTime) maxTime = v.departure_time;
    }

    const dateRange =
      minTime !== Infinity
        ? {
            start: new Date(minTime).toLocaleDateString(),
            end: new Date(maxTime).toLocaleDateString(),
          }
        : null;

    onProgress?.(100, 'Import complete!');

    return {
      success: true,
      pointsImported: parsed.points.length,
      visitsImported: parsed.visits.length,
      routesImported: parsed.routes.length,
      dateRange,
    };
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : 'Unknown error';
    return {
      success: false,
      pointsImported: 0,
      visitsImported: 0,
      routesImported: 0,
      dateRange: null,
      error: errorMessage,
    };
  }
}
