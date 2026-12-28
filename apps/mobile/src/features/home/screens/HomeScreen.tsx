import React from 'react';
import { StyleSheet, View, ScrollView, ActivityIndicator } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { OpportunityCard } from '../../../components/OpportunityCard';
import { NextDeadlineCard } from '../../../components/NextDeadlineCard';
import { EmptyState } from '../../../components/EmptyState';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useSortedOpportunities } from '../../../data/hooks/useOpportunityQueries';
import { classifyDeadline } from '../../../domain/deadline-classification';
import type { HomeStackScreenProps } from '../../../app/navigation/types';
import type { Opportunity } from '@applyalert/contracts';
import { BellRing, CheckCircle2 } from 'lucide-react-native';

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomeScreen({ navigation }: HomeStackScreenProps<'HomeMain'>) {
  const theme = useAppTheme();
  const { data: opportunities, isLoading } = useSortedOpportunities();

  const handlePress = (id: string) => {
    navigation.navigate('OpportunityDetail', { id });
  };

  if (isLoading) {
    return (
      <ScreenContainer>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={theme.colors.primary[500]} />
        </View>
      </ScreenContainer>
    );
  }

  // Sorted by deadline, so the first dated one is the closest
  const active = (opportunities ?? []).filter((o) => o.status === 'SAVED' || o.status === 'PREPARING');
  const next = active.find((o) => ['TODAY', 'URGENT', 'SOON', 'UPCOMING'].includes(classifyDeadline(o.deadline)));

  const needsAttention: Opportunity[] = [];
  const thisWeek: Opportunity[] = [];
  const later: Opportunity[] = [];
  for (const opportunity of active) {
    if (opportunity === next) continue;
    const urgency = classifyDeadline(opportunity.deadline);
    if (urgency === 'AMBIGUOUS' || urgency === 'OVERDUE') needsAttention.push(opportunity);
    else if (urgency === 'TODAY' || urgency === 'URGENT' || urgency === 'SOON') thisWeek.push(opportunity);
    else later.push(opportunity);
  }

  if (active.length === 0) {
    const isNew = !opportunities?.length;
    return (
      <ScreenContainer testID="home-screen">
        <View style={styles.centerContent}>
          <EmptyState
            title={isNew ? 'Never lose track of an opportunity again.' : 'You are all caught up'}
            description={
              isNew
                ? 'Paste a link and AI finds the deadline. ApplyAlert then reminds you in time.'
                : 'Add your next scholarship, job or grant and we will watch its deadline.'
            }
            IconComponent={isNew ? BellRing : CheckCircle2}
            action={{
              title: isNew ? 'Add your first opportunity' : 'Add an opportunity',
              onPress: () => navigation.navigate('AddOpportunity', { screen: 'AddMain' }),
            }}
          />
        </View>
      </ScreenContainer>
    );
  }

  const renderSection = (title: string, items: Opportunity[]) =>
    items.length > 0 && (
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Typography variant="heading3">{title}</Typography>
          <Typography variant="body" color={theme.colors.textSecondary}>{items.length}</Typography>
        </View>
        {items.map((opportunity) => (
          <OpportunityCard key={opportunity.id} opportunity={opportunity} onPress={() => handlePress(opportunity.id)} />
        ))}
      </View>
    );

  return (
    <ScreenContainer testID="home-screen">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Typography variant="heading1">{greeting(new Date().getHours())}</Typography>
          <Typography variant="body" color={theme.colors.textSecondary}>
            {active.length === 1 ? 'You are tracking 1 opportunity' : `You are tracking ${active.length} opportunities`}
          </Typography>
        </View>

        {next && (
          <View style={styles.section}>
            <NextDeadlineCard opportunity={next} onPress={() => handlePress(next.id)} />
          </View>
        )}
        {renderSection('Needs attention', needsAttention)}
        {renderSection('This week', thisWeek)}
        {renderSection('Later', later)}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 24,
  },
  header: {
    paddingTop: 16,
    paddingBottom: 20,
    gap: 4,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
