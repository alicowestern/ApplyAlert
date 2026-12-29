import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import type { ApplicationStatus } from '@applyalert/contracts';
import { FolderOpen } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { OpportunityRow } from '../../../components/OpportunityRow';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { TextField } from '../../../components/TextField';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useOpportunitiesByStatus } from '../../../data/hooks/useOpportunityQueries';
import { compareDeadlines } from '../../../domain/deadline-utils';
import { matchesSearch } from '../../../domain/search';
import type { ApplicationsStackScreenProps } from '../../../app/navigation/types';

const TABS = [
  { key: 'SAVED', label: 'Saved', empty: 'Nothing saved', hint: 'New opportunities start here.' },
  { key: 'PREPARING', label: 'Preparing', empty: 'Nothing in progress', hint: 'Tick something off a checklist and it moves here.' },
  { key: 'APPLIED', label: 'Applied', empty: 'No applications yet', hint: 'Mark an opportunity as applied and it moves here.' },
] as const satisfies readonly { key: ApplicationStatus; label: string; empty: string; hint: string }[];

export function ApplicationsScreen({ navigation }: ApplicationsStackScreenProps<'ApplicationsMain'>) {
  const { colors } = useAppTheme();
  const [status, setStatus] = useState<(typeof TABS)[number]['key']>('SAVED');
  const [search, setSearch] = useState('');
  const { data, isLoading } = useOpportunitiesByStatus(status);

  const shown = (data ?? []).filter((o) => matchesSearch(o, search)).sort((a, b) => compareDeadlines(a.deadline, b.deadline));
  const tab = TABS.find(({ key }) => key === status)!;

  return (
    <ScreenContainer testID="applications-screen">
      <ScreenHeader title="Applications" />
      <View style={styles.controls}>
        <SegmentedControl
          options={TABS.map(({ key, label }) => ({ key, label, testID: `tab-${key.toLowerCase()}` }))}
          value={status}
          onChange={setStatus}
        />
        <TextField
          accessibilityLabel="Search by title or organization"
          placeholder="Search title or organization"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
        {isLoading && <ActivityIndicator size="large" color={colors.primary[500]} style={styles.loading} />}
        {shown.length > 0 && (
          <CardList>
            {shown.map((o) => (
              <OpportunityRow key={o.id} opportunity={o} onPress={() => navigation.navigate('OpportunityDetail', { id: o.id })} />
            ))}
          </CardList>
        )}
        {!isLoading && shown.length === 0 && (
          <EmptyState
            title={search ? 'Nothing found' : tab.empty}
            description={search ? 'Try another word.' : tab.hint}
            IconComponent={FolderOpen}
          />
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 12, paddingBottom: 16 },
  list: { paddingBottom: 24 },
  loading: { paddingTop: 40 },
});
