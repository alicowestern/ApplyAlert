import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import type { Opportunity } from '@applyalert/contracts';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { deadlineTone, shortDate } from '../../../domain/deadline-display';
import { maxPins, spreadPins, TIMELINE_DAYS } from '../../../domain/timeline';

const PIN = 28;
const TOUCH = 36;
const GAP = 30;
const RULER_TOP = 70;
const LABELS = [0, 21, 35, 49];
const LABEL_WIDTH = 64;

export interface Upcoming {
  opportunity: Opportunity;
  days: number;
}

interface DeadlineTimelineProps {
  /** Soonest first. */
  items: readonly Upcoming[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Space between today and the last day. */
  width: number;
}

/** The next seven weeks as a ruler, with a pin on each deadline. */
export function DeadlineTimeline({ items, selectedId, onSelect, width }: DeadlineTimelineProps) {
  const { hero } = useAppTheme().colors;
  const shown = items.filter(({ days }) => days <= TIMELINE_DAYS).slice(0, maxPins(width, GAP));
  const positions = spreadPins(shown.map(({ days }) => days), width, GAP);
  const x = (days: number) => (days / TIMELINE_DAYS) * width;
  const dayFromToday = (days: number) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  };

  return (
    <View style={[styles.timeline, { width }]}>
      <Svg width={width + 2} height={RULER_TOP + 14} style={StyleSheet.absoluteFill}>
        {Array.from({ length: TIMELINE_DAYS + 1 }, (_, day) => {
          const major = day % 7 === 0;
          return (
            <Line
              key={day}
              x1={x(day) + 1}
              x2={x(day) + 1}
              y1={RULER_TOP}
              y2={RULER_TOP + (major ? 14 : 8)}
              stroke={major ? hero.tickMajor : hero.tick}
              strokeWidth={major ? 2 : 1}
            />
          );
        })}
        {/* Pins that had to move aside still point at their own day */}
        {shown.map(({ opportunity, days }, index) => (
          <Line
            key={opportunity.id}
            x1={positions[index]! + 1}
            x2={x(days) + 1}
            y1={opportunity.id === selectedId ? PIN : PIN + 20}
            y2={RULER_TOP}
            stroke={hero[pinColor(opportunity)]}
            strokeWidth={2}
          />
        ))}
      </Svg>
      {shown.map(({ opportunity, days }, index) => {
        const selected = opportunity.id === selectedId;
        const color = hero[pinColor(opportunity)];
        return (
          <TouchableOpacity
            key={opportunity.id}
            testID={`pin-${opportunity.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${opportunity.title}, ${days === 1 ? '1 day' : `${days} days`} left`}
            activeOpacity={0.8}
            onPress={() => onSelect(opportunity.id)}
            style={[styles.touch, { left: positions[index]! + 1 - TOUCH / 2, top: selected ? -4 : 16 }]}
          >
            <View style={[styles.ring, selected && { borderColor: hero.text }]}>
              <View style={[styles.pin, { backgroundColor: color }]}>
                <Typography variant="label" color={hero.ink} allowFontScaling={false}>{days}</Typography>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
      {LABELS.map((days) => (
        <Typography
          key={days}
          variant="caption"
          color={hero.muted}
          align="center"
          maxFontSizeMultiplier={1.2}
          style={[styles.label, { left: x(days) - LABEL_WIDTH / 2 + (days === 0 ? 7 : days === TIMELINE_DAYS ? -4 : 0) }]}
        >
          {days === 0 ? 'Today' : shortDate(dayFromToday(days))}
        </Typography>
      ))}
    </View>
  );
}

function pinColor({ deadline }: Opportunity): 'urgent' | 'soon' | 'later' {
  const tone = deadlineTone(deadline);
  return tone === 'neutral' ? 'later' : tone;
}

const styles = StyleSheet.create({
  timeline: { height: 106, alignSelf: 'center' },
  touch: { position: 'absolute', width: TOUCH, height: 56, alignItems: 'center' },
  ring: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  pin: { width: PIN, height: PIN, borderRadius: PIN / 2, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', top: RULER_TOP + 19, width: LABEL_WIDTH },
});
