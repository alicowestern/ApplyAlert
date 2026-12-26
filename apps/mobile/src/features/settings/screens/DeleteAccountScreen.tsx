import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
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
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button">
          <ChevronLeft size={20} color={theme.colors.primary[500]} />
          <Typography variant="body" color={theme.colors.primary[500]}>Back</Typography>
        </TouchableOpacity>
        <Typography variant="heading1">Delete account</Typography>
        <Typography variant="body" color={theme.colors.textSecondary} style={styles.description}>
          This permanently deletes your account, opportunities, uploaded files and reminders.
        </Typography>

        {user?.hasPassword && (
          <>
            <Typography variant="label">Password</Typography>
            <TextInput
              testID="delete-password"
              accessibilityLabel="Password"
              style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.textPrimary }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
            />
          </>
        )}
        {error && (
          <Typography variant="bodySmall" color={theme.colors.error[500]} style={styles.error}>{error}</Typography>
        )}
        <TouchableOpacity
          testID="delete-submit"
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: theme.colors.error[500] }, busy && styles.busy]}
          onPress={confirm}
          disabled={busy}
        >
          <Typography variant="body" color="#FFFFFF">{busy ? 'Deleting…' : 'Delete my account'}</Typography>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 16 },
  back: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  description: { marginTop: 8, marginBottom: 24 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, marginTop: 6, marginBottom: 16 },
  error: { marginBottom: 12 },
  button: { minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.6 },
});
