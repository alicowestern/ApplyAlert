import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ApplicationStatus } from '@applyalert/contracts';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

const LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  PREPARING: 'Preparing',
  APPLIED: 'Applied',
  SKIPPED: 'Skipped',
  ARCHIVED: 'Archived',
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { colors, radius } = useAppTheme();
  const { bg, text } = colors.deadline[status === 'APPLIED' || status === 'PREPARING' ? 'later' : 'neutral'];
  return (
    <View style={[styles.badge, { backgroundColor: bg, borderRadius: radius.sm }]}>
      <Typography variant="label" color={text}>{LABELS[status] ?? status}</Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
});
