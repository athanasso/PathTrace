import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { DateStrip } from '@/components/DateStrip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VisitCard, RouteCard } from '@/components/TimelineCard';
import { TrackingFAB } from '@/components/TrackingFAB';
import { BottomTabInset, Colors, Spacing } from '@/constants/theme';
import { useDateContext } from '@/contexts/date-context';
import { useDayData } from '@/hooks/use-day-data';
import type { Visit, RouteSegment } from '@/services/database';

type TimelineItem =
  | { type: 'visit'; data: Visit; sortTime: number }
  | { type: 'route'; data: RouteSegment; sortTime: number };

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatDateHeader(date: Date): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.getTime() === today.getTime()) return 'Today';
  if (date.getTime() === yesterday.getTime()) return 'Yesterday';

  return `${DAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
}

export default function TimelineScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const { selectedDate } = useDateContext();
  const { visits, routes, loading, refresh } = useDayData(selectedDate);

  // Merge visits and routes into a chronological timeline
  const timelineItems = useMemo((): TimelineItem[] => {
    const items: TimelineItem[] = [];
    for (const v of visits) {
      items.push({ type: 'visit', data: v, sortTime: v.arrival_time });
    }
    for (const r of routes) {
      items.push({ type: 'route', data: r, sortTime: r.start_time });
    }
    items.sort((a, b) => a.sortTime - b.sortTime);
    return items;
  }, [visits, routes]);

  const renderItem = useCallback(
    ({ item, index }: { item: TimelineItem; index: number }) => {
      if (item.type === 'visit') {
        return (
          <View style={styles.timelineItemWrapper}>
            {/* Timeline connector */}
            <View style={styles.connectorColumn}>
              {index > 0 && (
                <View style={[styles.connectorLine, { backgroundColor: colors.timelineLine }]} />
              )}
              <View style={[styles.connectorDot, { backgroundColor: colors.timelineDot }]} />
              {index < timelineItems.length - 1 && (
                <View style={[styles.connectorLineBottom, { backgroundColor: colors.timelineLine }]} />
              )}
            </View>
            <View style={styles.cardWrapper}>
              <VisitCard visit={item.data} index={index} />
            </View>
          </View>
        );
      }
      return (
        <View style={styles.timelineItemWrapper}>
          <View style={styles.connectorColumn}>
            <View style={[styles.connectorLine, { backgroundColor: colors.timelineLine }]} />
            <View
              style={[
                styles.connectorDotSmall,
                { backgroundColor: colors.timelineRoute },
              ]}
            />
            {index < timelineItems.length - 1 && (
              <View style={[styles.connectorLineBottom, { backgroundColor: colors.timelineLine }]} />
            )}
          </View>
          <View style={styles.cardWrapper}>
            <RouteCard route={item.data} index={index} />
          </View>
        </View>
      );
    },
    [timelineItems, colors]
  );

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <ThemedText type="title" style={styles.screenTitle}>
          Timeline
        </ThemedText>
        <ThemedText style={[styles.dateHeader, { color: colors.textSecondary }]}>
          {formatDateHeader(selectedDate)}
        </ThemedText>
      </View>

      <DateStrip />

      {timelineItems.length === 0 && !loading ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="map-outline" size={44} color={colors.textSecondary} style={{ marginBottom: 12 }} />
          <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>
            No data for this day
          </ThemedText>
          <ThemedText style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            Start tracking or import your Google Maps{'\n'}Timeline to see your history here.
          </ThemedText>
        </View>
      ) : (
        <FlatList
          data={timelineItems}
          renderItem={renderItem}
          keyExtractor={(item, idx) => `${item.type}-${idx}`}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: BottomTabInset + Spacing.six },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <TrackingFAB />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    gap: 2,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  dateHeader: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  timelineItemWrapper: {
    flexDirection: 'row',
    marginBottom: Spacing.one,
  },
  connectorColumn: {
    width: 32,
    alignItems: 'center',
  },
  connectorLine: {
    width: 2,
    flex: 1,
    minHeight: 8,
  },
  connectorLineBottom: {
    width: 2,
    flex: 1,
    minHeight: 8,
  },
  connectorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  connectorDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardWrapper: {
    flex: 1,
    paddingLeft: Spacing.two,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: Spacing.two,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
