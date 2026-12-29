import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Inbox, type LucideIcon } from 'lucide-react-native';
import { Button } from './Button';
import { Card } from './Card';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface EmptyStateProps {
  title: string;
  description: string;
  IconComponent?: LucideIcon;
  action?: { title: string; onPress: () => void };
}

export function EmptyState({ title, description, IconComponent = Inbox, action }: EmptyStateProps) {
  const { colors, radius } = useAppTheme();
  return (
    <Card style={[styles.card, { borderRadius: radius.xl }]}>
      <View style={[styles.icon, { backgroundColor: colors.primary[50] }]}>
        <IconComponent size={32} color={colors.primary[700]} />
      </View>
      <Typography variant="heading2" align="center">{title}</Typography>
      <Typography variant="body" color={colors.textSecondary} align="center">{description}</Typography>
      {action && (
        <View style={styles.action}>
          <Button title={action.title} onPress={action.onPress} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 24, paddingVertical: 32, alignItems: 'center', gap: 10 },
  icon: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  action: { marginTop: 14, alignSelf: 'stretch' },
});
