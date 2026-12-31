import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { FolderOpen } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { OpportunityRow } from '../../../components/OpportunityRow';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useActiveOpportunities } from '../../../data/hooks/useOpportunityQueries';
import { compareDeadlines } from '../../../domain/deadline-utils';
import { DELETE_AFTER_DAYS, isPast } from '../../../domain/past';
import { matchesSearch } from '../../../domain/search';
import type { ApplicationsStackScreenProps } from '../../../app/navigation/types';

const TABS = [
  { key: 'SAVED', label: 'Saved', empty: 'Nothing saved', hint: 'New opportunities start here.' },
  { key: 'PREPARING', label: 'Preparing', empty: 'Nothing in progress', hint: 'Tick something off a checklist and it moves here.' },
  { key: 'APPLIED', label: 'Applied', empty: 'No applications yet', hint: 'Mark an opportunity as applied and it moves here.' },
  { key: 'PAST', label: 'Past', empty: 'Nothing here', hint: 'Opportunities you did not apply to move here after their deadline.' },
] as const;

const listOf = (o: Opportunity) => (isPast(o) ? 'PAST' : o.status);

export function ApplicationsScreen({ navigation }: ApplicationsStackScreenProps<'ApplicationsMain'>) {
  const { colors } = useAppTheme();
  const [list, setList] = useState<(typeof TABS)[number]['key']>('SAVED');
  const [search, setSearch] = useState('');
  const { data, isLoading } = useActiveOpportunities();

  const shown = (data ?? []).filter((o) => listOf(o) === list && matchesSearch(o, search)).sort((a, b) => compareDeadlines(a.deadline, b.deadline));
  const tab = TABS.find(({ key }) => key === list)!;

  return (
    <ScreenContainer testID="applications-screen">
      <ScreenHeader title="Applications" />
      <View style={styles.controls}>
        <SegmentedControl
          options={TABS.map(({ key, label }) => ({ key, label, testID: `tab-${key.toLowerCase()}` }))}
          value={list}
          onChange={setList}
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
        {list === 'PAST' && shown.length > 0 && (
          <Typography variant="bodySmall" color={colors.textSecondary} style={styles.note}>
            {`These are deleted ${DELETE_AFTER_DAYS} days after they move here. Open one to keep it.`}
          </Typography>
        )}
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
  note: { paddingHorizontal: 6, paddingBottom: 12 },
  loading: { paddingTop: 40 },
});
