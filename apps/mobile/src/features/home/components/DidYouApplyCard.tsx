import React from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Typography } from '../../../components/Typography';
import { useUpdateOpportunityStatus } from '../../../data/hooks/useOpportunityMutations';
import { deadlineDay, shortDate } from '../../../domain/deadline-display';
import { useAppTheme } from '../../../hooks/useAppTheme';

interface DidYouApplyCardProps {
  opportunity: Opportunity;
  onPress: () => void;
}

/** Asked once a deadline has passed, so the opportunity ends up in the right list. */
export function DidYouApplyCard({ opportunity, onPress }: DidYouApplyCardProps) {
  const { colors } = useAppTheme();
  const updateStatus = useUpdateOpportunityStatus();
  const day = deadlineDay(opportunity.deadline);
  const answer = (status: 'APPLIED' | 'SKIPPED') =>
    updateStatus.mutate({ id: opportunity.id, status }, { onError: (e) => Alert.alert('Could not save', e.message) });

  return (
    <Card style={styles.card}>
      <TouchableOpacity accessibilityRole="button" activeOpacity={0.6} onPress={onPress} style={styles.texts}>
        <Typography variant="heading3">Did you apply?</Typography>
        <Typography variant="body" numberOfLines={2}>{opportunity.title}</Typography>
        <Typography variant="bodySmall" color={colors.textSecondary}>{day ? `Closed ${shortDate(day)}` : 'Closed'}</Typography>
      </TouchableOpacity>
      <View style={styles.buttons}>
        <View style={styles.button}><Button compact title="Yes" testID="applied-yes" disabled={updateStatus.isPending} onPress={() => answer('APPLIED')} /></View>
        <View style={styles.button}><Button compact variant="secondary" title="No" testID="applied-no" disabled={updateStatus.isPending} onPress={() => answer('SKIPPED')} /></View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  texts: { gap: 2 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1 },
});
