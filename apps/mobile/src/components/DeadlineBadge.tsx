import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Deadline } from '@applyalert/contracts';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { classifyDeadline, urgencyLabel } from '../domain/deadline-classification';
import { daysLabel, deadlineTone } from '../domain/deadline-display';
import { daysRemaining } from '../domain/deadline-utils';

/** "6 days", or what is known when there is no date. */
export function deadlineText(deadline: Deadline): string {
  const days = daysRemaining(deadline);
  return days !== null ? daysLabel(days) : urgencyLabel(classifyDeadline(deadline));
}

export function DeadlineBadge({ deadline }: { deadline: Deadline }) {
  const { colors, radius } = useAppTheme();
  const { bg, text } = colors.deadline[deadlineTone(deadline)];
  return (
    <View style={[styles.badge, { backgroundColor: bg, borderRadius: radius.sm }]}>
      <Typography variant="label" color={text}>{deadlineText(deadline)}</Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
});
