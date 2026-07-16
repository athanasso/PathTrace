import { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import {
  getLocationPointsForDay,
  getVisitsForDay,
  getRouteSegmentsForDay,
  type LocationPoint,
  type Visit,
  type RouteSegment,
} from '@/services/database';

interface DayData {
  points: LocationPoint[];
  visits: Visit[];
  routes: RouteSegment[];
  loading: boolean;
}

export function useDayData(date: Date): DayData & { refresh: () => void } {
  const db = useSQLiteContext();
  const [data, setData] = useState<DayData>({
    points: [],
    visits: [],
    routes: [],
    loading: true,
  });

  const fetchData = useCallback(async () => {
    setData((prev) => ({ ...prev, loading: true }));
    try {
      const [points, visits, routes] = await Promise.all([
        getLocationPointsForDay(db, date),
        getVisitsForDay(db, date),
        getRouteSegmentsForDay(db, date),
      ]);
      setData({ points, visits, routes, loading: false });
    } catch (e) {
      console.error('[useDayData] Error fetching data:', e);
      setData({ points: [], visits: [], routes: [], loading: false });
    }
  }, [db, date.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { ...data, refresh: fetchData };
}
