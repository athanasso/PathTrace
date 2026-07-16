/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    // App-specific
    primary: '#208AEF',
    primaryLight: '#E6F4FE',
    accent: '#F97316',
    success: '#22C55E',
    error: '#EF4444',
    warning: '#F59E0B',
    card: '#FFFFFF',
    cardBorder: '#E5E7EB',
    // Timeline
    timelineLine: '#D1D5DB',
    timelineDot: '#208AEF',
    timelineVisit: '#208AEF',
    timelineRoute: '#94A3B8',
    // Map
    mapPolyline: '#208AEF',
    mapPolylineWalk: '#22C55E',
    mapPolylineDrive: '#F97316',
    mapMarker: '#208AEF',
    mapBackground: '#E8F4FD',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    // App-specific
    primary: '#3B9FFF',
    primaryLight: '#0D2847',
    accent: '#FB923C',
    success: '#4ADE80',
    error: '#F87171',
    warning: '#FBBF24',
    card: '#141417',
    cardBorder: '#2E3135',
    // Timeline
    timelineLine: '#374151',
    timelineDot: '#3B9FFF',
    timelineVisit: '#3B9FFF',
    timelineRoute: '#64748B',
    // Map
    mapPolyline: '#3B9FFF',
    mapPolylineWalk: '#4ADE80',
    mapPolylineDrive: '#FB923C',
    mapMarker: '#3B9FFF',
    mapBackground: '#0A1628',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** Transport mode colors for map polylines */
export const TransportColors: Record<string, { light: string; dark: string }> = {
  walking: { light: '#22C55E', dark: '#4ADE80' },
  running: { light: '#22C55E', dark: '#4ADE80' },
  cycling: { light: '#8B5CF6', dark: '#A78BFA' },
  driving: { light: '#F97316', dark: '#FB923C' },
  transit: { light: '#0EA5E9', dark: '#38BDF8' },
  unknown: { light: '#208AEF', dark: '#3B9FFF' },
};
