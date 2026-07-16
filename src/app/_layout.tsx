import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { DatabaseProvider } from '@/contexts/database-context';
import { DateProvider } from '@/contexts/date-context';
import { LocationProvider } from '@/contexts/location-context';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <DatabaseProvider>
        <LocationProvider>
          <DateProvider>
            <AnimatedSplashOverlay />
            <AppTabs />
          </DateProvider>
        </LocationProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}
