import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, TouchableOpacity, View, type ScrollViewInstance } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { BellRing, CircleCheck, Search, X } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { OpportunityRow } from '../../../components/OpportunityRow';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useSortedOpportunities } from '../../../data/hooks/useOpportunityQueries';
import { setPendingImport, usePendingImportStore } from '../../../data/imports/pendingImportStore';
import { classifyDeadline } from '../../../domain/deadline-classification';
import { deadlineDay, deadlinesAhead } from '../../../domain/deadline-display';
import { daysUntil, getLocalToday } from '../../../domain/deadline-utils';
import { asksIfApplied, isPast, isWaiting } from '../../../domain/past';
import { useExtrasStore } from '../../../data/extras/extrasStore';
import { matchesSearch } from '../../../domain/search';
import type { HomeStackScreenProps } from '../../../app/navigation/types';
import { DeadlineCard } from '../components/DeadlineCard';
import { DidYouApplyCard } from '../components/DidYouApplyCard';
import type { Upcoming } from '../components/DeadlineTimeline';
import { PendingImportCard } from '../components/PendingImportCard';
import { UpdateCard } from '../components/UpdateCard';

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomeScreen({ navigation }: HomeStackScreenProps<'HomeMain'>) {
  const { colors, radius } = useAppTheme();
  const { data: opportunities, isLoading } = useSortedOpportunities();
  const pendingImport = usePendingImportStore((s) => s.importId);
  const extras = useExtrasStore((s) => s.extras);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const searching = search !== null;

  // Android's back button closes the search first, not the app
  useEffect(() => {
    if (!searching) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) return false;
      setSearch(null);
      return true;
    });
    return () => subscription.remove();
  }, [navigation, searching]);

  const open = (id: string) => navigation.navigate('OpportunityDetail', { id });
  const pick = (id: string) => {
    setPickedId(id);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const openPendingImport = () => {
    if (!pendingImport) return;
    setPendingImport(null);
    navigation.navigate('AddOpportunity', { screen: 'ImportProcessing', params: { importId: pendingImport }, initial: false });
  };

  if (isLoading) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary[500]} />
        </View>
      </ScreenContainer>
    );
  }

  const waiting = (opportunities ?? []).filter(isWaiting);
  const toAnswer = waiting.filter((o) => asksIfApplied(o, extras[o.id]?.pastSince));
  const active = waiting.filter((o) => !isPast(o));
  const pendingCard = pendingImport && <PendingImportCard key={pendingImport} importId={pendingImport} onPress={openPendingImport} />;

  if (active.length === 0 && toAnswer.length === 0) {
    const isNew = !opportunities?.length;
    return (
      <ScreenContainer testID="home-screen">
        <View style={styles.pendingAlone}>
          <UpdateCard />
          {pendingCard}
        </View>
        <View style={styles.center}>
          <EmptyState
            title={isNew ? 'Never lose track of an opportunity again.' : 'You are all caught up'}
            description={
              isNew
                ? 'Paste a link and AI finds the deadline. ApplyAlert then reminds you in time.'
                : 'Add your next scholarship, job or grant and we will watch its deadline.'
            }
            IconComponent={isNew ? BellRing : CircleCheck}
            action={{
              title: isNew ? 'Add your first opportunity' : 'Add an opportunity',
              onPress: () => navigation.navigate('AddOpportunity', { screen: 'AddMain' }),
            }}
          />
        </View>
      </ScreenContainer>
    );
  }

  // Sorted by deadline already, so upcoming[0] is the closest one
  const upcoming: Upcoming[] = [];
  const needsAttention: Opportunity[] = [];
  const undated: Opportunity[] = [];
  for (const opportunity of active) {
    const urgency = classifyDeadline(opportunity.deadline);
    const day = deadlineDay(opportunity.deadline);
    const days = day && daysUntil(getLocalToday(day));
    if (urgency === 'AMBIGUOUS') needsAttention.push(opportunity);
    else if (days !== null && urgency !== 'ROLLING' && urgency !== 'NO_DEADLINE') upcoming.push({ opportunity, days });
    else undated.push(opportunity);
  }
  const current = upcoming.find(({ opportunity }) => opportunity.id === pickedId) ?? upcoming[0];
  const others = upcoming.filter((item) => item !== current);

  const section = (title: string, items: readonly Opportunity[], onPress: (id: string) => void) =>
    items.length > 0 && (
      <View style={styles.section}>
        <Typography variant="heading3" accessibilityRole="header" style={styles.sectionTitle}>{title}</Typography>
        <CardList>
          {items.map((opportunity) => (
            <OpportunityRow key={opportunity.id} opportunity={opportunity} onPress={() => onPress(opportunity.id)} />
          ))}
        </CardList>
      </View>
    );

  const query = search?.trim();
  const found = query ? (opportunities ?? []).filter((o) => matchesSearch(o, query)) : [];
  const SearchIcon = search === null ? Search : X;

  return (
    <ScreenContainer testID="home-screen">
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Typography variant="heading1" accessibilityRole="header">{greeting(new Date().getHours())}</Typography>
            <Typography variant="body" color={colors.textSecondary}>{deadlinesAhead(upcoming.map(({ days }) => days))}</Typography>
          </View>
          <TouchableOpacity
            testID="home-search"
            accessibilityRole="button"
            accessibilityLabel={search === null ? 'Search opportunities' : 'Close search'}
            activeOpacity={0.7}
            onPress={() => setSearch(search === null ? '' : null)}
            style={[styles.searchButton, { backgroundColor: colors.surfaceElevated, borderRadius: radius.md }]}
          >
            <SearchIcon size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <UpdateCard />
        {pendingCard}

        {search !== null && (
          <TextField
            testID="home-search-field"
            accessibilityLabel="Search by title or organization"
            placeholder="Title or organization"
            value={search}
            onChangeText={setSearch}
            autoFocus
            returnKeyType="search"
          />
        )}

        {query ? (
          found.length > 0 ? section('Results', found, open) : (
            <Typography variant="body" color={colors.textSecondary} align="center" style={styles.nothing}>
              {`Nothing found for “${query}”.`}
            </Typography>
          )
        ) : (
          <>
            {current && (
              <DeadlineCard current={current} items={upcoming} onSelect={pick} onContinue={() => open(current.opportunity.id)} />
            )}
            {toAnswer.map((o) => <DidYouApplyCard key={o.id} opportunity={o} onPress={() => open(o.id)} />)}
            {section('Needs attention', needsAttention, open)}
            {section('Also tracking', others.map(({ opportunity }) => opportunity), pick)}
            {section('No fixed date', undated, open)}
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 14, paddingBottom: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 6 },
  headerText: { flex: 1, gap: 2 },
  searchButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  sectionTitle: { paddingHorizontal: 6 },
  nothing: { paddingVertical: 32 },
  pendingAlone: { paddingTop: 14, gap: 12 },
  center: { flex: 1, justifyContent: 'center' },
});
