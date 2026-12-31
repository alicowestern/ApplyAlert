import React from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, Share, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Archive, ArchiveRestore, Check, CheckCheck, ChevronLeft, Clock, ExternalLink, PencilLine, X, Share as ShareIcon, Trash2, type LucideIcon } from 'lucide-react-native';
import type { ApplicationStatus } from '@applyalert/contracts';
import { Button } from '../../../components/Button';
import { Card, CardList } from '../../../components/Card';
import { deadlineText } from '../../../components/DeadlineBadge';
import { ReminderDays } from '../../../components/ReminderDays';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { StickyFooter } from '../../../components/StickyFooter';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { checklistOf, updateExtras, useExtrasStore } from '../../../data/extras/extrasStore';
import { useOpportunity } from '../../../data/hooks/useOpportunityQueries';
import { useDeleteOpportunity, useUpdateOpportunityStatus } from '../../../data/hooks/useOpportunityMutations';
import { useReminderStore } from '../../../data/reminders/reminderStore';
import { itemsLeft, parseSummary, type ChecklistItem } from '../../../domain/checklist';
import { deadlineDay, deadlineTone, shortDate, weekday } from '../../../domain/deadline-display';
import { daysRemaining, isActionableDeadline } from '../../../domain/deadline-utils';
import { daysUntilDeleted, isPast, isWaiting } from '../../../domain/past';
import { typeLabel } from '../../../domain/opportunity-type';
import { planReminders, REMINDER_DAYS } from '../../../domain/reminder-plan';
import type { ApplicationsStackScreenProps, HomeStackScreenProps } from '../../../app/navigation/types';
import { Checklist } from '../components/Checklist';

type Props = HomeStackScreenProps<'OpportunityDetail'> | ApplicationsStackScreenProps<'OpportunityDetail'>;

export function OpportunityDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, fonts, radius } = useAppTheme();
  const { top } = useSafeAreaInsets();
  const { data: opportunity, isLoading } = useOpportunity(id);
  const updateStatus = useUpdateOpportunityStatus();
  const deleteOpportunity = useDeleteOpportunity();
  const preferences = useReminderStore((s) => s.preferences);
  const allExtras = useExtrasStore((s) => s.extras);

  if (isLoading || !opportunity) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          {isLoading ? (
            <ActivityIndicator size="large" color={colors.primary[500]} />
          ) : (
            <>
              <Typography variant="body" align="center">This opportunity no longer exists.</Typography>
              <Button title="Go back" onPress={() => navigation.goBack()} />
            </>
          )}
        </View>
      </ScreenContainer>
    );
  }

  const { deadline, status } = opportunity;
  const waiting = isWaiting(opportunity);
  const past = isPast(opportunity);
  const tone = colors.deadline[waiting ? deadlineTone(deadline) : 'neutral'];
  const day = deadlineDay(deadline);
  const days = daysRemaining(deadline);
  const summary = parseSummary(opportunity.summary);
  const extras = allExtras[id];
  const checklist = checklistOf(opportunity, extras);
  const deletedIn = daysUntilDeleted(opportunity, extras?.pastSince);
  const allDone = itemsLeft(checklist) === 0;
  const nextReminder = planReminders([opportunity], preferences, new Date(), allExtras)[0];
  const url = opportunity.applicationUrl;

  const changeStatus = (newStatus: ApplicationStatus) =>
    updateStatus.mutate(
      { id, status: newStatus },
      {
        onSuccess: () => {
          if (newStatus === 'APPLIED') Alert.alert('Well done!', 'Marked as applied. We stop reminding you about it.');
        },
        onError: (e) => Alert.alert('Could not save', e.message),
      },
    );
  const changeChecklist = (items: ChecklistItem[]) => {
    updateExtras(id, { checklist: items });
    // Ticking something off means the work has started
    if (status === 'SAVED' && items.some((item) => item.done)) changeStatus('PREPARING');
  };
  const confirmArchive = () =>
    Alert.alert('Archive this opportunity?', 'It moves out of your lists. You can still find it in Settings.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Archive', onPress: () => changeStatus('ARCHIVED') },
    ]);
  const confirmDelete = () =>
    Alert.alert('Delete this opportunity?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteOpportunity.mutate(id, { onSuccess: () => navigation.goBack() }),
      },
    ]);
  const share = () => {
    const closes = day && `Closes ${weekday(day)}, ${shortDate(day)}`;
    Share.share({ message: [opportunity.title, opportunity.organization, closes, url].filter(Boolean).join('\n') }).catch(() => undefined);
  };
  const openUrl = () => {
    if (url) Linking.openURL(url).catch(() => Alert.alert('Could not open the page', url));
  };

  let closes: string | null = null;
  if (day) closes = `${days !== null && days < 0 ? 'Closed' : 'Closes'} ${weekday(day)}, ${shortDate(day)}${deadline.localTime ? `, ${deadline.localTime.slice(0, 5)}` : ''}`;
  if (status === 'APPLIED' && opportunity.appliedAt) closes = `Applied ${shortDate(new Date(opportunity.appliedAt))}`;

  const markApplied = () => changeStatus('APPLIED');
  // One main action: open the page while there is work to do, then mark it as applied
  const applyIsNext = waiting && (allDone || !url || past);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]} testID="opportunity-detail-screen">
      <View style={[styles.bar, { paddingTop: top + 4, backgroundColor: tone.header }]}>
        <TouchableOpacity style={styles.icon} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Back">
          <ChevronLeft size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.icon} onPress={share} accessibilityRole="button" accessibilityLabel="Share">
          <ShareIcon size={23} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} overScrollMode="never" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { backgroundColor: tone.header, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTexts}>
              <Typography variant="heading1" accessibilityRole="header">{opportunity.title}</Typography>
              <Typography variant="body" color={tone.headerMuted}>{opportunity.organization ?? typeLabel(opportunity.opportunityType)}</Typography>
              {closes && <Typography variant="body" color={tone.headerMuted}>{closes}</Typography>}
            </View>
            {waiting && days !== null && days > 0 && (
              <View style={[styles.tile, { backgroundColor: tone.tile }]} accessible>
                <Typography color={tone.onTile} style={[fonts.headingHeavy, styles.days]} allowFontScaling={false}>{days}</Typography>
                <Typography variant="label" color={tone.onTile} maxFontSizeMultiplier={1.2}>{days === 1 ? 'day left' : 'days left'}</Typography>
              </View>
            )}
            {waiting && !(days !== null && days > 0) && (
              <View style={[styles.tile, { backgroundColor: tone.tile }]}>
                <Typography variant="heading3" color={tone.onTile} align="center" maxFontSizeMultiplier={1.2}>{deadlineText(deadline)}</Typography>
              </View>
            )}
            {status === 'APPLIED' && (
              <View style={[styles.tile, { backgroundColor: colors.primary[600] }]}>
                <Check size={40} strokeWidth={3} color={colors.textInverse} />
                <Typography variant="label" color={colors.textInverse}>Applied</Typography>
              </View>
            )}
          </View>
        </View>

        <View style={styles.content}>
          {deletedIn !== null && (
            <Card style={styles.lines}>
              <Typography variant="heading3">{waiting ? 'Did you apply?' : 'You did not apply'}</Typography>
              <Typography variant="body" color={colors.textSecondary}>
                {`The deadline has passed. If you did not apply, this is deleted ${deletedIn === 0 ? 'soon' : deletedIn === 1 ? 'in 1 day' : `in ${deletedIn} days`}. If you keep it, it moves to Archived in Settings.`}
              </Typography>
              <Button compact variant="secondary" title="Keep it" testID="keep" Icon={Archive} onPress={() => changeStatus('ARCHIVED')} disabled={updateStatus.isPending} />
            </Card>
          )}
          {waiting && !past && <Checklist items={checklist} onChange={changeChecklist} />}

          {deadline.evidence && deadline.confidence !== null && deadline.confidence < 1 && (
            <Section title="Where the deadline comes from">
              <Card>
                <Typography variant="body">{`“${deadline.evidence}”`}</Typography>
                <Typography variant="bodySmall" color={colors.textSecondary} style={styles.below}>
                  AI found this in your content. Check the application page to be sure.
                </Typography>
              </Card>
            </Section>
          )}

          {summary.eligibility.length > 0 && (
            <Section title="Who can apply">
              <Card style={styles.lines}>
                {summary.eligibility.map((item) => (
                  <View key={item} style={styles.bullet}>
                    <View style={[styles.dot, { backgroundColor: colors.primary[600] }]} />
                    <Typography variant="body" style={styles.flex}>{item}</Typography>
                  </View>
                ))}
              </Card>
            </Section>
          )}

          {(summary.text !== '' || opportunity.location || opportunity.funding?.details) && (
            <Section title="About">
              <Card style={styles.lines}>
                {summary.text !== '' && <Typography variant="body">{summary.text}</Typography>}
                {opportunity.location && <Fact label="Location" value={opportunity.location} />}
                {opportunity.funding?.details && <Fact label="Funding" value={opportunity.funding.details} />}
              </Card>
            </Section>
          )}

          {waiting && !isActionableDeadline(deadline) && nextReminder && (
            <View style={styles.reminder}>
              <Clock size={16} color={colors.textSecondary} />
              <Typography variant="bodySmall" color={colors.textSecondary} style={styles.flex}>
                {`On ${shortDate(new Date(nextReminder.timestamp))} we ask you whether the deadline is known.`}
              </Typography>
            </View>
          )}

          {waiting && !past && isActionableDeadline(deadline) && (
            <View style={styles.section}>
              <ReminderDays value={extras?.reminderDays ?? REMINDER_DAYS} onChange={(reminderDays) => updateExtras(id, { reminderDays })} />
              <View style={styles.reminder}>
                <Clock size={16} color={colors.textSecondary} />
                <Typography variant="bodySmall" color={colors.textSecondary} style={styles.flex}>
                  {nextReminder && `Next reminder: ${new Date(nextReminder.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`}
                  {!nextReminder && (preferences.enabled ? 'No more reminders for this deadline.' : 'Reminders are turned off in Settings.')}
                </Typography>
              </View>
            </View>
          )}

          <CardList>
            {waiting && !applyIsNext && <Action Icon={CheckCheck} title="Mark as applied" onPress={markApplied} />}
            {waiting && past && <Action Icon={X} title="I did not apply" onPress={() => changeStatus('SKIPPED')} />}
            {status === 'SKIPPED' && <Action Icon={ArchiveRestore} title="Move back to Saved" onPress={() => changeStatus('SAVED')} />}
            {applyIsNext && url && <Action Icon={ExternalLink} title="Open application page" onPress={openUrl} />}
            <Action
              Icon={PencilLine}
              title="Edit details"
              onPress={() => (navigation as HomeStackScreenProps<'OpportunityDetail'>['navigation']).navigate('EditOpportunity', { id })}
            />
            {status !== 'ARCHIVED' && deletedIn === null && <Action Icon={Archive} title="Archive" onPress={confirmArchive} />}
            <Action Icon={Trash2} title="Delete" color={colors.error} onPress={confirmDelete} />
          </CardList>
        </View>
      </ScrollView>
      {(applyIsNext || url) && (
        <StickyFooter>
          {applyIsNext ? (
            <Button title="Mark as applied" Icon={CheckCheck} onPress={markApplied} disabled={updateStatus.isPending} />
          ) : (
            <Button title="Open application page" onPress={openUrl} />
          )}
        </StickyFooter>
      )}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Typography variant="heading3" accessibilityRole="header" style={styles.sectionTitle}>{title}</Typography>
      {children}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View>
      <Typography variant="bodySmall" color={colors.textSecondary}>{label}</Typography>
      <Typography variant="body">{value}</Typography>
    </View>
  );
}

function Action({ Icon, title, color, onPress }: { Icon: LucideIcon; title: string; color?: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.6} onPress={onPress} style={styles.action}>
      <Icon size={21} color={color ?? colors.textSecondary} />
      <Typography variant="subtitle" color={color}>{title}</Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', gap: 20 },
  scroll: { paddingBottom: 28 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14 },
  header: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 26 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerTexts: { flex: 1, gap: 4 },
  tile: { width: 92, minHeight: 104, borderRadius: 26, padding: 8, alignItems: 'center', justifyContent: 'center' },
  days: { fontSize: 50, lineHeight: 54, letterSpacing: -2 },
  content: { paddingHorizontal: 16, paddingTop: 26, gap: 26 },
  section: { gap: 10 },
  sectionTitle: { paddingHorizontal: 6 },
  below: { marginTop: 10 },
  lines: { gap: 12 },
  bullet: { flexDirection: 'row', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  flex: { flex: 1 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
});
