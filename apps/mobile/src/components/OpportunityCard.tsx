import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { DeadlineBadge } from './DeadlineBadge';
import { StatusBadge } from './StatusBadge';
import { TypeIcon } from './TypeIcon';
import type { Opportunity } from '@applyalert/contracts';
import { classifyDeadline } from '../domain/deadline-classification';
import { daysRemaining, deadlineDateLabel } from '../domain/deadline-utils';
import { typeLabel } from '../domain/opportunity-type';

interface OpportunityCardProps {
  opportunity: Opportunity;
  onPress: () => void;
}

export function OpportunityCard({ opportunity, onPress }: OpportunityCardProps) {
  const theme = useAppTheme();

  const urgency = classifyDeadline(opportunity.deadline);
  const days = daysRemaining(opportunity.deadline);
  const showDeadline = opportunity.status !== 'APPLIED' && opportunity.status !== 'ARCHIVED';
  const details = [typeLabel(opportunity.opportunityType), deadlineDateLabel(opportunity.deadline)];

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          ...theme.shadows.sm,
        },
      ]}
    >
      <TypeIcon type={opportunity.opportunityType} />
      <View style={styles.content}>
        <Typography variant="subtitle" numberOfLines={2}>{opportunity.title}</Typography>
        {opportunity.organization && (
          <Typography variant="bodySmall" color={theme.colors.textSecondary} numberOfLines={1}>
            {opportunity.organization}
          </Typography>
        )}
        <Typography variant="bodySmall" color={theme.colors.textSecondary} numberOfLines={1}>
          {details.filter(Boolean).join('  ·  ')}
        </Typography>
        <View style={styles.badges}>
          {showDeadline && <DeadlineBadge urgency={urgency} daysRemaining={days} />}
          {opportunity.status !== 'SAVED' && <StatusBadge status={opportunity.status} />}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
});
