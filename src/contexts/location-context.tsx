import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as Location from 'expo-location';

import {
  startTracking as _startTracking,
  stopTracking as _stopTracking,
  isTracking as _isTracking,
  processRawPointsIntoVisits
} from '@/services/location-tracking';

interface LocationContextType {
  isTracking: boolean;
  currentLocation: Location.LocationObject | null;
  startTracking: () => Promise<boolean>;
  stopTracking: () => Promise<void>;
  refreshTrackingStatus: () => Promise<void>;
}

const LocationContext = createContext<LocationContextType>({
  isTracking: false,
  currentLocation: null,
  startTracking: async () => false,
  stopTracking: async () => {},
  refreshTrackingStatus: async () => {},
});

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [tracking, setTracking] = useState(false);
  const [currentLocation, setCurrentLocation] =
    useState<Location.LocationObject | null>(null);

  // Check initial tracking status and process pending points
  useEffect(() => {
    _isTracking().then(setTracking);
    processRawPointsIntoVisits().catch(console.error);
  }, []);

  // Get current location once on mount
  useEffect(() => {
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === 'granted') {
        try {
          const loc = await Location.getLastKnownPositionAsync();
          if (loc) setCurrentLocation(loc);
        } catch {
          // Ignore
        }
      }
    })();
  }, []);

  const startTracking = useCallback(async (): Promise<boolean> => {
    const success = await _startTracking();
    setTracking(success);
    if (success) {
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setCurrentLocation(loc);
      } catch {
        // Ignore
      }
    }
    return success;
  }, []);

  const stopTracking = useCallback(async () => {
    await _stopTracking();
    setTracking(false);
  }, []);

  const refreshTrackingStatus = useCallback(async () => {
    const status = await _isTracking();
    setTracking(status);
  }, []);

  return (
    <LocationContext.Provider
      value={{
        isTracking: tracking,
        currentLocation,
        startTracking,
        stopTracking,
        refreshTrackingStatus,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  return useContext(LocationContext);
}
