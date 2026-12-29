import React from 'react';
import { StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { deadlineDay, deadlineTone, weekday } from '../../../domain/deadline-display';
import { DeadlineTimeline, type Upcoming } from './DeadlineTimeline';

interface DeadlineCardProps {
  current: Upcoming;
  /** Everything on the timeline, soonest first. */
  items: readonly Upcoming[];
  onSelect: (id: string) => void;
  onContinue: () => void;
}

const PADDING = 22;
/** Keeps the first and last pin inside the card. */
const TIMELINE_MARGIN = 14;

/** One deadline in full, above a timeline of all of them. */
export function DeadlineCard({ current, items, onSelect, onContinue }: DeadlineCardProps) {
  const { colors: { hero }, fonts, radius, spacing } = useAppTheme();
  const { width } = useWindowDimensions();
  const { opportunity, days } = current;
  const day = deadlineDay(opportunity.deadline);
  const tone = deadlineTone(opportunity.deadline);
  const time = opportunity.deadline.localTime?.slice(0, 5);

  return (
    <View testID="next-deadline" style={[styles.card, { backgroundColor: hero.bg, borderRadius: radius.xl }]}>
      <View style={styles.top}>
        <View
          style={styles.countdown}
          accessible
          accessibilityLabel={days === 0 ? 'Closes today' : days === 1 ? '1 day left' : `${days} days left`}
        >
          {days === 0 ? (
            <Typography color={hero.urgent} style={[fonts.headingHeavy, styles.today]} maxFontSizeMultiplier={1.1}>Today</Typography>
          ) : (
            <>
              <Typography
                color={tone === 'neutral' ? hero.later : hero[tone]}
                style={[fonts.headingHeavy, days > 99 ? styles.longNumber : styles.number]}
                allowFontScaling={false}
              >
                {days}
              </Typography>
              <Typography color={hero.text} style={[fonts.heading, styles.left]} maxFontSizeMultiplier={1.1}>
                {days === 1 ? 'day\nleft' : 'days\nleft'}
              </Typography>
            </>
          )}
        </View>
        {day && (
          <View style={styles.date}>
            <Typography variant="bodySmall" color={hero.muted} align="right">{weekday(day)}</Typography>
            <Typography variant="label" color={hero.text} align="right">
              {day.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
            </Typography>
            {time && <Typography variant="bodySmall" color={hero.muted} align="right">{time}</Typography>}
          </View>
        )}
      </View>

      <View style={styles.middle}>
        <View style={styles.texts}>
          <Typography variant="heading3" color={hero.text} numberOfLines={3}>{opportunity.title}</Typography>
          {opportunity.organization && (
            <Typography variant="bodySmall" color={hero.muted} numberOfLines={2}>{opportunity.organization}</Typography>
          )}
        </View>
        <TouchableOpacity
          testID="continue"
          accessibilityRole="button"
          accessibilityLabel={`Continue with ${opportunity.title}`}
          activeOpacity={0.8}
          onPress={onContinue}
          style={[styles.button, { backgroundColor: hero.soon, borderRadius: radius.md }]}
        >
          <Typography variant="button" color={hero.ink} style={styles.buttonText}>Continue</Typography>
        </TouchableOpacity>
      </View>

      <DeadlineTimeline
        items={items}
        selectedId={opportunity.id}
        onSelect={onSelect}
        width={width - 2 * (spacing.lg + PADDING + TIMELINE_MARGIN)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: PADDING, paddingHorizontal: PADDING, paddingBottom: 14, gap: 16 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  countdown: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, flexShrink: 1 },
  number: { fontSize: 112, lineHeight: 112, letterSpacing: -6, marginTop: -16, marginBottom: -14 },
  longNumber: { fontSize: 80, lineHeight: 84, letterSpacing: -4, marginBottom: -10 },
  today: { fontSize: 56, lineHeight: 64, letterSpacing: -2 },
  left: { fontSize: 22, lineHeight: 23 },
  date: { gap: 1 },
  middle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  texts: { flex: 1, gap: 3 },
  button: { minHeight: 48, paddingHorizontal: 20, justifyContent: 'center' },
  buttonText: { fontSize: 15 },
});
