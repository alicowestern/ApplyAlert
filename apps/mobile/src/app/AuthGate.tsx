/**
 * Shows the app only to signed-in users. Sync also starts only then.
 */

import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { restoreSession, useAuthStore } from '../data/auth/authStore';
import { AuthScreen } from '../features/auth/screens/AuthScreen';
import { SyncProvider } from './providers/SyncProvider';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    restoreSession();
  }, []);

  if (status === 'loading') {
    return (
      <ScreenContainer>
        <ActivityIndicator style={styles.loading} size="large" />
      </ScreenContainer>
    );
  }
  if (status === 'signedOut') return <AuthScreen />;
  return <SyncProvider>{children}</SyncProvider>;
}

const styles = StyleSheet.create({ loading: { flex: 1 } });
