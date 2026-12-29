/**
 * AppProviders — wraps the application with all required providers.
 *
 * Order matters: outermost providers are available to inner ones.
 */

import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppTheme } from '../../hooks/useAppTheme';
import { QueryProvider } from './QueryProvider';

interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const { colors, isDark } = useAppTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  // The colour behind screens while they slide in
  const theme = { ...base, colors: { ...base.colors, background: colors.background, card: colors.surfaceElevated } };
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <NavigationContainer theme={theme}>{children}</NavigationContainer>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
