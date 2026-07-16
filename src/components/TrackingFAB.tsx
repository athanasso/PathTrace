import React from 'react';
import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useLocationContext } from '@/contexts/location-context';

export function TrackingFAB() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { isTracking, startTracking, stopTracking } = useLocationContext();

  const pulse = useSharedValue(1);

  React.useEffect(() => {
    if (isTracking) {
      pulse.value = withRepeat(
        withTiming(1.3, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      pulse.value = withTiming(1, { duration: 300 });
    }
  }, [isTracking, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 2 - pulse.value, // fades as it scales
  }));

  const handlePress = async () => {
    if (isTracking) {
      await stopTracking();
    } else {
      await startTracking();
    }
  };

  return (
    <View style={styles.container}>
      {isTracking && (
        <Animated.View
          style={[
            styles.pulseRing,
            { backgroundColor: colors.error },
            pulseStyle,
          ]}
        />
      )}
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: isTracking ? colors.error : colors.primary,
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
        ]}
      >
        <ThemedText style={styles.fabIcon}>
          {isTracking ? '⏹' : '▶'}
        </ThemedText>
        <ThemedText style={styles.fabLabel}>
          {isTracking ? 'Stop' : 'Track'}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Spacing.four,
    right: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.three + 4,
    paddingVertical: Spacing.two + 4,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  fabIcon: {
    fontSize: 16,
    color: '#fff',
  },
  fabLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});
