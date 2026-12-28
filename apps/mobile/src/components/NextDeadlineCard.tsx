import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { classifyDeadline } from '../domain/deadline-classification';
import { daysRemaining, deadlineDateLabel } from '../domain/deadline-utils';

interface NextDeadlineCardProps {
  opportunity: Opportunity;
  onPress: () => void;
}

/** The closest deadline, coloured by how little time is left. */
export function NextDeadlineCard({ opportunity, onPress }: NextDeadlineCardProps) {
  const theme = useAppTheme();
  const urgency = classifyDeadline(opportunity.deadline);
  const days = daysRemaining(opportunity.deadline) ?? 0;
  const date = deadlineDateLabel(opportunity.deadline);

  let backgroundColor: string = theme.colors.primary[700];
  if (urgency === 'TODAY' || urgency === 'URGENT') backgroundColor = theme.colors.countdown.urgent;
  else if (urgency === 'SOON') backgroundColor = theme.colors.countdown.soon;

  let countdown = `${days} days left`;
  if (urgency === 'TODAY') countdown = 'Due today';
  else if (days <= 1) countdown = '1 day left';

  return (
    <TouchableOpacity
      testID="next-deadline"
      accessibilityRole="button"
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, { backgroundColor, borderRadius: theme.radius.xl, ...theme.shadows.md }]}
    >
      <Typography variant="label" color={theme.colors.textInverse}>Next deadline</Typography>
      <Typography variant="display" color={theme.colors.textInverse}>{countdown}</Typography>
      <Typography variant="heading3" color={theme.colors.textInverse} numberOfLines={2} style={styles.title}>
        {opportunity.title}
      </Typography>
      <Typography variant="bodySmall" color={theme.colors.textInverse} numberOfLines={1}>
        {[date, opportunity.organization].filter(Boolean).join('  ·  ')}
      </Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
  },
  title: {
    marginTop: 12,
    marginBottom: 4,
  },
});
