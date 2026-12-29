/**
 * Root application component.
 */

import React from 'react';
import { StatusBar } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { ErrorBoundary } from './ErrorBoundary';
import { AuthGate } from './AuthGate';
import { AppProviders } from './providers/AppProviders';
import { RootNavigator } from './navigation/RootNavigator';

export function App() {
  const { isDark } = useAppTheme();
  return (
    <ErrorBoundary>
      <AppProviders>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <AuthGate>
          <RootNavigator />
        </AuthGate>
      </AppProviders>
    </ErrorBoundary>
  );
}
