import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { Archive } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { OpportunityRow } from '../../../components/OpportunityRow';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useOpportunitiesByStatus } from '../../../data/hooks/useOpportunityQueries';
import type { SettingsStackScreenProps } from '../../../app/navigation/types';

export function ArchivedOpportunitiesScreen({ navigation }: SettingsStackScreenProps<'ArchivedOpportunities'>) {
  const { colors } = useAppTheme();
  const { data: opportunities, isLoading } = useOpportunitiesByStatus('ARCHIVED');

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Archived" description="Past and closed opportunities" onBack={() => navigation.goBack()} />
        {isLoading && <ActivityIndicator size="large" color={colors.primary[500]} />}
        {!!opportunities?.length && (
          <CardList>
            {opportunities.map((o) => (
              <OpportunityRow
                key={o.id}
                opportunity={o}
                onPress={() => navigation.navigate('Home', { screen: 'OpportunityDetail', params: { id: o.id }, initial: false })}
              />
            ))}
          </CardList>
        )}
        {opportunities?.length === 0 && (
          <EmptyState title="Nothing archived" description="Opportunities you archive appear here." IconComponent={Archive} />
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
});
