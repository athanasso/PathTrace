import React from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import type { DayStats } from '@/services/database';

interface StatsCardProps {
  stats: DayStats;
  title?: string;
}

function StatItem({ label, value, icon }: { label: string; value: string | number; icon: keyof typeof Ionicons.glyphMap }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <View style={styles.statItem}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <ThemedText style={[styles.statValue, { color: colors.text }]}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </ThemedText>
      <ThemedText style={[styles.statLabel, { color: colors.textSecondary }]}>
        {label}
      </ThemedText>
    </View>
  );
}

export function StatsCard({ stats, title }: StatsCardProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.card, borderColor: colors.cardBorder },
      ]}
    >
      {title && (
        <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
      )}
      <View style={styles.statsRow}>
        <StatItem icon="location-outline" label="Points" value={stats.totalPoints} />
        <StatItem icon="home-outline" label="Visits" value={stats.totalVisits} />
        <StatItem icon="trail-sign-outline" label="Routes" value={stats.totalRoutes} />
        <StatItem icon="calendar-outline" label="Days" value={stats.totalDays} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: Spacing.three,
    borderWidth: 1,
    gap: Spacing.two + 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statIcon: {
    fontSize: 20,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
