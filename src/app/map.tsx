import React, { useRef } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PathTraceMap, type PathTraceMapRef } from '@/components/map/PathTraceMap';
import { TrackingFAB } from '@/components/TrackingFAB';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useDateContext } from '@/contexts/date-context';
import { useLocationContext } from '@/contexts/location-context';
import { useDayData } from '@/hooks/use-day-data';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatDateLabel(date: Date): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);

  if (d.getTime() === today.getTime()) return 'Today';

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.getTime() === yesterday.getTime()) return 'Yesterday';

  return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
}

export default function MapScreen() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const colors = Colors[isDark ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const mapRef = useRef<PathTraceMapRef>(null);

  const { selectedDate } = useDateContext();
  const { currentLocation } = useLocationContext();
  const { points, visits } = useDayData(selectedDate);

  const userLoc = currentLocation
    ? {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      }
    : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Map fills the screen */}
      <PathTraceMap
        ref={mapRef}
        points={points}
        visits={visits}
        userLocation={userLoc}
        darkMode={isDark}
      />

      {/* Floating date label at top-left */}
      <View
        style={[
          styles.dateLabelOverlay,
          {
            top: Math.max(insets.top + 8, Spacing.four + 40),
            backgroundColor: colors.card + 'E6',
            borderColor: colors.cardBorder,
          },
        ]}
      >
        <ThemedText style={[styles.dateLabel, { color: colors.text }]}>
          {formatDateLabel(selectedDate)}
        </ThemedText>
      </View>

      {/* Floating stats at bottom-left */}
      {points.length > 0 && (
        <View
          style={[
            styles.statsOverlay,
            { backgroundColor: colors.card + 'E6', borderColor: colors.cardBorder },
          ]}
        >
          <View style={styles.statRow}>
            <ThemedText style={[styles.statValue, { color: colors.primary }]}>
              {points.length.toLocaleString()}
            </ThemedText>
            <ThemedText style={[styles.statLabel, { color: colors.textSecondary }]}>
              points
            </ThemedText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.cardBorder }]} />
          <View style={styles.statRow}>
            <ThemedText style={[styles.statValue, { color: colors.primary }]}>
              {visits.length}
            </ThemedText>
            <ThemedText style={[styles.statLabel, { color: colors.textSecondary }]}>
              visits
            </ThemedText>
          </View>
        </View>
      )}

      {/* Tracking FAB */}
      <TrackingFAB />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  dateLabelOverlay: {
    position: 'absolute',
    top: Spacing.four + 40,
    left: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 4,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  statsOverlay: {
    position: 'absolute',
    bottom: Spacing.four,
    left: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: 14,
    borderWidth: 1,
    gap: Spacing.two,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  statRow: {
    alignItems: 'center',
    gap: 1,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 24,
  },
});
