import React, { useState } from 'react';
import { StyleSheet, View, TextInput, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Button } from '../../../components/Button';
import { DateField } from '../../../components/DateField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useConfirmExtraction } from '../../../data/hooks/useExtractionHooks';
import { daysUntil, formatLocalDate, parseLocalDate, zonedTimeToUtc } from '../../../domain/deadline-utils';
import { confidenceLabel, summaryWithChecklists, warningMessages } from '../../../domain/extraction-review';
import type { DeadlineKind } from '@applyalert/contracts';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import { AlertTriangle, Check, ChevronLeft, Sparkles } from 'lucide-react-native';

export function ReviewOpportunityScreen({ route, navigation }: AddStackScreenProps<'ReviewOpportunity'>) {
  const { extractionId, result, warnings, confidenceLevel } = route.params;
  const theme = useAppTheme();
  const confirmExtraction = useConfirmExtraction();

  const candidates = [result.primaryDeadline, ...result.alternativeDeadlines].filter((d) => d !== null);
  const [title, setTitle] = useState(result.title ?? '');
  const [organization, setOrganization] = useState(result.organization ?? '');
  const [url, setUrl] = useState(result.applicationUrl ?? '');
  const [deadline, setDeadline] = useState(result.primaryDeadline);
  const [date, setDate] = useState(deadline?.date ?? '');
  const messages = warningMessages(warnings);

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Add a title', 'Give this opportunity a name so you can find it later.');
      return;
    }

    const localDate = date.trim();
    if (localDate && !parseLocalDate(localDate)) {
      Alert.alert('Check the deadline', 'Choose the date from the calendar.');
      return;
    }

    // The AI may return HH:mm; storage requires HH:mm:ss
    const time = /^(\d{2}:\d{2})(:\d{2})?$/.exec(deadline?.time ?? '');
    const localTime = localDate && time ? `${time[1]}${time[2] ?? ':00'}` : null;
    const aiKind = deadline?.kind;
    let kind: DeadlineKind;
    const timezone = deadline?.timezone || null;
    const utcInstant = localTime && timezone ? zonedTimeToUtc(localDate, localTime, timezone) : null;
    // Without an exact moment, treat it as a date so it still sorts and reminds correctly
    if (localDate) kind = utcInstant ? 'EXACT_INSTANT' : 'DATE_ONLY';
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
            originalText: localDate || null,
            localDate: localDate || null,
            localTime,
            timezone,
            utcInstant,
            confidence: deadline?.confidence ?? 0.8,
            userConfirmed: true,
            // The quote only supports the date it was found with
            evidence: (localDate === (deadline?.date ?? '') && deadline?.evidence) || null,
            alternativeCandidates: [],
          },
        }
      },
      {
        onSuccess: () => {
          navigation.popToTop();
          navigation.navigate('Home', {
            screen: 'HomeMain',
          });
        },
        onError: (err) => {
          Alert.alert('Error', err.message);
        }
      }
    );
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ChevronLeft size={20} color={theme.colors.primary[500]} />
          <Typography variant="body" color={theme.colors.primary[500]}>Back</Typography>
        </TouchableOpacity>

        <View style={styles.header}>
          <Typography variant="heading1">Check the details</Typography>
          <View style={[styles.banner, { backgroundColor: theme.colors.primary[50], borderColor: theme.colors.primary[100] }]}>
            <Sparkles size={18} color={theme.colors.primary[600]} />
            <View style={styles.flex}>
              <Typography variant="label" color={theme.colors.primary[700]}>{confidenceLabel(confidenceLevel)}</Typography>
              <Typography variant="bodySmall" color={theme.colors.primary[700]}>
                AI filled this in from your content. Check it before saving.
              </Typography>
            </View>
          </View>
          {messages.map((message) => (
            <View key={message} style={[styles.banner, styles.warning]}>
              <AlertTriangle size={18} color="#92400E" />
              <Typography variant="bodySmall" color="#92400E" style={styles.flex}>{message}</Typography>
            </View>
          ))}
        </View>

        <View style={styles.form}>
          <View style={[styles.deadlineCard, { backgroundColor: theme.colors.primary[50], borderRadius: theme.radius.lg }]}>
            <Typography variant="label" color={theme.colors.primary[700]}>Deadline</Typography>
            {date !== '' && <Typography variant="heading2">{timeLeft(date)}</Typography>}
            <DateField testID="review-date" value={date} onChange={setDate} />
            {deadline?.time && date === deadline.date && (
              <Typography variant="bodySmall" color={theme.colors.textSecondary}>
                {`At ${deadline.time.slice(0, 5)}${deadline.timezone ? ` (${deadline.timezone})` : ''}`}
              </Typography>
            )}
            {candidates.length > 1 && candidates.map((candidate, index) => {
              const selected = candidate === deadline;
              return (
                <TouchableOpacity
                  key={index}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.option, { borderColor: selected ? theme.colors.primary[500] : theme.colors.border, backgroundColor: theme.colors.background }]}
                  onPress={() => {
                    setDeadline(candidate);
                    setDate(candidate.date ?? '');
                  }}
                >
                  <Typography variant="label" color={selected ? theme.colors.primary[700] : theme.colors.textPrimary}>
                    {candidate.date ? formatLocalDate(candidate.date) : 'No fixed date'}
                  </Typography>
                  <Typography variant="bodySmall" color={theme.colors.textSecondary} style={styles.flex}>
                    {candidate.label ?? (index === 0 ? 'Main deadline' : 'Other date')}
                  </Typography>
                </TouchableOpacity>
              );
            })}
            {deadline?.evidence && (
              <View style={[styles.quote, { borderLeftColor: theme.colors.primary[500] }]}>
                <Typography variant="caption" color={theme.colors.textSecondary}>Found in the source</Typography>
                <Typography variant="body">{`“${deadline.evidence}”`}</Typography>
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Typography variant="label">Title *</Typography>
            <TextInput
              style={[
                styles.input, 
                { borderColor: theme.colors.border, color: theme.colors.textPrimary }
              ]}
              value={title}
              onChangeText={setTitle}
              multiline
              submitBehavior="blurAndSubmit"
            />
          </View>

          <View style={styles.inputGroup}>
            <Typography variant="label">Organization</Typography>
            <TextInput
              style={[
                styles.input, 
                { borderColor: theme.colors.border, color: theme.colors.textPrimary }
              ]}
              value={organization}
              onChangeText={setOrganization}
            />
          </View>

          <View style={styles.inputGroup}>
            <Typography variant="label">Where to apply</Typography>
            <TextInput
              style={[
                styles.input, 
                { borderColor: theme.colors.border, color: theme.colors.textPrimary }
              ]}
              value={url}
              onChangeText={setUrl}
              keyboardType="url"
              autoCapitalize="none"
            />
          </View>

          <Checklist title="Documents to prepare" items={result.requiredDocuments} />
          <Checklist title="Who can apply" items={result.eligibility} />
        </View>
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
        <Button
          testID="review-save"
          title={confirmExtraction.isPending ? 'Saving…' : date ? 'Save and remind me' : 'Save'}
          Icon={Check}
          onPress={handleSave}
          disabled={confirmExtraction.isPending}
        />
      </View>
    </ScreenContainer>
  );
}

function timeLeft(date: string): string {
  const days = daysUntil(date);
  if (days === null) return 'Choose the right date';
  if (days < 0) return 'This date has passed';
  if (days === 0) return 'Due today';
  return days === 1 ? '1 day left' : `${days} days left`;
}

function Checklist({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.inputGroup}>
      <Typography variant="label">{title}</Typography>
      {items.map((item) => <Typography key={item} variant="body">{`•  ${item}`}</Typography>)}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 24,
    paddingTop: 16,
  },
  backButton: {
    marginBottom: 16,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  header: {
    marginBottom: 20,
  },
  banner: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
  },
  warning: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  flex: {
    flex: 1,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  quote: {
    borderLeftWidth: 3,
    paddingLeft: 12,
    paddingVertical: 4,
  },
  form: {
    gap: 24,
  },
  inputGroup: {
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
  },
  deadlineCard: {
    padding: 16,
    gap: 10,
  },
  footer: {
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
