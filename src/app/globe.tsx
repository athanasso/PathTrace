import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { getAllVisits, type Visit } from '@/services/database';
import GlobeMap from '@/components/map/GlobeMap';

export default function GlobeScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  
  const [visits, setVisits] = useState<Visit[]>([]);

  useEffect(() => {
    let isMounted = true;
    getAllVisits(db).then((data) => {
      if (isMounted) setVisits(data);
    });
    return () => { isMounted = false; };
  }, [db]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top + 12, Spacing.six),
            borderBottomColor: colors.cardBorder,
          },
        ]}
      >
        <ThemedText style={[styles.title, { color: colors.text }]}>Global Footprint</ThemedText>
        <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
          {visits.length} visited locations across the world
        </ThemedText>
      </View>
      <View style={styles.mapContainer}>
        <GlobeMap visits={visits} darkMode={scheme === 'dark'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: Spacing.six,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
  },
  mapContainer: {
    flex: 1,
  },
});
