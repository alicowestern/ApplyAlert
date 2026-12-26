import React from 'react';
import { Alert, Linking, StyleSheet, View, ScrollView, TouchableOpacity } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { signOut, useAuthStore } from '../../../data/auth/authStore';
import { syncQueue } from '../../../data/sync/SyncQueue';
import appConfig from '../../../../app.json';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { SettingsStackScreenProps } from '../../../app/navigation/types';
import { ChevronRight, Archive, Bell, LogOut, Info, Trash2 } from 'lucide-react-native';

export function SettingsScreen({ navigation }: SettingsStackScreenProps<'SettingsMain'>) {
  const theme = useAppTheme();
  const user = useAuthStore((s) => s.user);

  const handleSignOut = () => {
    const unsynced = syncQueue.pendingCount();
    Alert.alert(
      'Sign out?',
      unsynced > 0
        ? `${unsynced} change(s) have not been uploaded yet and will be lost.`
        : 'Your opportunities are saved to your account.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => { signOut(); } },
      ],
    );
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Typography variant="heading1">Settings</Typography>
        </View>

        <View style={styles.section}>
          <Typography variant="heading3" color={theme.colors.textSecondary} style={styles.sectionTitle}>
            Account
          </Typography>
          <TouchableOpacity
            testID="sign-out-button"
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            style={[styles.row, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}
            onPress={handleSignOut}
          >
            <View style={styles.rowLeft}>
              <LogOut size={20} color={theme.colors.textSecondary} />
              <View>
                <Typography variant="body" style={styles.rowText}>Sign out</Typography>
                <Typography variant="caption" color={theme.colors.textTertiary}>
                  {user?.email ?? user?.displayName ?? 'Signed in with LinkedIn'}
                </Typography>
              </View>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            testID="delete-account-button"
            accessibilityRole="button"
            style={[styles.row, styles.nextRow, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}
            onPress={() => navigation.navigate('DeleteAccount')}
          >
            <View style={styles.rowLeft}>
              <Trash2 size={20} color={theme.colors.error[500]} />
              <Typography variant="body" color={theme.colors.error[500]} style={styles.rowText}>Delete account</Typography>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Typography variant="heading3" color={theme.colors.textSecondary} style={styles.sectionTitle}>
            Data
          </Typography>
          <TouchableOpacity 
            style={[styles.row, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}
            onPress={() => navigation.navigate('ArchivedOpportunities')}
          >
            <View style={styles.rowLeft}>
              <Archive size={20} color={theme.colors.textSecondary} />
              <Typography variant="body" style={styles.rowText}>Archived Opportunities</Typography>
            </View>
            <ChevronRight size={20} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Typography variant="heading3" color={theme.colors.textSecondary} style={styles.sectionTitle}>
            Preferences
          </Typography>
          <TouchableOpacity 
            style={[styles.row, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}
            accessibilityRole="button"
            onPress={() => navigation.navigate('ReminderSettings')}
          >
            <View style={styles.rowLeft}>
              <Bell size={20} color={theme.colors.textSecondary} />
              <Typography variant="body" style={styles.rowText}>Reminders</Typography>
            </View>
            <ChevronRight size={20} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Typography variant="heading3" color={theme.colors.textSecondary} style={styles.sectionTitle}>
            About
          </Typography>
          <View style={[styles.aboutBox, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}>
            <View style={styles.aboutHeader}>
              <Info size={24} color={theme.colors.primary[500]} />
              <Typography variant="heading2" style={styles.aboutTitle}>ApplyAlert</Typography>
            </View>
            <Typography variant="body" color={theme.colors.textSecondary} style={styles.aboutTagline}>
              "See it. Save it. Apply on time."
            </Typography>
            <Typography variant="caption" color={theme.colors.textTertiary}>
              Version {appConfig.version}
            </Typography>
            {!!appConfig.privacyPolicyUrl && (
              <TouchableOpacity
                accessibilityRole="link"
                style={styles.privacy}
                onPress={() => { Linking.openURL(appConfig.privacyPolicyUrl); }}
              >
                <Typography variant="bodySmall" color={theme.colors.primary[600]}>Privacy policy</Typography>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 40,
    paddingTop: 16,
  },
  header: {
    marginBottom: 24,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    marginBottom: 12,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  nextRow: {
    marginTop: 8,
  },
  privacy: {
    marginTop: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowText: {
    fontSize: 16,
  },
  aboutBox: {
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  aboutTitle: {
    fontSize: 20,
  },
  aboutTagline: {
    fontStyle: 'italic',
    marginBottom: 16,
    textAlign: 'center',
  },
});
