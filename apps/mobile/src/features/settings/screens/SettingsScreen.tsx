import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Archive, Bell, ChevronRight, LogOut, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react-native';
import appConfig from '../../../../app.json';
import { CardList } from '../../../components/Card';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { signOut, useAuthStore } from '../../../data/auth/authStore';
import { syncQueue } from '../../../data/sync/SyncQueue';
import type { SettingsStackScreenProps } from '../../../app/navigation/types';

export function SettingsScreen({ navigation }: SettingsStackScreenProps<'SettingsMain'>) {
  const { colors } = useAppTheme();
  const user = useAuthStore((s) => s.user);

  const confirmSignOut = () => {
    const unsynced = syncQueue.pendingCount();
    Alert.alert(
      'Sign out?',
      unsynced > 0
        ? `${unsynced} change(s) have not been uploaded yet and will be lost.`
        : 'Your opportunities are saved to your account. Checklist ticks and reminder choices are only on this phone and will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => { signOut(); } },
      ],
    );
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Settings" />

        <CardList>
          <Row Icon={Bell} title="Reminders" onPress={() => navigation.navigate('ReminderSettings')} />
          <Row Icon={Archive} title="Archived" onPress={() => navigation.navigate('ArchivedOpportunities')} />
          {!!appConfig.privacyPolicyUrl && (
            <Row Icon={ShieldCheck} title="Privacy policy" onPress={() => { Linking.openURL(appConfig.privacyPolicyUrl); }} />
          )}
        </CardList>

        <Typography variant="heading3" accessibilityRole="header" style={styles.title}>Account</Typography>
        <CardList>
          <Row
            testID="sign-out-button"
            Icon={LogOut}
            title="Sign out"
            note={user?.email ?? user?.displayName ?? 'Signed in with LinkedIn'}
            action
            onPress={confirmSignOut}
          />
          <Row
            testID="delete-account-button"
            Icon={Trash2}
            title="Delete account"
            color={colors.error}
            onPress={() => navigation.navigate('DeleteAccount')}
          />
        </CardList>

        <Typography variant="bodySmall" color={colors.textSecondary} align="center" style={styles.about}>
          {`ApplyAlert ${appConfig.version}\nSee it. Save it. Apply on time.`}
        </Typography>
      </ScrollView>
    </ScreenContainer>
  );
}

interface RowProps {
  Icon: LucideIcon;
  title: string;
  note?: string;
  color?: string;
  /** Does something here instead of opening another screen. */
  action?: boolean;
  onPress: () => void;
  testID?: string;
}

function Row({ Icon, title, note, color, action, onPress, testID }: RowProps) {
  const { colors } = useAppTheme();
  return (
    <TouchableOpacity testID={testID} accessibilityRole="button" activeOpacity={0.6} onPress={onPress} style={styles.row}>
      <View style={[styles.icon, { backgroundColor: color ? colors.errorSurface : colors.primary[50] }]}>
        <Icon size={20} color={color ?? colors.primary[700]} />
      </View>
      <View style={styles.texts}>
        <Typography variant="subtitle" color={color}>{title}</Typography>
        {note && <Typography variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>{note}</Typography>}
      </View>
      {!action && <ChevronRight size={20} color={colors.textTertiary} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  title: { marginTop: 26, marginBottom: 10, paddingHorizontal: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, paddingVertical: 10 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1 },
  about: { marginTop: 32 },
});
