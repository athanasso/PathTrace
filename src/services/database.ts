import type { SQLiteDatabase } from 'expo-sqlite';

// ── Types ────────────────────────────────────────────────────────────────────

export interface LocationPoint {
  id?: number;
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  timestamp: number; // unix ms
  source: 'live' | 'import';
  activity_type: string | null;
}

export interface Visit {
  id?: number;
  latitude: number;
  longitude: number;
  arrival_time: number; // unix ms
  departure_time: number; // unix ms
  address: string | null;
  place_name: string | null;
  source: 'live' | 'import';
}

export interface RouteSegment {
  id?: number;
  start_time: number; // unix ms
  end_time: number; // unix ms
  transport_mode: string;
  distance_meters: number | null;
  source: 'live' | 'import';
}

export interface DayStats {
  totalPoints: number;
  totalVisits: number;
  totalRoutes: number;
  totalDays: number;
}

// ── Database Initialization ──────────────────────────────────────────────────

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS location_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      altitude REAL,
      accuracy REAL,
      speed REAL,
      heading REAL,
      timestamp INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT 'live',
      activity_type TEXT
    );

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      arrival_time INTEGER NOT NULL,
      departure_time INTEGER NOT NULL,
      address TEXT,
      place_name TEXT,
      source TEXT NOT NULL DEFAULT 'live'
    );

    CREATE TABLE IF NOT EXISTS route_segments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      transport_mode TEXT NOT NULL DEFAULT 'unknown',
      distance_meters REAL,
      source TEXT NOT NULL DEFAULT 'live'
    );

    CREATE INDEX IF NOT EXISTS idx_location_points_timestamp ON location_points(timestamp);
    CREATE INDEX IF NOT EXISTS idx_visits_arrival ON visits(arrival_time);
    CREATE INDEX IF NOT EXISTS idx_visits_departure ON visits(departure_time);
    CREATE INDEX IF NOT EXISTS idx_routes_start ON route_segments(start_time);
  `);
}

// ── Insert Operations ────────────────────────────────────────────────────────

export async function insertLocationPoint(
  db: SQLiteDatabase,
  point: Omit<LocationPoint, 'id'>
): Promise<void> {
  await db.runAsync(
    `INSERT INTO location_points (latitude, longitude, altitude, accuracy, speed, heading, timestamp, source, activity_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    point.latitude,
    point.longitude,
    point.altitude,
    point.accuracy,
    point.speed,
    point.heading,
    point.timestamp,
    point.source,
    point.activity_type
  );
}

export async function insertLocationPoints(
  db: SQLiteDatabase,
  points: Omit<LocationPoint, 'id'>[]
): Promise<void> {
  if (points.length === 0) return;

  // Batch insert in chunks of 100
  const chunkSize = 100;
  for (let i = 0; i < points.length; i += chunkSize) {
    const chunk = points.slice(i, i + chunkSize);
    await db.withExclusiveTransactionAsync(async (txn) => {
      for (const point of chunk) {
        await txn.runAsync(
          `INSERT INTO location_points (latitude, longitude, altitude, accuracy, speed, heading, timestamp, source, activity_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          point.latitude,
          point.longitude,
          point.altitude,
          point.accuracy,
          point.speed,
          point.heading,
          point.timestamp,
          point.source,
          point.activity_type
        );
      }
    });
  }
}

export async function insertVisit(
  db: SQLiteDatabase,
  visit: Omit<Visit, 'id'>
): Promise<void> {
  await db.runAsync(
    `INSERT INTO visits (latitude, longitude, arrival_time, departure_time, address, place_name, source)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    visit.latitude,
    visit.longitude,
    visit.arrival_time,
    visit.departure_time,
    visit.address,
    visit.place_name,
    visit.source
  );
}

export async function insertVisits(
  db: SQLiteDatabase,
  visits: Omit<Visit, 'id'>[]
): Promise<void> {
  if (visits.length === 0) return;

  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const visit of visits) {
      await txn.runAsync(
        `INSERT INTO visits (latitude, longitude, arrival_time, departure_time, address, place_name, source)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        visit.latitude,
        visit.longitude,
        visit.arrival_time,
        visit.departure_time,
        visit.address,
        visit.place_name,
        visit.source
      );
    }
  });
}

export async function insertRouteSegment(
  db: SQLiteDatabase,
  segment: Omit<RouteSegment, 'id'>
): Promise<void> {
  await db.runAsync(
    `INSERT INTO route_segments (start_time, end_time, transport_mode, distance_meters, source)
     VALUES (?, ?, ?, ?, ?)`,
    segment.start_time,
    segment.end_time,
    segment.transport_mode,
    segment.distance_meters,
    segment.source
  );
}

export async function insertRouteSegments(
  db: SQLiteDatabase,
  segments: Omit<RouteSegment, 'id'>[]
): Promise<void> {
  if (segments.length === 0) return;

  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const segment of segments) {
      await txn.runAsync(
        `INSERT INTO route_segments (start_time, end_time, transport_mode, distance_meters, source)
         VALUES (?, ?, ?, ?, ?)`,
        segment.start_time,
        segment.end_time,
        segment.transport_mode,
        segment.distance_meters,
        segment.source
      );
    }
  });
}

// ── Query Operations ─────────────────────────────────────────────────────────

/** Get start/end timestamps for a given date (local timezone) */
function getDayBounds(date: Date): { start: number; end: number } {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start: start.getTime(), end: end.getTime() };
}

export async function getLocationPointsForDay(
  db: SQLiteDatabase,
  date: Date
): Promise<LocationPoint[]> {
  const { start, end } = getDayBounds(date);
  return db.getAllAsync<LocationPoint>(
    `SELECT * FROM location_points WHERE timestamp >= ? AND timestamp <= ? ORDER BY timestamp ASC`,
    start,
    end
  );
}

export async function getVisitsForDay(
  db: SQLiteDatabase,
  date: Date
): Promise<Visit[]> {
  const { start, end } = getDayBounds(date);
  return db.getAllAsync<Visit>(
    `SELECT * FROM visits
     WHERE (arrival_time >= ? AND arrival_time <= ?)
        OR (departure_time >= ? AND departure_time <= ?)
        OR (arrival_time <= ? AND departure_time >= ?)
     ORDER BY arrival_time ASC`,
    start, end, start, end, start, end
  );
}

export async function getAllVisits(
  db: SQLiteDatabase
): Promise<Visit[]> {
  return db.getAllAsync<Visit>(
    `SELECT * FROM visits ORDER BY arrival_time ASC`
  );
}

export async function getRouteSegmentsForDay(
  db: SQLiteDatabase,
  date: Date
): Promise<RouteSegment[]> {
  const { start, end } = getDayBounds(date);
  return db.getAllAsync<RouteSegment>(
    `SELECT * FROM route_segments
     WHERE (start_time >= ? AND start_time <= ?)
        OR (end_time >= ? AND end_time <= ?)
        OR (start_time <= ? AND end_time >= ?)
     ORDER BY start_time ASC`,
    start, end, start, end, start, end
  );
}

export async function getLocationPointsForTimeRange(
  db: SQLiteDatabase,
  startTime: number,
  endTime: number
): Promise<LocationPoint[]> {
  return db.getAllAsync<LocationPoint>(
    `SELECT * FROM location_points WHERE timestamp >= ? AND timestamp <= ? ORDER BY timestamp ASC`,
    startTime,
    endTime
  );
}

/** Get all unique days that have any data */
export async function getDaysWithData(db: SQLiteDatabase): Promise<string[]> {
  const results = await db.getAllAsync<{ day: string }>(`
    SELECT DISTINCT date(timestamp / 1000, 'unixepoch', 'localtime') as day FROM location_points
    UNION
    SELECT DISTINCT date(arrival_time / 1000, 'unixepoch', 'localtime') as day FROM visits
    ORDER BY day DESC
  `);
  return results.map((r) => r.day);
}

/** Get overall statistics */
export async function getStats(db: SQLiteDatabase): Promise<DayStats> {
  const pointsResult = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM location_points'
  );
  const visitsResult = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM visits'
  );
  const routesResult = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM route_segments'
  );
  const daysResult = await db.getFirstAsync<{ count: number }>(`
    SELECT COUNT(DISTINCT day) as count FROM (
      SELECT date(timestamp / 1000, 'unixepoch', 'localtime') as day FROM location_points
      UNION
      SELECT date(arrival_time / 1000, 'unixepoch', 'localtime') as day FROM visits
    )
  `);

  return {
    totalPoints: pointsResult?.count ?? 0,
    totalVisits: visitsResult?.count ?? 0,
    totalRoutes: routesResult?.count ?? 0,
    totalDays: daysResult?.count ?? 0,
  };
}

/** Delete all data */
export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    DELETE FROM location_points;
    DELETE FROM visits;
    DELETE FROM route_segments;
  `);
}

/** Delete imported data only */
export async function deleteImportedData(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    DELETE FROM location_points WHERE source = 'import';
    DELETE FROM visits WHERE source = 'import';
    DELETE FROM route_segments WHERE source = 'import';
  `);
}
