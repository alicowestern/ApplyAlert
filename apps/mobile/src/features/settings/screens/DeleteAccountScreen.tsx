import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { Button } from '../../../components/Button';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import type { SettingsStackScreenProps } from '../../../app/navigation/types';
import { authErrorMessage, deleteAccount, useAuthStore } from '../../../data/auth/authStore';

export function DeleteAccountScreen({ navigation }: SettingsStackScreenProps<'DeleteAccount'>) {
  const theme = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(user?.hasPassword ? password : undefined);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  const confirm = () => {
    if (user?.hasPassword && !password) {
      setError('Enter your password to continue');
      return;
    }
    Alert.alert('Delete account?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { remove(); } },
    ]);
  };

  return (
    <ScreenContainer testID="delete-account-screen">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title="Delete account"
          description="This permanently deletes your account, opportunities, uploaded files and reminders."
          onBack={() => navigation.goBack()}
        />

        {user?.hasPassword && (
          <TextField
            testID="delete-password"
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
          />
        )}
        {error && (
          <Typography variant="bodySmall" color={theme.colors.error}>{error}</Typography>
        )}
        <Button testID="delete-submit" variant="danger" title="Delete my account" onPress={confirm} busy={busy} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24, gap: 16 },
});
