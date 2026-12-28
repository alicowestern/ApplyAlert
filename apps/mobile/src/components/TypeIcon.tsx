import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { OpportunityType } from '@applyalert/contracts';
import {
  Award,
  Briefcase,
  Code,
  GraduationCap,
  HandCoins,
  type LucideIcon,
  Plane,
  Presentation,
  Sparkles,
  Trophy,
} from 'lucide-react-native';
import { useAppTheme } from '../hooks/useAppTheme';

const ICONS: Record<OpportunityType, LucideIcon> = {
  SCHOLARSHIP: GraduationCap,
  INTERNSHIP: Briefcase,
  FELLOWSHIP: Award,
  JOB: Briefcase,
  GRANT: HandCoins,
  CONFERENCE: Presentation,
  HACKATHON: Code,
  COMPETITION: Trophy,
  EXCHANGE: Plane,
  OTHER: Sparkles,
};

export function TypeIcon({ type }: { type: OpportunityType }) {
  const theme = useAppTheme();
  const Icon = ICONS[type] ?? ICONS.OTHER;
  const { bg, text } = theme.colors.opportunityType[type] ?? theme.colors.opportunityType.OTHER;

  return (
    <View style={[styles.tile, { backgroundColor: bg, borderRadius: theme.radius.md }]}>
      <Icon size={22} color={text} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
