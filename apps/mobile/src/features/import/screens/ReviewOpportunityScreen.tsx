import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View, type TextInputProps } from 'react-native';
import { AlertTriangle, Bell } from 'lucide-react-native';
import type { DeadlineKind } from '@applyalert/contracts';
import { Button } from '../../../components/Button';
import { Card, CardList } from '../../../components/Card';
import { useDatePicker } from '../../../components/DateField';
import { ReminderDays } from '../../../components/ReminderDays';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { StickyFooter } from '../../../components/StickyFooter';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { updateExtras } from '../../../data/extras/extrasStore';
import { useConfirmExtraction } from '../../../data/hooks/useExtractionHooks';
import { shortDate, weekday } from '../../../domain/deadline-display';
import { daysUntil, formatLocalDate, parseLocalDate, zonedTimeToUtc } from '../../../domain/deadline-utils';
import { confidenceLabel, splitAtDate, summaryWithChecklists, warningMessages } from '../../../domain/extraction-review';
import { REMINDER_DAYS } from '../../../domain/reminder-plan';
import type { AddStackScreenProps } from '../../../app/navigation/types';

export function ReviewOpportunityScreen({ route, navigation }: AddStackScreenProps<'ReviewOpportunity'>) {
  const { extractionId, result, warnings, confidenceLevel } = route.params;
  const { colors, fonts, radius } = useAppTheme();
  const confirmExtraction = useConfirmExtraction();

  const candidates = [result.primaryDeadline, ...result.alternativeDeadlines].filter((d) => d !== null);
  const [title, setTitle] = useState(result.title ?? '');
  const [organization, setOrganization] = useState(result.organization ?? '');
  const [url, setUrl] = useState(result.applicationUrl ?? '');
  const [deadline, setDeadline] = useState(result.primaryDeadline);
  const [date, setDate] = useState(deadline?.date ?? '');
  const [reminderDays, setReminderDays] = useState<number[]>([...REMINDER_DAYS]);
  const { open: openCalendar, inlinePicker } = useDatePicker(date, setDate);

  const messages = warningMessages(warnings);
  if (messages.length === 0 && confidenceLevel !== 'HIGH') messages.push(`${confidenceLabel(confidenceLevel)}. AI can make mistakes.`);
  const day = parseLocalDate(date);
  // The quote only supports the date it was found with
  const evidence = (date === (deadline?.date ?? '') && deadline?.evidence) || null;
  const quote = evidence && splitAtDate(evidence, date);

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Add a title', 'Give this opportunity a name so you can find it later.');
      return;
    }

    // The AI may return HH:mm; storage requires HH:mm:ss
    const time = /^(\d{2}:\d{2})(:\d{2})?$/.exec(deadline?.time ?? '');
    const localTime = date && time ? `${time[1]}${time[2] ?? ':00'}` : null;
    const aiKind = deadline?.kind;
    let kind: DeadlineKind;
    const timezone = deadline?.timezone || null;
    const utcInstant = localTime && timezone ? zonedTimeToUtc(date, localTime, timezone) : null;
    // Without an exact moment, treat it as a date so it still sorts and reminds correctly
    if (date) kind = utcInstant ? 'EXACT_INSTANT' : 'DATE_ONLY';
    else kind = aiKind === 'ROLLING' || aiKind === 'CLOSED' ? aiKind : 'NONE_STATED';

    confirmExtraction.mutate(
      {
        extractionId,
        dto: {
          title: title.trim(),
          organization: organization.trim() || null,
          opportunityType: result.opportunityType ?? 'OTHER',
          summary: summaryWithChecklists(result.summary, result.eligibility, result.requiredDocuments),
          location: result.location || null,
          funding: result.funding || null,
          applicationUrl: url.trim() || null,
          deadline: {
            kind,
            originalText: date || null,
            localDate: date || null,
            localTime,
            timezone,
            utcInstant,
            confidence: deadline?.confidence ?? 0.8,
            userConfirmed: true,
            evidence,
            alternativeCandidates: [],
          },
        },
      },
      {
        onSuccess: (opportunity) => {
          if (date) updateExtras(opportunity.id, { reminderDays });
          navigation.popToTop();
          navigation.navigate('Home', { screen: 'HomeMain' });
        },
        onError: (err) => Alert.alert('Could not save', err.message),
      },
    );
  };

  return (
    <ScreenContainer noPadding testID="review-screen">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <ScreenHeader title="Check the details" onBack={() => navigation.goBack()} />

          {messages.map((message) => (
            <View key={message} style={[styles.warning, { backgroundColor: colors.deadline.soon.bg, borderRadius: radius.md }]}>
              <AlertTriangle size={18} color={colors.deadline.soon.text} />
              <Typography variant="bodySmall" color={colors.deadline.soon.text} style={styles.flex}>{message}</Typography>
            </View>
          ))}

          <View style={[styles.calendar, { backgroundColor: colors.surfaceElevated, borderRadius: radius.xl }]}>
            <View style={[styles.calendarTop, { backgroundColor: colors.primary[600] }]}>
              <Typography variant="subtitle" color={colors.textInverse}>{day ? weekday(day) : 'Deadline'}</Typography>
              <Typography variant="subtitle" color={colors.textInverse}>{timeLeft(date)}</Typography>
            </View>
            <View style={styles.calendarBody}>
              <View style={styles.dateRow}>
                <View style={styles.flex}>
                  <Typography
                    style={[fonts.headingHeavy, day ? styles.date : styles.noDate]}
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.1}
                  >
                    {day ? shortDate(day) : 'No date'}
                  </Typography>
                  <Typography variant="heading3" color={colors.textSecondary}>
                    {day ? day.getFullYear() : 'Add one to get reminders'}
                  </Typography>
                </View>
                <Button testID="review-date" compact variant="secondary" title={day ? 'Change' : 'Choose'} onPress={openCalendar} />
              </View>
              {inlinePicker}

              {deadline?.time && date === deadline.date && (
                <Typography variant="body" color={colors.textSecondary}>
                  {`At ${deadline.time.slice(0, 5)}${deadline.timezone ? ` (${deadline.timezone})` : ''}`}
                </Typography>
              )}

              {candidates.length > 1 && candidates.map((candidate, index) => {
                const selected = candidate === deadline;
                const passed = candidate.date !== null && (daysUntil(candidate.date) ?? 0) < 0;
                return (
                  <TouchableOpacity
                    key={index}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[styles.option, { borderColor: selected ? colors.primary[500] : colors.border, borderRadius: radius.md }]}
                    onPress={() => {
                      setDeadline(candidate);
                      setDate(candidate.date ?? '');
                    }}
                  >
                    <Typography variant="label" color={selected ? colors.primary[700] : colors.textPrimary}>
                      {candidate.date ? formatLocalDate(candidate.date) : 'No fixed date'}
                    </Typography>
                    <Typography variant="bodySmall" color={colors.textSecondary} style={styles.flex}>
                      {`${candidate.label ?? (index === 0 ? 'Main deadline' : 'Other date')}${passed ? ' (already passed)' : ''}`}
                    </Typography>
                  </TouchableOpacity>
                );
              })}

              {evidence && (
                <View style={[styles.quote, { backgroundColor: colors.surface, borderRadius: radius.md }]}>
                  <Typography variant="body" style={styles.quoteText}>
                    {'“'}
                    {quote ? (
                      <>
                        {quote.before}
                        <Typography variant="body" color={colors.hero.ink} style={[fonts.semiBold, { backgroundColor: colors.highlight }]}>{` ${quote.date} `}</Typography>
                        {quote.after}
                      </>
                    ) : evidence}
                    {'”'}
                  </Typography>
                  <Typography variant="bodySmall" color={colors.textSecondary}>AI found this in your content</Typography>
                </View>
              )}

              {day && (
                <TouchableOpacity testID="review-date-clear" accessibilityRole="button" hitSlop={12} onPress={() => setDate('')} style={styles.remove}>
                  <Typography variant="label" color={colors.textSecondary}>It has no deadline</Typography>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <CardList>
            <InlineField label="Title" value={title} onChangeText={setTitle} placeholder="Give it a name" multiline submitBehavior="blurAndSubmit" />
            <InlineField label="Organization" value={organization} onChangeText={setOrganization} placeholder="Who offers it" />
            <InlineField label="Where to apply" value={url} onChangeText={setUrl} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} multiline submitBehavior="blurAndSubmit" />
          </CardList>

          {date !== '' && <ReminderDays value={reminderDays} onChange={setReminderDays} />}

          <List title="Documents to prepare" items={result.requiredDocuments} />
          <List title="Who can apply" items={result.eligibility} />
        </ScrollView>
      </KeyboardAvoidingView>
      <StickyFooter>
        <Button
          testID="review-save"
          title={date ? 'Save and remind me' : 'Save'}
          Icon={date ? Bell : undefined}
          onPress={handleSave}
          busy={confirmExtraction.isPending}
        />
      </StickyFooter>
    </ScreenContainer>
  );
}

function timeLeft(date: string): string {
  const days = daysUntil(date);
  if (days === null) return '';
  if (days < 0) return 'This date has passed';
  if (days === 0) return 'Due today';
  return days === 1 ? '1 day left' : `${days} days left`;
}

function InlineField({ label, ...input }: TextInputProps & { label: string }) {
  const { colors, fonts } = useAppTheme();
  return (
    <View style={styles.field}>
      <Typography variant="bodySmall" color={colors.textSecondary}>{label}</Typography>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textTertiary}
        style={[styles.fieldInput, fonts.semiBold, { color: colors.textPrimary }]}
        {...input}
      />
    </View>
  );
}

function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.list}>
      <Typography variant="heading3" style={styles.listTitle}>{title}</Typography>
      <Card style={styles.listCard}>
        {items.map((item) => <Typography key={item} variant="body">{`•  ${item}`}</Typography>)}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 16 },
  warning: { flexDirection: 'row', gap: 10, padding: 14 },
  calendar: { overflow: 'hidden' },
  calendarTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  calendarBody: { padding: 20, gap: 14 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  date: { fontSize: 56, lineHeight: 64, letterSpacing: -2 },
  noDate: { fontSize: 36, lineHeight: 44, letterSpacing: -1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, padding: 12, minHeight: 48 },
  quote: { padding: 16, gap: 8 },
  quoteText: { fontSize: 16, lineHeight: 25 },
  remove: { alignSelf: 'flex-start' },
  field: { paddingVertical: 12 },
  fieldInput: { fontSize: 17, lineHeight: 23, padding: 0, paddingTop: 3, minHeight: 28 },
  list: { gap: 10 },
  listTitle: { paddingHorizontal: 6 },
  listCard: { gap: 8 },
});
