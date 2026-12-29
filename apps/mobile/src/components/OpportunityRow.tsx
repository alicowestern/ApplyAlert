import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { CalendarOff } from 'lucide-react-native';
import { Typography } from './Typography';
import { deadlineText } from './DeadlineBadge';
import { useAppTheme } from '../hooks/useAppTheme';
import { deadlineDay, deadlineTone, kindAndOrganization, monthName, shortDate } from '../domain/deadline-display';

interface OpportunityRowProps {
  opportunity: Opportunity;
  onPress: () => void;
}

/** One line in a CardList: date, title and time left. */
export function OpportunityRow({ opportunity, onPress }: OpportunityRowProps) {
  const { colors, fonts } = useAppTheme();
  const { deadline, status, title } = opportunity;
  const day = deadlineDay(deadline);
  // Once applied, the time left no longer matters
  const waiting = status === 'SAVED' || status === 'PREPARING';
  const tone = colors.deadline[waiting ? deadlineTone(deadline) : 'neutral'];

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={[title, kindAndOrganization(opportunity), day && shortDate(day), waiting && deadlineText(deadline)].filter(Boolean).join(', ')}
      activeOpacity={0.6}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.tile, { backgroundColor: tone.bg }]}>
        {day ? (
          <>
            <Typography variant="caption" color={tone.text} maxFontSizeMultiplier={1.2}>{monthName(day)}</Typography>
            <Typography color={tone.text} style={[fonts.headingHeavy, styles.day]} maxFontSizeMultiplier={1.2}>{day.getDate()}</Typography>
          </>
        ) : (
          <CalendarOff size={22} color={tone.text} />
        )}
      </View>
      <View style={styles.texts}>
        <Typography variant="subtitle" numberOfLines={2}>{title}</Typography>
        <Typography variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>{kindAndOrganization(opportunity)}</Typography>
      </View>
      {waiting && <Typography variant="label" color={tone.label} style={styles.left}>{deadlineText(deadline)}</Typography>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13 },
  tile: { width: 48, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  day: { fontSize: 22, lineHeight: 25 },
  texts: { flex: 1, gap: 1 },
  left: { maxWidth: 90, textAlign: 'right' },
});
