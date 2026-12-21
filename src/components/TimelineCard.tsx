import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing, TransportColors } from '@/constants/theme';
import type { Visit, RouteSegment } from '@/services/database';

const TRANSPORT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  walking: 'walk-outline',
  running: 'fitness-outline',
  cycling: 'bicycle-outline',
  driving: 'car-outline',
  transit: 'bus-outline',
  unknown: 'location-outline',
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

function formatDuration(startMs: number, endMs: number): string {
  const diff = Math.abs(endMs - startMs);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hours}h ${rem}min` : `${hours}h`;
}

function formatDistance(meters: number | null): string {
  if (!meters) return '';
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

// ── Visit Card ───────────────────────────────────────────────────────────────

interface VisitCardProps {
  visit: Visit;
  index: number;
  onPress?: () => void;
}

export function VisitCard({ visit, index, onPress }: VisitCardProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [resolvedName, setResolvedName] = useState<string>(visit.place_name || 'Unknown Place');
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(visit.address);

  useEffect(() => {
    let isMounted = true;
    const nameLower = (visit.place_name || '').toLowerCase();
    const isGenericName = nameLower === 'address' || nameLower === 'unknown' || nameLower === 'searched_address' || !nameLower;
    const isMissingAddress = !visit.address;

    if (isGenericName || isMissingAddress) {
      Location.reverseGeocodeAsync({ latitude: visit.latitude, longitude: visit.longitude })
        .then((result) => {
          if (isMounted && result && result.length > 0) {
            const addr = result[0];
            if (isGenericName && addr.name) {
              setResolvedName(addr.name);
            } else if (isGenericName && addr.street) {
              setResolvedName(addr.street);
            }
            if (isMissingAddress) {
              const formatted = [addr.street, addr.city, addr.region].filter(Boolean).join(', ');
              if (formatted) setResolvedAddress(formatted);
            }
          }
        })
        .catch(() => {
          // Silent catch for rate limits or network issues
        });
    }
    return () => { isMounted = false; };
  }, [visit]);

  return (
    <Animated.View entering={FadeInDown.delay(index * 50).duration(400)}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
            <ThemedText style={styles.iconEmoji}>📍</ThemedText>
          </View>
          <View style={styles.cardHeaderText}>
            <ThemedText style={[styles.placeName, { color: colors.text }]} numberOfLines={1}>
              {resolvedName}
            </ThemedText>
            {resolvedAddress ? (
              <ThemedText
                style={[styles.address, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {resolvedAddress}
              </ThemedText>
            ) : null}
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={[styles.timeBadge, { backgroundColor: colors.primaryLight }]}>
            <ThemedText style={[styles.timeText, { color: colors.primary }]}>
              {formatTime(visit.arrival_time)} — {formatTime(visit.departure_time)}
            </ThemedText>
          </View>
          <ThemedText style={[styles.duration, { color: colors.textSecondary }]}>
            {formatDuration(visit.arrival_time, visit.departure_time)}
          </ThemedText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ── Route Card ───────────────────────────────────────────────────────────────

interface RouteCardProps {
  route: RouteSegment;
  index: number;
  onPress?: () => void;
}

export function RouteCard({ route, index, onPress }: RouteCardProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const mode = route.transport_mode || 'unknown';
  const tc = TransportColors[mode] || TransportColors.unknown;
  const modeColor = scheme === 'dark' ? tc.dark : tc.light;

  return (
    <Animated.View entering={FadeInDown.delay(index * 50).duration(400)}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.routeCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: modeColor + '20' }]}>
            <Ionicons
              name={TRANSPORT_ICONS[mode] || 'location-outline'}
              size={18}
              color={modeColor}
            />
          </View>
          <View style={styles.cardHeaderText}>
            <ThemedText style={[styles.modeName, { color: colors.text }]}>
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </ThemedText>
            <ThemedText style={[styles.routeTime, { color: colors.textSecondary }]}>
              {formatTime(route.start_time)} — {formatTime(route.end_time)}
            </ThemedText>
          </View>
        </View>

        <View style={styles.cardFooter}>
          {route.distance_meters ? (
            <View style={[styles.distanceBadge, { backgroundColor: modeColor + '20' }]}>
              <ThemedText style={[styles.distanceText, { color: modeColor }]}>
                {formatDistance(route.distance_meters)}
              </ThemedText>
            </View>
          ) : null}
          <ThemedText style={[styles.duration, { color: colors.textSecondary }]}>
            {formatDuration(route.start_time, route.end_time)}
          </ThemedText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: Spacing.three,
    borderWidth: 1,
    gap: Spacing.two,
  },
  routeCard: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    borderWidth: 1,
    gap: Spacing.two,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: {
    fontSize: 18,
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    fontSize: 15,
    fontWeight: '700',
  },
  address: {
    fontSize: 12,
  },
  modeName: {
    fontSize: 14,
    fontWeight: '600',
  },
  routeTime: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: 40 + Spacing.two + 4, // Align with text above
  },
  timeBadge: {
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: 3,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  distanceBadge: {
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: 3,
    borderRadius: 8,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  duration: {
    fontSize: 12,
    fontWeight: '500',
  },
});
