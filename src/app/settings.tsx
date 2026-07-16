import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import Constants from 'expo-constants';

import { ImportModal } from '@/components/ImportModal';
import { StatsCard } from '@/components/StatsCard';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Colors, Spacing } from '@/constants/theme';
import { useLocationContext } from '@/contexts/location-context';
import { deleteAllData, deleteImportedData, getStats, type DayStats } from '@/services/database';

export default function SettingsScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { isTracking, startTracking, stopTracking } = useLocationContext();

  const [stats, setStats] = useState<DayStats>({
    totalPoints: 0,
    totalVisits: 0,
    totalRoutes: 0,
    totalDays: 0,
  });
  const [importVisible, setImportVisible] = useState(false);

  const loadStats = useCallback(async () => {
    const s = await getStats(db);
    setStats(s);
  }, [db]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleToggleTracking = async () => {
    if (isTracking) {
      await stopTracking();
    } else {
      const success = await startTracking();
      if (!success) {
        Alert.alert(
          'Permission Required',
          'PathTrace needs location permissions to track your movements. Please grant location permissions in your device settings.'
        );
      }
    }
  };

  const handleDeleteAll = () => {
    Alert.alert(
      'Delete All Data',
      'This will permanently delete all location points, visits, and routes. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await deleteAllData(db);
            loadStats();
          },
        },
      ]
    );
  };

  const handleDeleteImported = () => {
    Alert.alert(
      'Delete Imported Data',
      'This will delete all data imported from Google Takeout. Live-tracked data will be preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Imported',
          style: 'destructive',
          onPress: async () => {
            await deleteImportedData(db);
            loadStats();
          },
        },
      ]
    );
  };

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom: BottomTabInset + Spacing.six,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <ThemedText type="title" style={styles.screenTitle}>
          Settings
        </ThemedText>

        {/* Tracking Section */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            TRACKING
          </ThemedText>
          <Pressable
            onPress={handleToggleTracking}
            style={({ pressed }) => [
              styles.settingRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.settingContent}>
              <ThemedText style={[styles.settingLabel, { color: colors.text }]}>
                Background Tracking
              </ThemedText>
              <ThemedText style={[styles.settingDescription, { color: colors.textSecondary }]}>
                {isTracking
                  ? 'Tracking your location in the background'
                  : 'Location tracking is paused'}
              </ThemedText>
            </View>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isTracking ? colors.success + '20' : colors.backgroundElement,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isTracking ? colors.success : colors.textSecondary },
                ]}
              />
              <ThemedText
                style={[
                  styles.statusText,
                  { color: isTracking ? colors.success : colors.textSecondary },
                ]}
              >
                {isTracking ? 'Active' : 'Off'}
              </ThemedText>
            </View>
          </Pressable>
        </View>

        {/* Import Section */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            IMPORT
          </ThemedText>
          <Pressable
            onPress={() => setImportVisible(true)}
            style={({ pressed }) => [
              styles.settingRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.settingContent}>
              <ThemedText style={[styles.settingLabel, { color: colors.text }]}>
                📂  Import Google Maps History
              </ThemedText>
              <ThemedText style={[styles.settingDescription, { color: colors.textSecondary }]}>
                Import from Google Takeout (JSON or KML)
              </ThemedText>
            </View>
            <ThemedText style={[styles.chevron, { color: colors.textSecondary }]}>›</ThemedText>
          </Pressable>
        </View>

        {/* Statistics */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            STATISTICS
          </ThemedText>
          <StatsCard stats={stats} />
        </View>

        {/* Data Management */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            DATA MANAGEMENT
          </ThemedText>

          <Pressable
            onPress={handleDeleteImported}
            style={({ pressed }) => [
              styles.settingRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <ThemedText style={[styles.settingLabel, { color: colors.warning }]}>
              Delete Imported Data
            </ThemedText>
            <ThemedText style={[styles.chevron, { color: colors.textSecondary }]}>›</ThemedText>
          </Pressable>

          <Pressable
            onPress={handleDeleteAll}
            style={({ pressed }) => [
              styles.settingRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <ThemedText style={[styles.settingLabel, { color: colors.error }]}>
              Delete All Data
            </ThemedText>
            <ThemedText style={[styles.chevron, { color: colors.textSecondary }]}>›</ThemedText>
          </Pressable>
        </View>

        {/* About */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            ABOUT
          </ThemedText>
          <View
            style={[
              styles.settingRow,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <ThemedText style={[styles.settingLabel, { color: colors.text }]}>Version</ThemedText>
            <ThemedText style={[styles.versionText, { color: colors.textSecondary }]}>
              {appVersion}
            </ThemedText>
          </View>
          <View
            style={[
              styles.aboutCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <ThemedText style={[styles.aboutText, { color: colors.textSecondary }]}>
              PathTrace is a privacy-first location timeline app. All your data stays on your device
              — nothing is sent to any server.
            </ThemedText>
          </View>
        </View>
      </ScrollView>

      <ImportModal
        visible={importVisible}
        onClose={() => setImportVisible(false)}
        onImportComplete={() => {
          loadStats();
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    paddingLeft: Spacing.one,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  settingContent: {
    flex: 1,
    gap: 3,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingDescription: {
    fontSize: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.one + 2,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 22,
    fontWeight: '300',
  },
  versionText: {
    fontSize: 14,
  },
  aboutCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.three,
  },
  aboutText: {
    fontSize: 13,
    lineHeight: 19,
  },
});
